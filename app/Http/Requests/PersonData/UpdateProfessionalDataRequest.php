<?php

namespace App\Http\Requests\PersonData;

use App\Enums\ProfessionalDegree;
use App\Enums\ProfessionalGender;
use App\Models\Patient;
use App\Models\Professional;
use App\Models\User;
use Illuminate\Validation\Rule;

class UpdateProfessionalDataRequest extends PersonDataRequest
{
    private function professional(): Professional
    {
        /** @var Professional $professional */
        $professional = $this->route('professional');

        return $professional;
    }

    protected function owner(): ?User
    {
        return $this->professional()->user;
    }

    protected function basicRules(): array
    {
        $professional = $this->professional();
        $owner = $professional->user;

        return [
            'name' => ['required', 'string', 'max:255'],
            /* d55: a professional without account may have no email. */
            'email' => [
                Rule::requiredIf($owner !== null),
                'nullable',
                'string',
                'lowercase',
                'email',
                'max:255',
                Rule::unique(User::class)->ignore($owner?->id),
                Rule::unique(Professional::class, 'email')->ignore($professional->id),
                Rule::unique(Patient::class, 'email')->ignore($owner?->patient?->id),
            ],
            'phone' => ['nullable', 'string', 'max:32'],
        ];
    }

    protected function sensitiveRules(): array
    {
        $id = $this->professional()->id;

        return [
            'dni' => ['required', 'string', 'max:32', Rule::unique(Professional::class, 'dni')->ignore($id)],
            'gender' => ['required', Rule::enum(ProfessionalGender::class)],
            'degree' => ['required', Rule::enum(ProfessionalDegree::class)],
            'license_number' => ['required', 'string', 'max:64', Rule::unique(Professional::class, 'license_number')->ignore($id)],
        ];
    }
}
