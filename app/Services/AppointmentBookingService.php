<?php

namespace App\Services;

use App\Enums\Permission;
use App\Models\Appointment;
use App\Models\Professional;
use App\Models\User;
use Illuminate\Validation\ValidationException;

/**
 * One entry point for every booking (D10: decided by capability, never by route or payload shape):
 * - staff (`appointments.assign`): any patient, free slot or sobreturno;
 * - the professional of the agenda (`own.appointments.assign`): linked patients, free slots only;
 * - patient (`appointments.book`): themselves, first offerable slot of the day (d39).
 */
class AppointmentBookingService
{
    public const MODE_STAFF = 'staff';

    public const MODE_OWN = 'own';

    public const MODE_PATIENT = 'patient';

    public function __construct(private readonly AppointmentService $appointments) {}

    /**
     * @return array{appointment: Appointment, overbook: bool, mode: string}
     */
    public function store(User $actor, Professional $professional, string $startsAt, int $specialtyId, ?int $patientId): array
    {
        if (Permission::AppointmentsAssign->allows($actor)) {
            $result = $this->appointments->assignAsStaff($professional, $this->requirePatient($patientId), $startsAt, $specialtyId);

            return [...$result, 'mode' => self::MODE_STAFF];
        }

        if (Permission::OwnAppointmentsAssign->allows($actor) && $actor->professional?->is($professional)) {
            return [
                'appointment' => $this->appointments->assign($actor, $professional, $this->requirePatient($patientId), $startsAt, $specialtyId),
                'overbook' => false,
                'mode' => self::MODE_OWN,
            ];
        }

        if (Permission::AppointmentsBook->allows($actor) && $patientId === null) {
            return [
                'appointment' => $this->appointments->book($actor, $professional, $startsAt, $specialtyId),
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
            self::MODE_OWN => sprintf('Asignaste el turno de %s el %s a las %s.', $appointment->patient->name, $appointment->starts_at->format('d/m'), $time),
            default => $result['overbook']
                ? 'Cargaste el sobreturno de '.$appointment->patient->name.' a las '.$time.'.'
                : 'Asignaste el turno de '.$appointment->patient->name.' a las '.$time.'.',
        };
    }

    private function requirePatient(?int $patientId): int
    {
        if ($patientId === null) {
            throw ValidationException::withMessages(['patient_id' => 'Elegí un paciente.']);
        }

        return $patientId;
    }
}
