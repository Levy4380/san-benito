<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AccountInvitationService;
use App\Support\RoleRedirector;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\Rules;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

/**
 * d88: the page behind the link of the invitation mail. The person creates the password and enters; the link works
 * once and expires. An invalid, used or expired link shows a notice (staff can resend from the ficha).
 */
class AccountInvitationController extends Controller
{
    public function show(Request $request, string $token, AccountInvitationService $invitations): Response
    {
        $email = (string) $request->query('email', '');
        $user = $email === '' ? null : User::query()->where('email', $email)->first();

        return Inertia::render('auth/create-password', [
            'token' => $token,
            'email' => $email,
            'name' => $user?->name,
            'valid' => $invitations->tokenIsValid($user, $token),
        ]);
    }

    public function store(Request $request, AccountInvitationService $invitations): SymfonyResponse
    {
        $credentials = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'confirmed', Rules\Password::defaults()],
        ]) + ['password_confirmation' => (string) $request->input('password_confirmation')];

        $accepted = null;
        $status = $invitations->accept($credentials, $accepted);

        if ($status !== Password::PasswordReset || $accepted === null) {
            throw ValidationException::withMessages([
                'email' => 'El enlace no es válido o ya venció. Pedile al sanatorio que te envíe otro.',
            ]);
        }

        event(new PasswordReset($accepted));

        Auth::login($accepted);
        $request->session()->regenerate();

        return Inertia::location(redirect()->to(RoleRedirector::landing($accepted)));
    }
}
