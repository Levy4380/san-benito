<?php

namespace App\Notifications;

use App\Enums\NotificationType;
use App\Services\NotificationPreferences;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

/**
 * d110: base of every switchable notification mail. Queued (the `queue` worker sends it) and dispatched after the
 * transaction commits. `via()` applies the global switch and the recipient's own (`NotificationPreferences`), so a
 * mail turned off in either place is not sent even if it was queued before the change.
 */
abstract class PortalNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct()
    {
        $this->afterCommit();
    }

    abstract public function type(): NotificationType;

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return app(NotificationPreferences::class)->allows($this->type(), $notifiable) ? ['mail'] : [];
    }
}
