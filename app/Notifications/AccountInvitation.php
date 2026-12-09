<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * d88: «Se dio de alta tu cuenta». Carries the one-use link to create the password. Queued (the `queue` worker
 * sends it) and dispatched after the transaction that created the account commits. The mailer comes from `.env`
 * (`MAIL_MAILER`; `log` writes the mail to the log while there is no mail service).
 */
class AccountInvitation extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public readonly string $token)
    {
        $this->afterCommit();
    }

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function url(User $notifiable): string
    {
        return route('account.invitation.show', [
            'token' => $this->token,
            'email' => $notifiable->getEmailForPasswordReset(),
        ]);
    }

    public function toMail(User $notifiable): MailMessage
    {
        $days = intdiv((int) config('auth.passwords.invitations.expire'), 60 * 24);
        $validity = match (true) {
            $days === 1 => 'El enlace vence en 1 día',
            $days > 1 => "El enlace vence en {$days} días",
            default => 'El enlace vence pronto',
        };

        $audience = $this->audience($notifiable);

        return (new MailMessage)
            ->subject($audience['subject'])
            ->greeting($audience['greeting'])
            ->line("Acabamos de dar de alta tu cuenta en {$audience['portal']} del Sanatorio San Benito.")
            ->line($audience['purpose'])
            ->line('Para ingresar, primero creá tu contraseña desde el botón de abajo.')
            ->action('Crear mi contraseña', $this->url($notifiable))
            ->line("{$validity} y sirve una sola vez. Si vence, pedile al sanatorio que te lo reenvíe.")
            ->salutation('Sanatorio San Benito');
    }

    /**
     * Text per kind of account: patients and professionals get their own wording; any other account
     * (staff) gets the generic one.
     *
     * @return array{subject: string, greeting: string, portal: string, purpose: string}
     */
    private function audience(User $notifiable): array
    {
        if ($notifiable->hasRole('professional')) {
            $name = $notifiable->professional?->display_name ?: $notifiable->name;

            return [
                'subject' => 'Tu cuenta en el portal de profesionales del Sanatorio San Benito',
                'greeting' => "¡Hola, {$name}!",
                'portal' => 'el portal de profesionales',
                'purpose' => 'Desde ahí vas a poder consultar tu agenda, gestionar tus pacientes y tus turnos, y seguir tus cirugías.',
            ];
        }

        if ($notifiable->hasRole('patient')) {
            return [
                'subject' => 'Tu cuenta en el portal de pacientes del Sanatorio San Benito',
                'greeting' => "¡Hola, {$notifiable->name}!",
                'portal' => 'el portal de pacientes',
                'purpose' => 'Desde ahí vas a poder ver tus turnos, reservar nuevos y reprogramar los que ya tenés, cuando quieras y sin llamar por teléfono.',
            ];
        }

        return [
            'subject' => 'Tu cuenta en el portal del Sanatorio San Benito',
            'greeting' => "¡Hola, {$notifiable->name}!",
            'portal' => 'el portal de gestión',
            'purpose' => 'Desde ahí vas a poder administrar los turnos, pacientes y profesionales del sanatorio.',
        ];
    }
}
