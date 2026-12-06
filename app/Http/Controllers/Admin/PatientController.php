<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreAdminPatientRequest;
use App\Http\Requests\Admin\UpdatePatientHealthInsuranceRequest;
use App\Models\Patient;
use App\Services\AgendaService;
use App\Services\HealthInsuranceService;
use App\Services\PatientService;
use App\Services\ProfessionalSearchService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class PatientController extends Controller
{
    public function index(
        Request $request,
        PatientService $patients,
        HealthInsuranceService $healthInsurances,
        ProfessionalSearchService $professionals,
    ): Response {
        $term = $request->input('q');
        $insurance = $patients->parseHealthInsuranceFilter($request->input('health_insurance_id'));

        return Inertia::render('Admin/Patients', [
            'patients' => $patients->list(is_string($term) ? $term : null, $insurance['id']),
            'healthInsurances' => $healthInsurances->options(),
            /* d67: «Asignar turno» from the table first asks which professional (staff books on any agenda). */
            'professionals' => $professionals->search(null, null, true, true)
                ->map(fn ($professional) => ['id' => $professional->id, 'name' => $professional->display_name])
                ->values(),
            'filters' => [
                'q' => is_string($term) ? $term : '',
                'health_insurance_id' => $insurance['value'],
            ],
        ]);
    }

    public function create(HealthInsuranceService $healthInsurances): JsonResponse
    {
        return response()->json([
            'healthInsurances' => $healthInsurances->options(),
        ]);
    }

    public function store(StoreAdminPatientRequest $request, PatientService $patients): RedirectResponse
    {
        $data = $request->validated();
        $withAccount = (bool) $data['with_account'];
        unset($data['with_account']);

        if ($withAccount) {
            $patients->registerByStaff($data);
        } else {
            $patients->createWithoutAccount($data);
        }

        return redirect()
            ->route('admin.patients.index')
            ->with('toast', [
                'message' => $withAccount ? 'Creaste el paciente. Le enviamos un correo para que cree su contraseña.' : 'Creaste el paciente.',
                'variant' => 'ok',
            ]);
    }

    public function agenda(Request $request, Patient $patient, AgendaService $agenda): JsonResponse
    {
        $day = $request->string('date')->toString();
        $selectedDate = $day !== '' ? Carbon::parse($day)->toDateString() : now()->toDateString();

        return response()->json($agenda->patientDayTimeline($patient, $selectedDate));
    }

    public function updateHealthInsurance(
        UpdatePatientHealthInsuranceRequest $request,
        Patient $patient,
        PatientService $patients,
    ): RedirectResponse {
        $patients->syncHealthInsurance($patient, $request->validated('health_insurance_id'), $request->validated('affiliate_number'));

        return redirect()
            ->back(fallback: route('admin.patients.index'))
            ->with('toast', [
                'message' => 'Actualizaste la obra social.',
                'variant' => 'ok',
            ]);
    }
}
