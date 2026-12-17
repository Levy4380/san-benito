<?php

namespace App\Services;

use App\Enums\AppointmentAttendance;
use App\Enums\SurgeryStatus;
use App\Models\Appointment;
use App\Models\ClinicSchedule;
use App\Models\HealthInsurance;
use App\Models\Patient;
use App\Models\Professional;
use App\Models\Surgery;
use App\Models\User;
use App\Notifications\SurgeryApproved;
use App\Notifications\SurgeryRequested;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

class SurgeryService
{
    /**
     * @param  list<string>  $codes  internal billing/clinical codes (d108); the patient never sees them.
     */
    public function request(
        User $actor,
        int $patientId,
        int $professionalId,
        ?int $healthInsuranceId,
        string $process,
        array $codes = [],
        ?string $note = null,
    ): Surgery {
        $process = trim($process);
        $note = $note === null || trim($note) === '' ? null : trim($note);

        if ($process === '') {
            throw ValidationException::withMessages([
                'process' => 'El proceso es obligatorio.',
            ]);
        }

        $patient = Patient::query()->find($patientId);

        if ($patient === null) {
            throw ValidationException::withMessages([
                'patient_id' => 'Elegí un paciente.',
            ]);
        }

        if (! Professional::query()->whereKey($professionalId)->exists()) {
            throw ValidationException::withMessages([
                'professional_id' => 'Elegí un profesional.',
            ]);
        }

        if ($healthInsuranceId !== null && ! HealthInsurance::query()->whereKey($healthInsuranceId)->exists()) {
            throw ValidationException::withMessages([
                'health_insurance_id' => 'Esa obra social no existe.',
            ]);
        }

        /* d108: the cobertura is Particular or the patient's own obra social, never another one. */
        if ($healthInsuranceId !== null && (int) $patient->health_insurance_id !== $healthInsuranceId) {
            throw ValidationException::withMessages([
                'health_insurance_id' => 'La obra social tiene que ser la del paciente.',
            ]);
        }

        $surgery = Surgery::query()->create([
            'patient_id' => $patientId,
            'professional_id' => $professionalId,
            'health_insurance_id' => $healthInsuranceId,
            'requested_by_user_id' => $actor->id,
            'status' => $healthInsuranceId === null ? SurgeryStatus::ToSchedule : SurgeryStatus::Pending,
            'process' => $process,
            'codes' => $codes === [] ? null : array_values($codes),
            'note' => $note,
            'starts_at' => null,
            'ends_at' => null,
        ]);

        /* d110: a professional's request warns every superadmin (queued; the switches apply when it is sent). */
        if ($actor->professional !== null) {
            Notification::send(User::role('super_admin')->get(), new SurgeryRequested($surgery));
        }

        return $surgery;
    }

    public function markRequested(Surgery $surgery): Surgery
    {
        return DB::transaction(function () use ($surgery): Surgery {
            $locked = Surgery::query()->whereKey($surgery->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== SurgeryStatus::Pending || $locked->health_insurance_id === null) {
                throw ValidationException::withMessages([
                    'status' => 'Solo se puede marcar como solicitada una cirugía pendiente de obra social.',
                ]);
            }

            $locked->status = SurgeryStatus::Requested;
            $locked->save();

            return $locked;
        });
    }

    public function approve(Surgery $surgery): Surgery
    {
        $approved = DB::transaction(function () use ($surgery): Surgery {
            $locked = Surgery::query()->whereKey($surgery->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== SurgeryStatus::Requested) {
                throw ValidationException::withMessages([
                    'status' => 'Solo se puede aprobar una cirugía solicitada.',
                ]);
            }

            $locked->status = SurgeryStatus::ToSchedule;
            $locked->starts_at = null;
            $locked->ends_at = null;
            $locked->save();

            return $locked;
        });

        /* d110: the professional of the surgery gets the news (queued; the switches apply when it is sent). */
        $approved->professional?->user?->notify(new SurgeryApproved($approved));

        return $approved;
    }

