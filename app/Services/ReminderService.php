<?php

namespace App\Services;

use App\Enums\NotificationType;
use App\Enums\SurgeryStatus;
use App\Models\Appointment;
use App\Models\Patient;
use App\Models\Surgery;
use App\Notifications\AppointmentReminder;
use App\Notifications\SurgeryReminder;
use Illuminate\Notifications\Notification as BaseNotification;
use Illuminate\Support\Facades\Notification;

/**
 * d111: queues the reminder mails for appointments and scheduled surgeries that start within the next
 * `WINDOW_HOURS`. The scheduler calls it every hour but it only acts at the hours configured in Configuración ›
 * Notificaciones (clinic time; default 9). The queue worker then sends each mail right away and retries on failure.
 * Each row is claimed atomically through `reminder_sent_at`, so overlapping runs and the several daily hours never
 * remind the same date/time twice. If the notification is off for the whole sanatorio nothing is claimed, so it
 * still goes out once it is turned back on while the date is in the window.
 */
class ReminderService
{
    public const WINDOW_HOURS = 24;

    public function __construct(private readonly NotificationPreferences $preferences) {}

    /**
     * @return array{appointments: int, surgeries: int} reminders queued
     */
    public function queueDue(bool $force = false): array
    {
        if (! $force && ! in_array(now()->hour, $this->preferences->reminderHours(), true)) {
            return ['appointments' => 0, 'surgeries' => 0];
        }

        return [
            'appointments' => $this->queueAppointments(),
            'surgeries' => $this->queueSurgeries(),
        ];
    }

    private function queueAppointments(): int
    {
        if (! $this->preferences->enabledGlobally(NotificationType::AppointmentReminder)) {
            return 0;
        }

        $queued = 0;
        Appointment::query()
            ->whereNull('reminder_sent_at')
            ->where('starts_at', '>', now())
            ->where('starts_at', '<=', now()->addHours(self::WINDOW_HOURS))
            ->whereNull('attendance')
            ->with('patient.user')
            ->orderBy('id')
            ->each(function (Appointment $appointment) use (&$queued): void {
                if ($this->claim($appointment) && $this->notify($appointment->patient, new AppointmentReminder($appointment))) {
                    $queued++;
                }
            });

        return $queued;
    }

    private function queueSurgeries(): int
    {
        if (! $this->preferences->enabledGlobally(NotificationType::SurgeryReminder)) {
            return 0;
        }

        $queued = 0;
        Surgery::query()
            ->where('status', SurgeryStatus::Scheduled)
            ->whereNull('reminder_sent_at')
            ->where('starts_at', '>', now())
            ->where('starts_at', '<=', now()->addHours(self::WINDOW_HOURS))
            ->whereNull('attendance')
            ->with('patient.user')
            ->orderBy('id')
            ->each(function (Surgery $surgery) use (&$queued): void {
                if ($this->claim($surgery) && $this->notify($surgery->patient, new SurgeryReminder($surgery))) {
                    $queued++;
                }
            });

        return $queued;
    }

    /** Marks the row as reminded; false when another run already did. */
    private function claim(Appointment|Surgery $row): bool
    {
        return $row->newQuery()
            ->whereKey($row->getKey())
            ->whereNull('reminder_sent_at')
            ->update(['reminder_sent_at' => now()]) === 1;
    }

    /** To the patient's account, or to the email of the ficha when there is no account. False if neither exists. */
    private function notify(Patient $patient, BaseNotification $notification): bool
    {
        if ($patient->user !== null) {
            $patient->user->notify($notification);

            return true;
        }

        if ($patient->email !== null && $patient->email !== '') {
            Notification::route('mail', $patient->email)->notify($notification);

            return true;
        }

        return false;
    }
}
