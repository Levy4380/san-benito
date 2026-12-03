<?php

namespace App\Http\Requests;

use App\Enums\Permission;
use App\Http\Requests\Concerns\AuthorizesStaffOrOwn;
use Illuminate\Foundation\Http\FormRequest;

class ReplaceDayWindowsRequest extends FormRequest
{
    use AuthorizesStaffOrOwn;

    public function authorize(): bool
    {
        return $this->staffOrOwn(Permission::AvailabilityProgram, Permission::OwnAvailabilityProgram);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'date' => ['required', 'date_format:Y-m-d'],
            'ranges' => ['present', 'array'],
            'ranges.*.start' => ['required', 'date_format:H:i'],
            'ranges.*.end' => ['required', 'date_format:H:i'],
        ];
    }
}
