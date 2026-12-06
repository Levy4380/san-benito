<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreProfessionalRequest;
use App\Services\HealthInsuranceService;
use App\Services\ProfessionalSearchService;
use App\Services\ProfessionalService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProfessionalController extends Controller
{
    public function index(Request $request, ProfessionalSearchService $search): Response|RedirectResponse
    {
        /* d62: «Ver agenda» is a full page now; old links with `?agenda={id}` land there. */
        if (ctype_digit((string) $request->query('agenda', ''))) {
            return redirect()->route('admin.professionals.agenda', ['professional' => (int) $request->query('agenda')]);
        }

        $specialty = $search->parseSpecialtyFilter($request->input('specialty_id'));
        $name = $request->input('q');

        $professionals = $search->paginate($specialty['id'], is_string($name) ? $name : null);
        $professionals->getCollection()->load(['healthInsurances', 'user'])->makeVisible('dni');
        /* d88: pending password → «Pendiente de contraseña» + reenviar invitación; the account itself is not sent. */
        $professionals->getCollection()->each(function ($professional): void {
            $professional->setAttribute('invitation_pending', $professional->user?->isPendingInvitation() ?? false);
            $professional->unsetRelation('user');
        });

        return Inertia::render('Admin/Professionals', [
            'professionals' => $professionals,
            'specialties' => $search->specialties(),
            'filters' => [
                'specialty_id' => $specialty['value'],
                'q' => is_string($name) ? $name : '',
            ],
        ]);
    }

    public function create(ProfessionalSearchService $search, HealthInsuranceService $healthInsurances, ProfessionalService $professionals): JsonResponse
    {
        return response()->json([
            'specialties' => $search->specialties(),
            'healthInsurances' => $healthInsurances->options(),
            'genders' => $professionals->genderOptions(),
            'degrees' => $professionals->degreeOptions(),
        ]);
    }

    public function store(StoreProfessionalRequest $request, ProfessionalService $professionals): RedirectResponse
    {
        $professional = $professionals->create($request->validated());

        return redirect()
            ->route('admin.professionals.index')
            ->with('toast', [
                'message' => $professional->has_account ? 'Creaste al profesional. Le enviamos un correo para que cree su contraseña.' : 'Creaste al profesional.',
                'variant' => 'ok',
            ]);
    }
}
