<?php

namespace App\Http\Controllers;

use App\Models\Patient;
use App\Services\AdminSurgeryService;
use App\Services\AppointmentService;
use App\Services\PatientService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * d106: «Próximos» — turnos y cirugías futuros de un paciente en una sola lista, sin filtros.
 * El paciente ve los suyos; el staff con `patients.catalog.view` ve los de cualquier paciente.
 */
class PatientUpcomingController extends Controller
{
    public function own(Request $request, PatientService $patients, AppointmentService $appointments, AdminSurgeryService $surgeries): Response
    {
        return $this->render($patients->forUser($request->user()), false, $appointments, $surgeries);
    }

    public function forPatient(Patient $patient, AppointmentService $appointments, AdminSurgeryService $surgeries): Response
    {
        return $this->render($patient, true, $appointments, $surgeries);
    }

    private function render(Patient $patient, bool $staff, AppointmentService $appointments, AdminSurgeryService $surgeries): Response
    {
        return Inertia::render('Patient/Upcoming', [
            'appointments' => $appointments->upcomingForPatient($patient),
            'surgeries' => $surgeries->futureScheduledForPatient($patient),
            /* Staff viewing someone else's: the page names the patient; the own view does not. */
            'patient' => $staff ? ['id' => $patient->id, 'name' => $patient->name] : null,
        ]);
    }
}
