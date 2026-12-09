<?php

namespace App\Http\Controllers;

use App\Enums\Permission;
use App\Models\Patient;
use App\Services\HealthInsuranceService;
use App\Services\ProfessionalPatientService;
use App\Services\ProfessionalService;
use App\Support\ProfileEditing;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Ficha de paciente (JSON) para el modal. Staff con `patients.catalog.view` recibe además el
 * catálogo de obras sociales para editarla; el professional solo ve pacientes vinculados.
 */
class PatientProfileController extends Controller
{
    public function show(
        Request $request,
        Patient $patient,
        ProfessionalPatientService $links,
        ProfessionalService $professionals,
        HealthInsuranceService $healthInsurances,
    ): JsonResponse {
        $profile = $links->profile($patient);

        if (Permission::PatientsCatalogView->allows($request->user())) {
            /* d88: the ficha shows «Pendiente de contraseña» and offers to resend the invitation. */
            $profile->user?->append('invitation_pending');

            return response()->json([
                'patient' => $profile,
                'healthInsuranceId' => $profile->health_insurance_id,
                'healthInsurances' => $healthInsurances->options(),
                /* d87: «Editar» in the ficha. */
                'canEditBasic' => ProfileEditing::canEditBasic($request->user(), $patient->user),
                'canEditSensitive' => ProfileEditing::canEditSensitive($request->user(), $patient->user),
                'canInvite' => $patient->user !== null && ProfileEditing::canEditBasic($request->user(), $patient->user),
                /* d89: a chart without account can get one from the ficha. */
                'canCreateAccount' => $patient->user === null && ProfileEditing::canEditBasic($request->user(), null),
            ]);
        }

        if (! $links->isLinked($professionals->forUser($request->user()), $patient)) {
            abort(403);
        }

        return response()->json(['patient' => $profile]);
    }
}
