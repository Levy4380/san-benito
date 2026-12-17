<?php

namespace App\Notifications;

use App\Enums\NotificationType;
use App\Models\Surgery;
use Illuminate\Notifications\Messages\MailMessage;

/** d109: to the professional of a surgery when it is approved. */
class SurgeryApproved extends PortalNotification
{
    public function __construct(public readonly Surgery $surgery)
    {
        parent::__construct();
    }

    public function type(): NotificationType
    {
        return NotificationType::SurgeryApproved;
    }

    public function toMail(object $notifiable): MailMessage
    {
        $surgery = $this->surgery->loadMissing(['patient', 'professional']);

        return (new MailMessage)
            ->subject('Aprobaron tu solicitud de cirugía')
            ->greeting("¡Hola, {$surgery->professional->display_name}!")
            ->line("Se aprobó la cirugía de {$surgery->patient->name}.")
            ->line("Proceso: {$surgery->process}")
            ->line('Ya quedó a programar.')
            ->action('Ver mis cirugías', route('professional.surgeries.index'))
            ->salutation('Sanatorio San Benito');
    }
}
