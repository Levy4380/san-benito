<?php

namespace App\Http\Requests\PersonData;

use App\Models\Patient;
use App\Models\Professional;
use App\Models\User;
use Illuminate\Validation\Rule;

class UpdatePatientDataRequest extends PersonDataRequest
{
    private function patient(): Patient
    {
        /** @var Patient $patient */
        $patient = $this->route('patient');

        return $patient;
    }

    protected function owner(): ?User
    {
        return $this->patient()->user;
    }

    protected function basicRules(): array
    {
        $patient = $this->patient();
        $owner = $patient->user;

        return [
            'name' => ['required', 'string', 'max:255'],
            /* d86: the email is required only when the patient has an account. */
            'email' => [
                Rule::requiredIf($owner !== null),
                'nullable',
                'string',
                'lowercase',
                'email',
                'max:255',
                Rule::unique(User::class)->ignore($owner?->id),
                Rule::unique(Patient::class, 'email')->ignore($patient->id),
                Rule::unique(Professional::class, 'email')->ignore($owner?->professional?->id),
            ],
            'phone' => ['nullable', 'string', 'max:32'],
            'birth_date' => ['required', 'date', 'before:today'],
            'address' => ['required', 'string', 'max:255'],
            'health_insurance_id' => ['present', 'nullable', 'integer', 'exists:health_insurances,id'],
            'affiliate_number' => ['exclude_without:health_insurance_id', 'required_with:health_insurance_id', 'nullable', 'string', 'max:64'],
        ];
    }

    protected function sensitiveRules(): array
    {
        return [
            'dni' => ['required', 'string', 'max:32', Rule::unique(Patient::class, 'dni')->ignore($this->patient()->id)],
        ];
    }
}
