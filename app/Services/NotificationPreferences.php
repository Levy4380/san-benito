<?php

namespace App\Services;

use App\Enums\NotificationType;
use App\Models\NotificationSetting;
use App\Models\User;

/**
 * d110: decides whether a notification mail goes out. It does when it is on for the whole sanatorio (no row = on)
 * and the recipient did not turn it off in their profile. A recipient without an account (a patient charted only
 * with an email) has no personal switch, so only the global one applies.
 */
class NotificationPreferences
{
    public function enabledGlobally(NotificationType $type): bool
    {
        return NotificationSetting::query()->where('type', $type->value)->value('enabled') ?? true;
    }

    public function allows(NotificationType $type, mixed $notifiable): bool
    {
        if (! $this->enabledGlobally($type)) {
            return false;
        }

        return ! ($notifiable instanceof User) || $notifiable->notifications_enabled;
    }

    public function setGlobal(NotificationType $type, bool $enabled): void
    {
        NotificationSetting::query()->updateOrCreate(['type' => $type->value], ['enabled' => $enabled]);
    }

    /**
     * @return list<array{type: string, label: string, description: string, audience: string, enabled: bool}>
     */
    public function overview(): array
    {
        return array_map(fn (NotificationType $type): array => [
            'type' => $type->value,
            'label' => $type->label(),
            'description' => $type->description(),
            'audience' => $type->audience(),
            'enabled' => $this->enabledGlobally($type),
        ], NotificationType::cases());
    }
}
