<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\UpdateAgendaSettingsRequest;
use App\Models\Professional;
use App\Services\ProfessionalService;
use Illuminate\Http\RedirectResponse;

/** d91: «Configurar agenda» (tab of «Configurar horarios»): turno duration and slots per day offered to patients. */
class ProfessionalAgendaSettingsController extends Controller
{
    public function update(UpdateAgendaSettingsRequest $request, ProfessionalService $professionals): RedirectResponse
    {
        return $this->save($request, $professionals, $professionals->forUser($request->user()));
    }

    public function updateFor(UpdateAgendaSettingsRequest $request, Professional $professional, ProfessionalService $professionals): RedirectResponse
    {
        return $this->save($request, $professionals, $professional);
    }

    private function save(UpdateAgendaSettingsRequest $request, ProfessionalService $professionals, Professional $professional): RedirectResponse
    {
        $professionals->updateAgendaSettings(
            $professional,
            (int) $request->validated('slot_duration_minutes'),
            (int) $request->validated('patient_visible_slots'),
            (int) $request->validated('booking_horizon_days', $professional->booking_horizon_days),
        );

        return back()->with('toast', [
            'message' => 'Guardaste la configuración de la agenda.',
            'variant' => 'ok',
        ]);
    }
}
