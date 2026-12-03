<?php

namespace App\Http\Requests\Settings;

use App\Models\Patient;
use App\Models\Professional;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ProfileUpdateRequest extends FormRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],

            'email' => [
                'required',
                'string',
                'lowercase',
                'email',
                'max:255',
                Rule::unique(User::class)->ignore($this->user()->id),
                Rule::unique(Patient::class, 'email')->ignore($this->user()->patient?->id),
                Rule::unique(Professional::class, 'email')->ignore($this->user()->professional?->id),
            ],
        ];
    }
}
