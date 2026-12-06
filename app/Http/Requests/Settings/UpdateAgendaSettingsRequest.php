<?php

namespace App\Http\Requests\Settings;

use App\Enums\Permission;
use App\Models\Professional;
use Illuminate\Foundation\Http\FormRequest;

/** d91: «Configurar agenda», own (`PATCH /agenda/settings`) or staff (`PATCH /professionals/{professional}/agenda/settings`). */
class UpdateAgendaSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        $permission = $this->route('professional') instanceof Professional
            ? Permission::AvailabilityProgram
            : Permission::OwnAgendaSettingsUpdate;

        return $permission->allows($this->user());
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'slot_duration_minutes' => ['required', 'integer', 'min:5', 'max:120'],
            'patient_visible_slots' => ['required', 'integer', 'min:1', 'max:20'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'slot_duration_minutes' => 'duración del turno',
            'patient_visible_slots' => 'turnos que ve el paciente',
        ];
    }
}
