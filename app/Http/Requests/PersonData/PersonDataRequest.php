<?php

namespace App\Http\Requests\PersonData;

use App\Models\User;
use App\Support\ProfileEditing;
use Illuminate\Foundation\Http\FormRequest;

/**
 * d87: staff edits someone else's data from a ficha. Each group (basic / sensitive) is validated only when the
 * viewer may edit it for this person (`ProfileEditing`); a field of a group they may not edit is `prohibited`.
 */
abstract class PersonDataRequest extends FormRequest
{
    /** The account behind the data (null: ficha without account). */
    abstract protected function owner(): ?User;

    /** The data belongs to an admin or super admin. */
    protected function staffTarget(): bool
    {
        return false;
    }

    /**
     * @return array<string, mixed>
     */
    abstract protected function basicRules(): array;

    /**
     * @return array<string, mixed>
     */
    abstract protected function sensitiveRules(): array;

    public function canEditBasic(): bool
    {
        return ProfileEditing::canEditBasic($this->user(), $this->owner(), $this->staffTarget());
    }

    public function canEditSensitive(): bool
    {
        return ProfileEditing::canEditSensitive($this->user(), $this->owner(), $this->staffTarget());
    }

    public function authorize(): bool
    {
        return $this->canEditBasic() || $this->canEditSensitive();
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            ...$this->group($this->basicRules(), $this->canEditBasic()),
            ...$this->group($this->sensitiveRules(), $this->canEditSensitive()),
        ];
    }

    /**
     * @param  array<string, mixed>  $rules
     * @return array<string, mixed>
     */
    private function group(array $rules, bool $allowed): array
    {
        return $allowed ? $rules : array_map(fn () => ['prohibited'], $rules);
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'address.required' => 'El domicilio es obligatorio.',
            'birth_date.before' => 'La fecha de nacimiento tiene que ser anterior a hoy.',
            'email.required' => 'El correo es obligatorio: es el usuario para ingresar.',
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

        foreach (['email', 'phone', 'health_insurance_id'] as $field) {
            if ($this->exists($field) && $this->input($field) === '') {
                $merge[$field] = null;
            }
        }

        $this->merge($merge);
    }
}
