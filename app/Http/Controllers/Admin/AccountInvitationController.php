<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\CreatePatientAccountRequest;
use App\Models\Patient;
use App\Models\Professional;
use App\Models\User;
use App\Services\AccountInvitationService;
use App\Services\PatientService;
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

    /**
     * d89: «Crear cuenta» for a chart without account: saves the email if the chart had none, creates the account
     * without password and sends the invitation.
     */
    public function createPatientAccount(CreatePatientAccountRequest $request, Patient $patient, PatientService $patients): RedirectResponse
    {
        if ($patient->user_id !== null) {
            return back()->with('toast', ['message' => "{$patient->name} ya tiene cuenta.", 'variant' => 'info']);
        }

        $user = $patients->createAccountForChart($patient, $request->validated('email'));

        return back()->with('toast', ['message' => "Creamos la cuenta de {$user->name} y le enviamos la invitación a {$user->email}.", 'variant' => 'ok']);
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
