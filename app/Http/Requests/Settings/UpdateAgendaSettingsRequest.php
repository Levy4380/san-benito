<?php

namespace App\Http\Requests\Settings;

use App\Enums\Permission;
use App\Models\Professional;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** d91 (duración: d102, selector de 20 a 60 en pasos de 5): «Configurar agenda», own (`PATCH /agenda/settings`) or staff (`PATCH /professionals/{professional}/agenda/settings`). */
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
            'slot_duration_minutes' => ['required', 'integer', Rule::in(range(20, 60, 5))],
            'patient_visible_slots' => ['required', 'integer', 'min:1', 'max:20'],
            'booking_horizon_days' => ['sometimes', 'required', 'integer', Rule::in(Professional::BOOKING_HORIZON_OPTIONS)],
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
            'booking_horizon_days' => 'anticipación de reservas',
        ];
    }
}
