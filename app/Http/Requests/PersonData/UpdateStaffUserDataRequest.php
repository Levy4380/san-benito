<?php

namespace App\Http\Requests\PersonData;

use App\Models\Patient;
use App\Models\Professional;
use App\Models\User;
use Illuminate\Validation\Rule;

/** An admin's or super admin's account data; only super admin (`admins.manage`) edits another one. */
class UpdateStaffUserDataRequest extends PersonDataRequest
{
    private function target(): User
    {
        /** @var User $user */
        $user = $this->route('user');

        return $user;
    }

    protected function owner(): ?User
    {
        return $this->target();
    }

    protected function staffTarget(): bool
    {
        return true;
    }

    protected function basicRules(): array
    {
        $user = $this->target();

        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'string',
                'lowercase',
                'email',
                'max:255',
                Rule::unique(User::class)->ignore($user->id),
                Rule::unique(Patient::class, 'email')->ignore($user->patient?->id),
                Rule::unique(Professional::class, 'email')->ignore($user->professional?->id),
            ],
            'phone' => ['nullable', 'string', 'max:32'],
        ];
    }

    /** Admins have no sensitive data in d87 (the role is not edited here). */
    protected function sensitiveRules(): array
    {
        return [];
    }
}
