<?php

namespace App\Http\Requests\Admin;

use App\Enums\Permission;
use App\Enums\ProfessionalDegree;
use App\Enums\ProfessionalGender;
use App\Models\Professional;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class StoreProfessionalRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Permission::ProfessionalsCreate->allows($this->user());
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'with_account' => ['boolean'],
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                Rule::requiredIf(fn (): bool => $this->boolean('with_account')),
                'nullable',
                'string',
                'lowercase',
                'email',
                'max:255',
                Rule::unique(Professional::class, 'email'),
                ...($this->boolean('with_account') ? [Rule::unique(User::class)] : []),
            ],
            'password' => [
                Rule::excludeIf(fn (): bool => ! $this->boolean('with_account')),
                'required',
                Password::defaults(),
            ],
            'dni' => ['required', 'string', 'max:32', 'unique:professionals,dni'],
            'gender' => ['required', Rule::enum(ProfessionalGender::class)],
            'degree' => ['required', Rule::enum(ProfessionalDegree::class)],
            'license_number' => ['required', 'string', 'max:64', 'unique:professionals,license_number'],
            'specialty_ids' => ['required', 'array', 'min:1'],
            'specialty_ids.*' => ['integer', 'distinct', 'exists:specialties,id'],
            'health_insurance_ids' => ['sometimes', 'array'],
            'health_insurance_ids.*' => ['integer', 'distinct', 'exists:health_insurances,id'],
            'phone' => ['nullable', 'string', 'max:32'],
            'slot_duration_minutes' => ['nullable', 'integer', 'min:5', 'max:120'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'email.required' => 'El correo es obligatorio para crear la cuenta.',
            'dni.unique' => 'Ya hay un profesional con ese DNI.',
            'gender.required' => 'Elegí el género.',
            'gender.enum' => 'Elegí el género.',
            'degree.required' => 'Elegí el grado (médico/a o licenciado/a).',
            'degree.enum' => 'Elegí el grado (médico/a o licenciado/a).',
            'specialty_ids.required' => 'Elegí al menos una especialidad.',
            'specialty_ids.array' => 'Elegí al menos una especialidad.',
            'specialty_ids.min' => 'Elegí al menos una especialidad.',
            'specialty_ids.*.integer' => 'La especialidad seleccionada no existe.',
            'specialty_ids.*.distinct' => 'No repetí una especialidad.',
            'specialty_ids.*.exists' => 'La especialidad seleccionada no existe.',
            'health_insurance_ids.array' => 'Las obras sociales no son válidas.',
            'health_insurance_ids.*.integer' => 'La obra social seleccionada no existe.',
            'health_insurance_ids.*.distinct' => 'No repetí una obra social.',
            'health_insurance_ids.*.exists' => 'La obra social seleccionada no existe.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'with_account' => $this->boolean('with_account'),
            'email' => $this->filled('email') ? $this->input('email') : null,
        ]);

        if ($this->exists('health_insurance_ids') && is_array($this->input('health_insurance_ids'))) {
            $this->merge([
                'health_insurance_ids' => array_values(array_map(intval(...), $this->input('health_insurance_ids'))),
            ]);
        }
    }
}
