<?php

namespace App\Notifications;

use App\Enums\NotificationType;
use App\Models\Surgery;
use Illuminate\Notifications\Messages\MailMessage;

/** d111: to the patient, within 24 hours before a scheduled surgery. Never includes `codes` or `note` (d108). */
class SurgeryReminder extends PortalNotification
{
    public function __construct(public readonly Surgery $surgery)
    {
        parent::__construct();
    }

    public function type(): NotificationType
    {
        return NotificationType::SurgeryReminder;
    }

    public function toMail(object $notifiable): MailMessage
    {
        $surgery = $this->surgery->loadMissing(['patient', 'professional']);
        $start = $surgery->starts_at->copy()->locale('es');

        return (new MailMessage)
            ->subject('Recordatorio de tu cirugía')
            ->greeting("¡Hola, {$surgery->patient->name}!")
            ->line('Te recordamos tu cirugía programada.')
            ->line('Profesional: '.$surgery->professional->display_name)
            ->line("Procedimiento: {$surgery->process}")
            ->line('Día y hora: '.$start->translatedFormat('l j \d\e F \d\e Y').' a las '.$start->format('H:i'))
            ->line('Ante cualquier duda, comunicate con el sanatorio.')
            ->salutation('Sanatorio San Benito');
    }
}
