<?php

namespace App\Http\Requests\Admin;

use App\Enums\Permission;
use Illuminate\Foundation\Http\FormRequest;

class UpdateReminderHoursRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Permission::NotificationsManage->allows($this->user());
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'hours' => ['required', 'array', 'min:1', 'max:24'],
            'hours.*' => ['required', 'integer', 'between:0,23', 'distinct'],
        ];
    }
}
