<?php

namespace App\Services;

use App\Enums\Permission;
use App\Enums\AppointmentAttendance;
use App\Models\Appointment;
use App\Models\AvailabilityWindow;
use App\Models\Patient;
use App\Models\Professional;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AppointmentService
{
    public function __construct(
        private readonly AvailabilityService $availability,
        private readonly AvailabilityWindowService $windows,
        private readonly ProfessionalPatientService $links,
        private readonly PatientService $patients,
        private readonly ProfessionalService $professionals,
    ) {}

    public function book(User $actor, Professional $professional, string $startsAt, int $specialtyId, ?int $healthInsuranceId = null): Appointment
    {
        $patient = $this->patients->forUser($actor);
        $this->assertSpecialtyOfProfessional($professional, $specialtyId);

        $requested = Carbon::parse($startsAt);
        $dayStart = $requested->copy()->startOfDay();
        $dayEnd = $requested->copy()->endOfDay();

        try {
            return DB::transaction(function () use ($professional, $patient, $requested, $dayStart, $dayEnd, $specialtyId, $healthInsuranceId) {
                AvailabilityWindow::query()
                    ->forProfessional($professional)
                    ->overlapping($dayStart, $dayEnd)
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get();

                /* d91: the patient may take any of the earliest `patient_visible_slots` of the day. */
                $offered = $this->availability->offerableSlotsPerDay($professional, $dayStart, $dayEnd);
                $last = $offered->last();
                $requestedKey = $requested->format('Y-m-d H:i:s');
                $isOffered = $offered->contains(fn (array $slot): bool => $slot['starts_at'] === $requestedKey);
                /* Race: someone just took the slot the patient was looking at. */
                $justTaken = ! $isOffered && Appointment::query()
                    ->forProfessional($professional)
                    ->where('starts_at', $requestedKey)
                    ->exists();

                if (! is_array($last) || $requested->gt(Carbon::parse($last['starts_at'])) || (! $isOffered && ! $justTaken)) {
                    throw ValidationException::withMessages([
                        'starts_at' => 'El turno ya no está disponible',
                    ]);
                }

                /* Race: if the chosen slot was just taken, the next free one of the same day. */
                $candidates = $this->availability->calculateSlots($professional, $dayStart, $dayEnd)
                    ->filter(fn (array $slot): bool => ! Carbon::parse($slot['starts_at'])->lt($requested));

                foreach ($candidates as $slot) {
                    $start = Carbon::parse($slot['starts_at']);
                    $end = $start->copy()->addMinutes((int) $professional->slot_duration_minutes);

                    try {
                        $appointment = Appointment::query()->create([
                            'professional_id' => $professional->id,
                            'patient_id' => $patient->id,
                            'specialty_id' => $specialtyId,
                            'health_insurance_id' => $healthInsuranceId,
                            'starts_at' => $start,
                            'ends_at' => $end,
                        ]);

                        $this->links->link($professional, $patient);

                        return $appointment;
                    } catch (UniqueConstraintViolationException) {
                        continue;
                    }
                }

                throw ValidationException::withMessages([
                    'starts_at' => 'El turno ya no está disponible',
                ]);
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages([
                'starts_at' => 'El turno ya no está disponible',
            ]);
        }
    }

    /**
     * The professional books a linked patient on their own agenda. A free calculated slot only inserts the
     * appointment; any other future start becomes a sobreturno (short window + insert, same contract as
     * staff, d59) when the professional may overbook (`own.appointments.overbook`, d66).
     *
     * @return array{appointment: Appointment, overbook: bool}
     */
    public function assign(User $actor, Professional $professional, int $patientId, string $startsAt, int $specialtyId, ?int $healthInsuranceId = null): array
    {
        $this->professionals->forUser($actor);

        if (! $actor->professional?->is($professional)) {
            abort(403);
        }

        $patient = Patient::query()->findOrFail($patientId);

        if (! $this->links->isLinked($professional, $patient)) {
            throw ValidationException::withMessages([
                'patient_id' => 'Solo podés asignar pacientes ya vinculados.',
            ]);
        }

        if ($this->availability->isBookableSlot($professional, Carbon::parse($startsAt)) || ! Permission::OwnAppointmentsOverbook->allows($actor)) {
            return [
                'appointment' => $this->insertReservation($professional, $patient, $startsAt, $specialtyId, $healthInsuranceId),
                'overbook' => false,
            ];
        }

        $this->assertSpecialtyOfProfessional($professional, $specialtyId);

        return [
            'appointment' => $this->insertOverbook($professional, $patient, $startsAt, $specialtyId, $healthInsuranceId),
            'overbook' => true,
        ];
    }

    /**
     * Staff books a slot for any patient. If `$startsAt` is already a free calculated slot, only inserts the
     * appointment. Otherwise, with `$allowOverbook` (`appointments.overbook`, d66), creates a short window of
     * `slot_duration_minutes` (sobreturno) and then inserts. The professional_patient link is created if missing.
     *
     * @return array{appointment: Appointment, overbook: bool}
     */
    public function assignAsStaff(Professional $professional, int $patientId, string $startsAt, int $specialtyId, ?int $healthInsuranceId = null, bool $allowOverbook = true): array
    {
        $patient = Patient::query()->findOrFail($patientId);
        $this->assertSpecialtyOfProfessional($professional, $specialtyId);

        $start = Carbon::parse($startsAt);

        if ($this->availability->isBookableSlot($professional, $start) || ! $allowOverbook) {
            return [
                'appointment' => $this->insertReservation($professional, $patient, $startsAt, $specialtyId, $healthInsuranceId),
                'overbook' => false,
            ];
        }

        return [
            'appointment' => $this->insertOverbook($professional, $patient, $startsAt, $specialtyId, $healthInsuranceId),
            'overbook' => true,
        ];
    }

    /**
     * Sobreturno: a future start outside every window, not clashing with another reservation. Creates the short
     * window of `slot_duration_minutes` and inserts the reservation in one transaction.
     */
    private function insertOverbook(Professional $professional, Patient $patient, string $startsAt, int $specialtyId, ?int $healthInsuranceId): Appointment
    {
        $start = Carbon::parse($startsAt);
        $end = $start->copy()->addMinutes((int) $professional->slot_duration_minutes);

        if (! $start->gt(now())) {
            throw ValidationException::withMessages([
                'starts_at' => 'El turno ya no está disponible',
            ]);
        }

        if (Appointment::query()->forProfessional($professional)->overlapping($start, $end)->exists()) {
            throw ValidationException::withMessages([
                'starts_at' => 'El turno ya no está disponible',
            ]);
        }

        if ($this->availability->hasSurgeryAt($professional, $start, $end)) {
            throw ValidationException::withMessages([
                'starts_at' => 'El profesional tiene una cirugía programada en ese horario.',
            ]);
        }

        try {
            return DB::transaction(function () use ($professional, $patient, $startsAt, $specialtyId, $healthInsuranceId) {
                $this->windows->createShortWindow($professional, $startsAt);

                return $this->insertReservation($professional, $patient, $startsAt, $specialtyId, $healthInsuranceId);
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages([
                'starts_at' => 'El turno ya no está disponible',
            ]);
        }
    }

    public function cancel(Appointment $appointment): void
    {
        if (! $appointment->starts_at->gt(now())) {
            throw ValidationException::withMessages([
                'appointment' => 'No se puede cancelar un turno que ya comenzó.',
            ]);
        }

        $professional = $appointment->professional()->firstOrFail();
        $start = $appointment->starts_at->copy();
        $end = $appointment->ends_at->copy();

        DB::transaction(function () use ($appointment, $professional, $start, $end): void {
            $appointment->delete();
            $this->windows->releaseSobreturno($professional, $start, $end);
        });
    }

    /**
     * Moves a reservation that has not started to another slot of the same professional (d51): UPDATE of the
     * same row (keeps id, patient, specialty; clears the attendance mark). `$allowOverbook` (staff, or the
     * professional of the agenda, d66): a start
     * outside every window becomes a sobreturno (short window + move), same contract as `assignAsStaff`.
     *
     * @return array{appointment: Appointment, overbook: bool}
     */
    public function reschedule(Appointment $appointment, string $startsAt, bool $allowOverbook): array
    {
        $professional = $appointment->professional()->firstOrFail();
        $start = Carbon::parse($startsAt);
        $end = $start->copy()->addMinutes((int) $professional->slot_duration_minutes);

        $unavailable = fn () => ValidationException::withMessages([
            'starts_at' => 'El turno ya no está disponible',
        ]);

        try {
            return DB::transaction(function () use ($appointment, $professional, $start, $end, $startsAt, $allowOverbook, $unavailable) {
                $locked = Appointment::query()->whereKey($appointment->id)->lockForUpdate()->firstOrFail();

                if (! $locked->starts_at->gt(now())) {
                    throw ValidationException::withMessages([
                        'appointment' => 'No se puede reprogramar un turno que ya comenzó.',
                    ]);
                }

                if ($locked->starts_at->equalTo($start)) {
                    throw ValidationException::withMessages([
                        'starts_at' => 'Elegí un horario distinto al actual.',
                    ]);
                }

                AvailabilityWindow::query()
                    ->forProfessional($professional)
                    ->overlapping($start->copy()->startOfDay(), $start->copy()->endOfDay())
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get();

                $overbook = false;

                if (! $this->availability->isBookableSlot($professional, $start, $locked)) {
                    $clash = Appointment::query()
                        ->forProfessional($professional)
                        ->overlapping($start, $end)
                        ->whereKeyNot($locked->id)
                        ->exists();

                    if (! $allowOverbook || ! $start->gt(now()) || $clash || $this->availability->hasSurgeryAt($professional, $start, $end)) {
                        throw $unavailable();
                    }

                    $this->windows->createShortWindow($professional, $startsAt);
                    $overbook = true;
                }

                $oldStart = $locked->starts_at->copy();
                $oldEnd = $locked->ends_at->copy();

                $locked->update([
                    'starts_at' => $start,
                    'ends_at' => $end,
                    'attendance' => null,
                ]);

                $this->windows->releaseSobreturno($professional, $oldStart, $oldEnd);

                return ['appointment' => $locked, 'overbook' => $overbook];
            });
        } catch (UniqueConstraintViolationException) {
            throw $unavailable();
        }
    }

    /**
     * Marks a reservation that already started as attended / absent, or clears the mark (`null`).
     */
    public function setAttendance(Appointment $appointment, ?AppointmentAttendance $attendance): Appointment
    {
        if ($appointment->starts_at->gt(now())) {
            throw ValidationException::withMessages([
                'attendance' => 'Solo podés marcar un turno que ya comenzó.',
            ]);
        }

        $appointment->update(['attendance' => $attendance]);

        return $appointment;
    }

    /**
     * @return Collection<int, Appointment>
     */
    public function nextForPatient(Patient $patient, int $limit = 5): Collection
    {
        return Appointment::query()
            ->forPatient($patient)
            ->upcoming()
            ->with(['professional.specialties', 'patient.user', 'specialty'])
            ->limit($limit)
            ->get();
    }

    /**
     * @return Collection<int, Appointment>
     */
    public function thisWeekForProfessional(Professional $professional): Collection
    {
        return $this->thisWeek(Appointment::query()->forProfessional($professional));
    }

    /**
     * @return Collection<int, Appointment>
     */
    public function upcomingForPatient(Patient $patient): Collection
    {
        return Appointment::query()
            ->forPatient($patient)
            ->upcoming()
            ->with(['professional.specialties', 'specialty'])
            ->get();
    }

    /**
     * @return Collection<int, Appointment>
     */
    public function pastForProfessional(Professional $professional): Collection
    {
        return Appointment::query()
            ->forProfessional($professional)
            ->past()
            ->with(['patient', 'specialty', 'professional.specialties'])
            ->get();
    }

    /**
     * @param  Builder<Appointment>  $query
     * @return Collection<int, Appointment>
     */
    /** Every appointment of the current week (Monday to Sunday), past ones included: the home shows the whole week. */
    private function thisWeek($query): Collection
    {
        $weekStart = now()->startOfWeek(Carbon::MONDAY);
        $weekEnd = now()->endOfWeek(Carbon::SUNDAY);

        return $query
            ->with(['professional.specialties', 'patient.user', 'specialty'])
            ->whereBetween('starts_at', [$weekStart, $weekEnd])
            ->orderBy('starts_at')
            ->get();
    }

    private function insertReservation(Professional $professional, Patient $patient, string $startsAt, int $specialtyId, ?int $healthInsuranceId = null): Appointment
    {
        $this->assertSpecialtyOfProfessional($professional, $specialtyId);

        $start = Carbon::parse($startsAt);
        $end = $start->copy()->addMinutes((int) $professional->slot_duration_minutes);

        if (! $this->availability->isBookableSlot($professional, $start)) {
            throw ValidationException::withMessages([
                'starts_at' => 'El turno ya no está disponible',
            ]);
        }

        try {
            return DB::transaction(function () use ($professional, $patient, $start, $end, $specialtyId, $healthInsuranceId) {
                if (! $this->availability->isBookableSlot($professional, $start)) {
                    throw ValidationException::withMessages([
                        'starts_at' => 'El turno ya no está disponible',
                    ]);
                }

                $appointment = Appointment::query()->create([
                    'professional_id' => $professional->id,
                    'patient_id' => $patient->id,
                    'specialty_id' => $specialtyId,
                    'health_insurance_id' => $healthInsuranceId,
                    'starts_at' => $start,
                    'ends_at' => $end,
                ]);

                $this->links->link($professional, $patient);

                return $appointment;
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages([
                'starts_at' => 'El turno ya no está disponible',
            ]);
        }
    }

    private function assertSpecialtyOfProfessional(Professional $professional, int $specialtyId): void
    {
        if ($professional->specialties()->whereKey($specialtyId)->exists()) {
            return;
        }

        throw ValidationException::withMessages([
            'specialty_id' => 'La especialidad no corresponde a este profesional.',
        ]);
    }
}