    public function schedule(Surgery $surgery, string $startsAt, string $endsAt): Surgery
    {
        return DB::transaction(function () use ($surgery, $startsAt, $endsAt): Surgery {
            $this->lockOperatingRoom();

            $locked = Surgery::query()->whereKey($surgery->id)->lockForUpdate()->firstOrFail();

            if (! $locked->isSchedulable()) {
                throw ValidationException::withMessages([
                    'status' => 'Solo se puede programar una cirugía a programar o reprogramar una programada que no empezó.',
                ]);
            }

            $start = Carbon::parse($startsAt);
            $end = Carbon::parse($endsAt);

            if ($end->lte($start)) {
                throw ValidationException::withMessages([
                    'ends_at' => 'La hora de fin tiene que ser posterior a la de inicio.',
                ]);
            }

            if ($start->toDateString() !== $end->toDateString()) {
                throw ValidationException::withMessages([
                    'ends_at' => 'El horario tiene que terminar el mismo día.',
                ]);
            }

            if ($start->diffInMinutes($end) < 30) {
                throw ValidationException::withMessages([
                    'ends_at' => 'La cirugía tiene que durar al menos 30 minutos.',
                ]);
            }

            if ($start->lte(now())) {
                throw ValidationException::withMessages([
                    'starts_at' => 'Ese horario ya pasó. Programá un horario futuro.',
                ]);
            }

            $dayStart = $start->copy()->startOfDay();
            $dayEnd = $start->copy()->endOfDay();

            $busy = Surgery::query()
                ->with('patient')
                ->scheduledTouchingDay($dayStart, $dayEnd)
                ->lockForUpdate()
                ->get();

            $clash = $busy->first(function (Surgery $other) use ($locked, $start, $end): bool {
                return $other->id !== $locked->id
                    && $other->starts_at !== null
                    && $other->ends_at !== null
                    && $other->starts_at->lt($end)
                    && $start->lt($other->ends_at);
            });

            if ($clash !== null && $clash->starts_at !== null && $clash->ends_at !== null) {
                throw ValidationException::withMessages([
                    'starts_at' => sprintf(
                        'Se solapa con %s–%s (%s).',
                        $clash->starts_at->format('H:i'),
                        $clash->ends_at->format('H:i'),
                        $clash->patient?->name ?? 'otra cirugía',
                    ),
                ]);
            }

            /* d61: never on top of the professional's own reservations: reschedule them or pick another time. */
            $booked = Appointment::query()
                ->with('patient')
                ->where('professional_id', $locked->professional_id)
                ->overlapping($start, $end)
                ->orderBy('starts_at')
                ->lockForUpdate()
                ->get();

            if ($booked->isNotEmpty()) {
                throw ValidationException::withMessages([
                    'starts_at' => sprintf(
                        'El profesional tiene %s en ese horario (%s). Reprogramá %s o elegí otro momento.',
                        $booked->count() === 1 ? 'un turno' : $booked->count().' turnos',
                        $booked->map(fn (Appointment $appointment) => $appointment->starts_at->format('H:i').' '.($appointment->patient?->name ?? 'paciente'))->implode(', '),
                        $booked->count() === 1 ? 'ese turno' : 'esos turnos',
                    ),
                ]);
            }

            $locked->status = SurgeryStatus::Scheduled;
            $locked->starts_at = $start;
            $locked->ends_at = $end;
            $locked->attendance = null;
            $locked->save();

            return $locked;
        });
    }

    /**
     * Marks a scheduled surgery that already started as attended / absent, or clears the mark (`null`).
     * The workflow status stays `scheduled`, so the row still blocks the operating room.
     */
    public function setAttendance(Surgery $surgery, ?AppointmentAttendance $attendance): Surgery
    {
        if (! $surgery->acceptsAttendance()) {
            throw ValidationException::withMessages([
                'attendance' => 'Solo podés marcar una cirugía programada que ya comenzó.',
            ]);
        }

        $surgery->update(['attendance' => $attendance]);

        return $surgery;
    }

    /**
     * Serializes institutional scheduling. A lock of scheduled rows does not
     * block anything when that day has none, so two overlapping writes can both pass.
     * The single clinic_schedules row is the sentinel for the operating room.
     */
    private function lockOperatingRoom(): void
    {
        $schedule = ClinicSchedule::query()->orderBy('id')->lockForUpdate()->first();

        if ($schedule instanceof ClinicSchedule) {
            return;
        }

        app(ClinicScheduleService::class)->current();
        ClinicSchedule::query()->orderBy('id')->lockForUpdate()->first();
    }
}
