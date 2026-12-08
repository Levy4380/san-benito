<?php

namespace App\Http\Controllers\Patient;

use App\Http\Controllers\Controller;
use App\Models\Patient;
use App\Models\Professional;
use App\Models\Specialty;
use App\Services\AdminAppointmentService;
use App\Services\AdminSurgeryService;
use App\Services\PatientService;
use App\Support\SearchCriteria;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Buscador del paciente (d83): sus turnos y sus cirugías, pasados y futuros, por Doctor, Fecha, Especialidad o Futuros (d103).
 * Reemplaza «Historial de turnos»; los resultados siempre quedan acotados al paciente que busca.
 */
class SearchController extends Controller
{
    public function appointments(Request $request, PatientService $patients, AdminAppointmentService $appointments): Response
    {
        $patient = $patients->forUser($request->user());
        $by = SearchCriteria::patientBy($request);
        $filters = [...$this->filters($request), 'upcoming' => $by === 'upcoming'];

        return Inertia::render('Patient/AppointmentSearch', [
            'appointments' => $by === null
                ? SearchCriteria::emptyPaginator($request)
                : $appointments->paginate([...$filters, 'patient_id' => $patient->id]),
            'filters' => [...$filters, 'patient_id' => null],
            'by' => $by,
            'professionals' => Professional::query()
                ->whereHas('appointments', fn ($query) => $query->where('patient_id', $patient->id))
                ->orderBy('id')
                ->get(),
            'specialties' => Specialty::query()
                ->whereHas('appointments', fn ($query) => $query->where('patient_id', $patient->id))
                ->orderBy('name')
                ->get(),
        ]);
    }

    public function surgeries(Request $request, PatientService $patients, AdminSurgeryService $surgeries): Response
    {
        $patient = $patients->forUser($request->user());
        $by = SearchCriteria::patientBy($request);
        $insurance = $request->string('health_insurance_id')->toString();
        $filters = [
            ...$this->filters($request),
            'upcoming' => $by === 'upcoming',
            'q' => '',
            'health_insurance_id' => $insurance === 'particular' ? 'particular' : ((int) $insurance ?: null),
            'status' => null,
        ];

        return Inertia::render('Patient/SurgerySearch', [
            'surgeries' => $by === null
                ? SearchCriteria::emptyPaginator($request)
                : $surgeries->paginate('search', [...$filters, 'patient_id' => $patient->id]),
            'filters' => $filters,
            'by' => $by,
            ...$this->surgeryOptions($patient),
            'healthInsurances' => $surgeries->filterOptions()['healthInsurances'],
        ]);
    }

    /**
     * @return array{professional_id: int|null, specialty_id: int|null, date: string|null}
     */
    private function filters(Request $request): array
    {
        return [
            'professional_id' => $request->integer('professional_id') ?: null,
            'specialty_id' => $request->integer('specialty_id') ?: null,
            'date' => $request->filled('date') ? $request->string('date')->toString() : null,
        ];
    }

    /**
     * Doctors who requested a surgery for this patient, and their specialties.
     *
     * @return array<string, mixed>
     */
    private function surgeryOptions(Patient $patient): array
    {
        $professionals = Professional::query()
            ->whereHas('surgeries', fn ($query) => $query->where('patient_id', $patient->id))
            ->with('specialties')
            ->orderBy('id')
            ->get();

        return [
            'professionals' => $professionals,
            'specialties' => $professionals
                ->flatMap(fn (Professional $professional) => $professional->specialties)
                ->unique('id')
                ->sortBy('name')
                ->values(),
        ];
    }
}
