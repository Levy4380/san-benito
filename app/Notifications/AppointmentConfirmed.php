<?php

namespace App\Notifications;

use App\Enums\NotificationType;
use App\Models\Appointment;
use Illuminate\Notifications\Messages\MailMessage;

/** d110: to the patient when an appointment is booked (by the patient, the professional or the staff). */
class AppointmentConfirmed extends PortalNotification
{
    public function __construct(public readonly Appointment $appointment)
    {
        parent::__construct();
    }

    public function type(): NotificationType
    {
        return NotificationType::AppointmentConfirmed;
    }

    public function toMail(object $notifiable): MailMessage
    {
        $appointment = $this->appointment->loadMissing(['patient', 'professional', 'specialty']);
        $start = $appointment->starts_at->copy()->locale('es');

        $message = (new MailMessage)
            ->subject('Confirmación de tu turno')
            ->greeting("¡Hola, {$appointment->patient->name}!")
            ->line('Tu turno quedó confirmado.')
            ->line('Profesional: '.$appointment->professional->display_name)
            ->line('Especialidad: '.($appointment->specialty?->name ?? '—'))
            ->line('Día y hora: '.$start->translatedFormat('l j \d\e F \d\e Y').' a las '.$start->format('H:i'));

        if ($notifiable instanceof \App\Models\User) {
            $message->action('Ver mis turnos', route('patient.my-appointments'));
        }

        return $message
            ->line('Si no podés asistir, cancelá o reprogramá el turno con tiempo.')
            ->salutation('Sanatorio San Benito');
    }
}
