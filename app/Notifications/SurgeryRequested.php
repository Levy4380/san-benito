<?php

namespace App\Notifications;

use App\Enums\NotificationType;
use App\Enums\SurgeryStatus;
use App\Models\Surgery;
use Illuminate\Notifications\Messages\MailMessage;

/** d109: to every superadmin when a professional requests a surgery. */
class SurgeryRequested extends PortalNotification
{
    public function __construct(public readonly Surgery $surgery)
    {
        parent::__construct();
    }

    public function type(): NotificationType
    {
        return NotificationType::SurgeryRequested;
    }

    public function toMail(object $notifiable): MailMessage
    {
        $surgery = $this->surgery->loadMissing(['patient', 'professional', 'healthInsurance']);
        $section = $surgery->status === SurgeryStatus::ToSchedule ? 'approved' : 'pending';

        return (new MailMessage)
            ->subject('Nueva solicitud de cirugía')
            ->greeting("¡Hola, {$notifiable->name}!")
            ->line("{$surgery->professional->display_name} solicitó una cirugía para {$surgery->patient->name}.")
            ->line("Proceso: {$surgery->process}")
            ->line('Cobertura: '.($surgery->healthInsurance?->name ?? 'Particular'))
            ->action('Ver la cirugía', route('admin.surgeries.index', ['section' => $section, 'surgery' => $surgery->id]))
            ->salutation('Sanatorio San Benito');
    }
}
