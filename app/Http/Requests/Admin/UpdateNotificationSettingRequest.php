<?php

namespace App\Http\Requests\Admin;

use App\Enums\NotificationType;
use App\Enums\Permission;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateNotificationSettingRequest extends FormRequest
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
            'type' => ['required', 'string', Rule::enum(NotificationType::class)],
            'enabled' => ['required', 'boolean'],
        ];
    }
}
