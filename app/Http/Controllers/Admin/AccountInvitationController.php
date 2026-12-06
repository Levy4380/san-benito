<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Patient;
use App\Models\Professional;
use App\Models\User;
use App\Services\AccountInvitationService;
use App\Support\ProfileEditing;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * d88: «Reenviar invitación» from the ficha of a patient, a professional or an admin whose account has no password
 * yet. Same hierarchy as editing basic data (d87): admin → patients and professionals; super admin also admins.
 */
class AccountInvitationController extends Controller
{
    public function patient(Request $request, Patient $patient, AccountInvitationService $invitations): RedirectResponse
    {
        return $this->resend($request, $patient->user, false, $invitations);
    }

    public function professional(Request $request, Professional $professional, AccountInvitationService $invitations): RedirectResponse
    {
        return $this->resend($request, $professional->user, false, $invitations);
    }

    public function staff(Request $request, User $user, AccountInvitationService $invitations): RedirectResponse
    {
        if (! $user->hasAnyRole(['admin', 'super_admin'])) {
            abort(404);
        }

        return $this->resend($request, $user, true, $invitations);
    }

    private function resend(Request $request, ?User $user, bool $staffTarget, AccountInvitationService $invitations): RedirectResponse
    {
        if ($user === null) {
            abort(404);
        }

        abort_unless(ProfileEditing::canEditBasic($request->user(), $user, $staffTarget), 403);

        if (! $user->isPendingInvitation()) {
            return back()->with('toast', ['message' => "{$user->name} ya creó su contraseña.", 'variant' => 'info']);
        }

        $invitations->invite($user);

        return back()->with('toast', ['message' => "Reenviamos la invitación a {$user->email}.", 'variant' => 'ok']);
    }
}
