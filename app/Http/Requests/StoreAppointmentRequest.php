<?php

namespace App\Http\Requests;

use App\Enums\Permission;
use App\Models\Professional;
use App\Services\AppointmentBookingService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Single booking payload for patients, professionals and staff (`AppointmentBookingService` decides what
 * each one may do). Legacy routes pass the professional in the URL; it is merged into the body.
 */
class StoreAppointmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return Permission::AppointmentsBook->allows($user)
            || Permission::OwnAppointmentsAssign->allows($user)
            || Permission::AppointmentsAssign->allows($user);
    }

    protected function prepareForValidation(): void
    {
        $professional = $this->route('professional');

        if ($professional !== null) {
            $this->merge(['professional_id' => $professional instanceof Professional ? $professional->id : (int) $professional]);
        } elseif (! $this->filled('professional_id') && $this->user()?->professional) {
            /* A professional booking without naming one books on their own agenda. */
            $this->merge(['professional_id' => $this->user()->professional->id]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'professional_id' => ['required', 'integer', 'exists:professionals,id'],
            'starts_at' => ['required', 'date_format:Y-m-d H:i:s'],
            'specialty_id' => ['required', 'integer', 'exists:specialties,id'],
            'patient_id' => ['nullable', 'integer', 'exists:patients,id'],
            /* d40: Particular (default) or the patient's own obra social, which the professional must accept. */
            'coverage' => ['nullable', Rule::in([AppointmentBookingService::COVERAGE_PARTICULAR, AppointmentBookingService::COVERAGE_HEALTH_INSURANCE])],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'professional_id' => 'profesional',
            'starts_at' => 'horario',
            'patient_id' => 'paciente',
            'specialty_id' => 'especialidad',
            'coverage' => 'cobertura',
        ];
    }
}
