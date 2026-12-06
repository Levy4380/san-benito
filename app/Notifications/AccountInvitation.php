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
        $validity = $days >= 1
            ? ($days === 1 ? 'El enlace vence en 1 día' : "El enlace vence en {$days} días")
            : 'El enlace vence pronto';

        return (new MailMessage)
            ->subject('Se dio de alta tu cuenta en '.config('app.name'))
            ->greeting("Hola, {$notifiable->name}")
            ->line('El sanatorio dio de alta tu cuenta en el portal de turnos.')
            ->line('Para ingresar, primero creá tu contraseña desde este enlace. Sirve una sola vez.')
            ->action('Crear mi contraseña', $this->url($notifiable))
            ->line("{$validity}. Si vence, pedile al sanatorio que te lo reenvíe.")
            ->salutation('Sanatorio San Benito');
    }
}
