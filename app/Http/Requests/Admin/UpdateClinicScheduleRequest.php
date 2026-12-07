<?php

namespace App\Http\Requests\Admin;

use App\Enums\Permission;
use Illuminate\Foundation\Http\FormRequest;

class UpdateClinicScheduleRequest extends FormRequest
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
            'open_days' => ['required', 'array', 'min:1'],
            'open_days.*' => ['integer', 'distinct', 'between:1,7'],
            'ranges' => ['required', 'array', 'min:1', 'max:6'],
            'ranges.*.start' => ['required', 'date_format:H:i'],
            'ranges.*.end' => ['required', 'date_format:H:i'],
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
            'open_days.required' => 'Elegí al menos un día.',
            'open_days.min' => 'Elegí al menos un día.',
            'ranges.required' => 'Agregá al menos una franja.',
            'ranges.min' => 'Agregá al menos una franja.',
        ];
    }
}
