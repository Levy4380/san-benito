<?php

namespace App\Services;

use App\Models\User;
use App\Notifications\AccountInvitation;
use Illuminate\Auth\Passwords\PasswordBroker;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

/**
 * d88: accounts created by staff have no password. The person gets a mail with a one-use, expiring link
 * (`invitations` password broker, table `account_invitation_tokens`) to create it. Sending again replaces the
 * previous token, so only the newest link works.
 */
class AccountInvitationService
{
    public const BROKER = 'invitations';

    public function invite(User $user): void
    {
        if (! $user->isPendingInvitation()) {
            return;
        }

        $token = $this->broker()->createToken($user);

        $user->forceFill(['invitation_sent_at' => now()])->save();

        $user->notify(new AccountInvitation($token));
    }

    public function tokenIsValid(?User $user, string $token): bool
    {
        return $user !== null
            && $user->isPendingInvitation()
            && $this->broker()->tokenExists($user, $token);
    }

    /**
     * @param  array{email: string, token: string, password: string, password_confirmation?: string}  $credentials
     * @return string Password broker status (`Password::PasswordReset` on success).
     */
    public function accept(array $credentials, ?User &$accepted = null): string
    {
        $user = User::query()->where('email', $credentials['email'])->first();

        if ($user === null || ! $user->isPendingInvitation()) {
            return Password::InvalidToken;
        }

        return $this->broker()->reset($credentials, function (User $user, string $password) use (&$accepted): void {
            $user->forceFill([
                'password' => $password,
                'remember_token' => Str::random(60),
                /* Opening the link proves the mailbox is theirs. */
                'email_verified_at' => $user->email_verified_at ?? now(),
            ])->save();

            $accepted = $user;
        });
    }

    private function broker(): PasswordBroker
    {
        /** @var PasswordBroker */
        return Password::broker(self::BROKER);
    }
}
