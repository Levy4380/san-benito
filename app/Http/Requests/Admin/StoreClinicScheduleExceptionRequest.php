<?php

namespace App\Http\Requests\Admin;

use App\Enums\Permission;
use Illuminate\Foundation\Http\FormRequest;

class StoreClinicScheduleExceptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Permission::ClinicManage->allows($this->user());
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'date' => ['required', 'date_format:Y-m-d', 'unique:clinic_schedule_exceptions,date'],
            'closed' => ['required', 'boolean'],
            'ranges' => ['required_if:closed,false', 'nullable', 'array', 'max:6'],
            'ranges.*.start' => ['required', 'date_format:H:i'],
            'ranges.*.end' => ['required', 'date_format:H:i'],
            'label' => ['nullable', 'string', 'max:80'],
        ];
    }

    /**
     * A single opens_at / closes_at pair still counts as one franja.
     */
    protected function prepareForValidation(): void
    {
        if (! $this->has('ranges') && $this->filled('opens_at') && $this->filled('closes_at')) {
            $this->merge(['ranges' => [['start' => $this->input('opens_at'), 'end' => $this->input('closes_at')]]]);
        }
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'date.required' => 'Elegí el día.',
            'date.date_format' => 'Elegí el día.',
            'date.unique' => 'Ese día ya tiene una excepción.',
            'ranges.required_if' => 'Agregá al menos una franja.',
            'label.max' => 'El motivo no puede pasar de 80 caracteres.',
        ];
    }
}
