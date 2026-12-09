<?php

namespace App\Http\Requests\Settings;

use App\Enums\Permission;
use App\Enums\ProfessionalDegree;
use App\Enums\ProfessionalGender;
use App\Models\Patient;
use App\Models\Professional;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * d87: «Mi perfil» saves two groups of fields. Basic data needs `own.profile.basic.update` (or the any
 * `profile.basic.update`); sensitive data needs `own.profile.sensitive.update` (or `profile.sensitive.update`).
 * A field of a group the user cannot edit is rejected (`prohibited`), never silently ignored.
 */
class ProfileUpdateRequest extends FormRequest
{
    /** Basic fields every account has. */
    public const ACCOUNT_BASIC = ['name', 'email', 'phone'];

    /** Basic fields only a patient has. */
    public const PATIENT_BASIC = ['birth_date', 'address', 'health_insurance_id', 'affiliate_number'];

    /** Sensitive fields (DNI for both; professional also degree, gender and matrícula). */
    public const SENSITIVE = ['dni', 'degree', 'gender', 'license_number'];

    public function authorize(): bool
    {
        $user = $this->user();

        return Permission::canEditOwnBasic($user) || Permission::canEditOwnSensitive($user);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var User $user */
        $user = $this->user();
        $patient = $user->patient;
        $professional = $user->professional;

        $rules = [];

        if (Permission::canEditOwnBasic($user)) {
            $rules['name'] = ['required', 'string', 'max:255'];
            $rules['email'] = [
                'required',
                'string',
                'lowercase',
                'email',
                'max:255',
                Rule::unique(User::class)->ignore($user->id),
                Rule::unique(Patient::class, 'email')->ignore($patient?->id),
                Rule::unique(Professional::class, 'email')->ignore($professional?->id),
            ];
            $rules['phone'] = ['nullable', 'string', 'max:32'];

            if ($patient !== null) {
                $rules['birth_date'] = ['required', 'date', 'before:today'];
                $rules['address'] = ['required', 'string', 'max:255'];
                $rules['health_insurance_id'] = ['present', 'nullable', 'integer', 'exists:health_insurances,id'];
                $rules['affiliate_number'] = ['exclude_without:health_insurance_id', 'required_with:health_insurance_id', 'nullable', 'string', 'max:64'];
            } else {
                foreach (self::PATIENT_BASIC as $field) {
                    $rules[$field] = ['prohibited'];
                }
            }
        } else {
            foreach ([...self::ACCOUNT_BASIC, ...self::PATIENT_BASIC] as $field) {
                $rules[$field] = ['prohibited'];
            }
        }

        if (Permission::canEditOwnSensitive($user) && ($patient !== null || $professional !== null)) {
            if ($professional !== null) {
                $rules['dni'] = ['required', 'string', 'max:32', Rule::unique(Professional::class, 'dni')->ignore($professional->id)];
                $rules['gender'] = ['required', Rule::enum(ProfessionalGender::class)];
                $rules['degree'] = ['required', Rule::enum(ProfessionalDegree::class)];
                $rules['license_number'] = ['required', 'string', 'max:64', Rule::unique(Professional::class, 'license_number')->ignore($professional->id)];
            } else {
                $rules['dni'] = ['required', 'string', 'max:32', Rule::unique(Patient::class, 'dni')->ignore($patient?->id)];
                $rules['gender'] = ['prohibited'];
                $rules['degree'] = ['prohibited'];
                $rules['license_number'] = ['prohibited'];
            }
        } else {
            foreach (self::SENSITIVE as $field) {
                $rules[$field] = ['prohibited'];
            }
        }

        return $rules;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'address.required' => 'El domicilio es obligatorio.',
            'birth_date.before' => 'La fecha de nacimiento tiene que ser anterior a hoy.',
            'affiliate_number.required_with' => 'Cargá el número de afiliado / credencial de la obra social.',
            'health_insurance_id.present' => 'Elegí una obra social o «Particular».',
            'health_insurance_id.integer' => 'La obra social seleccionada no existe.',
            'health_insurance_id.exists' => 'La obra social seleccionada no existe.',
            'dni.unique' => 'Ya hay otra persona con ese DNI.',
            'license_number.unique' => 'Ya hay otro profesional con esa matrícula.',
            'gender.required' => 'Elegí el género.',
            'gender.enum' => 'Elegí el género.',
            'degree.required' => 'Elegí el grado (médico/a o licenciado/a).',
            'degree.enum' => 'Elegí el grado (médico/a o licenciado/a).',
            '*.prohibited' => 'No tenés permiso para cambiar este dato.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $merge = [];

        if ($this->exists('health_insurance_id') && $this->input('health_insurance_id') === '') {
            $merge['health_insurance_id'] = null;
        }

        if ($this->input('phone') === '') {
            $merge['phone'] = null;
        }

        $this->merge($merge);
    }
}
