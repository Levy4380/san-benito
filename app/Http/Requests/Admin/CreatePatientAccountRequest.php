<?php

namespace App\Http\Requests\Admin;

use App\Models\Patient;
use App\Models\User;
use App\Support\ProfileEditing;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * d89: «Crear cuenta» in the ficha of a patient without account. Same permission as editing the patient's basic
 * data (d87), so admin and super admin. The email is asked only when the chart has none.
 */
class CreatePatientAccountRequest extends FormRequest
{
    public function authorize(): bool
    {
        return ProfileEditing::canEditBasic($this->user(), null);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Patient $patient */
        $patient = $this->route('patient');

        return [
            'email' => [
                Rule::requiredIf($patient->email === null),
                'nullable',
                'string',
                'lowercase',
                'email',
                'max:255',
                Rule::unique(User::class),
                Rule::unique(Patient::class, 'email')->ignore($patient->id),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'email.required' => 'Cargá el correo del paciente para crear la cuenta.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['email' => $this->filled('email') ? $this->input('email') : null]);
    }
}
