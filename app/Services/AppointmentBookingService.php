<?php

namespace App\Services;

use App\Enums\Permission;
use App\Models\Appointment;
use App\Models\Patient;
use App\Models\Professional;
use App\Models\User;
use App\Notifications\AppointmentConfirmed;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

/**
 * One entry point for every booking (D10: decided by capability, never by route or payload shape):
 * - staff (`appointments.assign`): any patient, free slot; sobreturno with `appointments.overbook` (d66);
 * - the professional of the agenda (`own.appointments.assign`): linked patients, free slot; sobreturno with
 *   `own.appointments.overbook` (d59, d66);
 * - patient (`appointments.book`): themselves, one of the earliest slots of the day (d91). Never outside a franja.
 */
class AppointmentBookingService
{
    public const MODE_STAFF = 'staff';

    public const MODE_OWN = 'own';

    public const MODE_PATIENT = 'patient';

    public const COVERAGE_PARTICULAR = 'particular';

    public const COVERAGE_HEALTH_INSURANCE = 'health_insurance';

    public function __construct(
        private readonly AppointmentService $appointments,
        private readonly PatientService $patients,
    ) {}

    /**
     * @return array{appointment: Appointment, overbook: bool, mode: string}
     */
    public function store(
        User $actor,
        Professional $professional,
        string $startsAt,
        int $specialtyId,
        ?int $patientId,
        string $coverage = self::COVERAGE_PARTICULAR,
    ): array {
        $result = $this->place($actor, $professional, $startsAt, $specialtyId, $patientId, $coverage);

        $this->confirm($result['appointment']);

        return $result;
    }

    /**
     * d109: confirmation mail to the patient, whoever booked (queued; the switches apply when it is sent). A patient
     * without account gets it at their email, if the ficha has one.
     */
    private function confirm(Appointment $appointment): void
    {
        $patient = $appointment->loadMissing('patient.user')->patient;
        $notification = new AppointmentConfirmed($appointment);

        if ($patient->user !== null) {
            $patient->user->notify($notification);
        } elseif ($patient->email !== null && $patient->email !== '') {
            Notification::route('mail', $patient->email)->notify($notification);
        }
    }

    /**
     * @return array{appointment: Appointment, overbook: bool, mode: string}
     */
    private function place(
        User $actor,
        Professional $professional,
        string $startsAt,
        int $specialtyId,
        ?int $patientId,
        string $coverage = self::COVERAGE_PARTICULAR,
    ): array {
        if (Permission::AppointmentsAssign->allows($actor)) {
            $patientId = $this->requirePatient($patientId);
            $insuranceId = $this->coverage($coverage, Patient::query()->findOrFail($patientId), $professional, false);
            $result = $this->appointments->assignAsStaff(
                $professional,
                $patientId,
                $startsAt,
                $specialtyId,
                $insuranceId,
                Permission::AppointmentsOverbook->allows($actor),
            );

            return [...$result, 'mode' => self::MODE_STAFF];
        }

        if (Permission::OwnAppointmentsAssign->allows($actor) && $actor->professional?->is($professional)) {
            $patientId = $this->requirePatient($patientId);
            $insuranceId = $this->coverage($coverage, Patient::query()->findOrFail($patientId), $professional, false);

            $result = $this->appointments->assign($actor, $professional, $patientId, $startsAt, $specialtyId, $insuranceId);

            return [...$result, 'mode' => self::MODE_OWN];
        }

        if (Permission::AppointmentsBook->allows($actor) && $patientId === null) {
            $insuranceId = $this->coverage($coverage, $this->patients->forUser($actor), $professional, true);

            return [
                'appointment' => $this->appointments->book($actor, $professional, $startsAt, $specialtyId, $insuranceId),
                'overbook' => false,
                'mode' => self::MODE_PATIENT,
            ];
        }

        abort(403);
    }

    /**
     * @param  array{appointment: Appointment, overbook: bool, mode: string}  $result
     */
    public function toast(array $result): string
    {
        $appointment = $result['appointment']->loadMissing('patient');
        $time = $appointment->starts_at->format('H:i');

        return match ($result['mode']) {
            self::MODE_PATIENT => 'Reservaste el turno. '.$appointment->starts_at->format('Y-m-d').' · '.$time,
            self::MODE_OWN => sprintf(
                $result['overbook'] ? 'Asignaste el sobreturno de %s el %s a las %s.' : 'Asignaste el turno de %s el %s a las %s.',
                $appointment->patient->name,
                $appointment->starts_at->format('d/m'),
                $time,
            ),
            default => $result['overbook']
                ? 'Cargaste el sobreturno de '.$appointment->patient->name.' a las '.$time.'.'
                : 'Asignaste el turno de '.$appointment->patient->name.' a las '.$time.'.',
        };
    }

    /**
     * d40: Particular is always allowed (null). Obra social = the patient's own (0..1) and only if the
     * professional accepts it; otherwise a `coverage` error the confirm dialog shows inline.
     */
    private function coverage(string $coverage, Patient $patient, Professional $professional, bool $self): ?int
    {
        if ($coverage !== self::COVERAGE_HEALTH_INSURANCE) {
            return null;
        }

        $insurance = $patient->insurance()->first();

        if ($insurance === null) {
            throw ValidationException::withMessages([
                'coverage' => $self ? 'No tenés obra social cargada. Elegí Particular.' : 'El paciente no tiene obra social. Elegí Particular.',
            ]);
        }

        if (! $professional->healthInsurances()->whereKey($insurance->id)->exists()) {
            throw ValidationException::withMessages([
                'coverage' => sprintf('%s no atiende %s. Elegí Particular u otro profesional.', $professional->display_name, $insurance->name),
            ]);
        }

        return $insurance->id;
    }

    private function requirePatient(?int $patientId): int
    {
        if ($patientId === null) {
            throw ValidationException::withMessages(['patient_id' => 'Elegí un paciente.']);
        }

        return $patientId;
    }
}
