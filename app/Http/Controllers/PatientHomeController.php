<?php

namespace App\Http\Controllers;

use App\Models\Appointment;
use App\Models\Patient;
use App\Services\AppointmentService;
use App\Services\PatientService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PatientHomeController extends Controller
{
    public function index(Request $request, PatientService $patients, AppointmentService $appointments): Response
    {
        abort_unless($request->user()?->hasRole('patient'), 403);

        $patient = $patients->forUser($request->user());

        return Inertia::render('Patient/Home', [
            'upcoming' => $appointments->upcomingThisWeekForPatient($patient),
            'last_visit' => $this->lastVisit($patient),
        ]);
    }

    /**
     * d77 «Volver a atenderte»: the professional and specialty of the patient's latest past reservation,
     * while that professional still has the specialty (d38). Coverage repeats only if it is still the
     * patient's own obra social (d40); otherwise Particular.
     *
     * @return array{professional_id: int, professional_name: string, specialty_id: int, specialty_name: string, coverage: string, coverage_name: string}|null
     */
    private function lastVisit(Patient $patient): ?array
    {
        $appointment = Appointment::query()
            ->forPatient($patient)
            ->with(['professional.specialties', 'specialty'])
            ->where('starts_at', '<=', now())
            ->orderByDesc('starts_at')
            ->first();

        if ($appointment === null || $appointment->professional === null || $appointment->specialty === null) {
            return null;
        }

        if (! $appointment->professional->specialties->contains('id', $appointment->specialty_id)) {
            return null;
        }

        $insurance = $patient->healthInsurances()->first();
        $sameInsurance = $insurance !== null && (int) $appointment->health_insurance_id === (int) $insurance->id;

        return [
            'professional_id' => (int) $appointment->professional_id,
            'professional_name' => $appointment->professional->display_name,
            'specialty_id' => (int) $appointment->specialty_id,
            'specialty_name' => $appointment->specialty->name,
            'coverage' => $sameInsurance ? 'health_insurance' : 'particular',
            'coverage_name' => $sameInsurance ? $insurance->name : 'Particular',
        ];
    }
}
