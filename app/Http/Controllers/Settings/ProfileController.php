<?php

namespace App\Http\Controllers\Settings;

use App\Enums\Permission;
use App\Enums\ProfessionalDegree;
use App\Enums\ProfessionalGender;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Models\HealthInsurance;
use App\Services\PatientService;
use App\Services\ProfessionalService;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /**
     * Show «Mi perfil» (d87): every field read-only, plus which groups the user may edit.
     */
    public function edit(Request $request): Response
    {
        $user = $request->user();
        $patient = $user->patient;
        $professional = $user->professional;
        $slotDuration = null;

        if (Permission::OwnAgendaSettingsUpdate->allows($user) && $professional !== null) {
            $slotDuration = $professional->slot_duration_minutes;
        }

        $canEditBasic = Permission::canEditOwnBasic($user);
        $canEditSensitive = Permission::canEditOwnSensitive($user);

        return Inertia::render('Settings/Profile', [
            'mustVerifyEmail' => $user instanceof MustVerifyEmail,
            'status' => $request->session()->get('status'),
            'slot_duration_minutes' => $slotDuration,
            'canEditBasic' => $canEditBasic,
            'canEditSensitive' => $canEditSensitive,
            'account' => [
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
            ],
            'patient' => $patient === null ? null : [
                'dni' => $patient->dni,
                'birth_date' => $patient->birth_date?->format('Y-m-d'),
                'address' => $patient->address,
                'health_insurance_id' => $patient->health_insurance_id,
                'health_insurance' => $patient->health_insurance,
                'affiliate_number' => $patient->affiliate_number,
            ],
            'professional' => $professional === null ? null : [
                'dni' => $professional->dni,
                'gender' => $professional->gender?->value,
                'degree' => $professional->degree?->value,
                'title' => $professional->title,
                'license_number' => $professional->license_number,
                'specialties' => $professional->specialties()->pluck('specialties.name')->all(),
            ],
            'healthInsurances' => $patient !== null && $canEditBasic
                ? HealthInsurance::query()->orderBy('name')->get(['id', 'name'])
                : [],
            'degrees' => array_map(fn (ProfessionalDegree $degree) => ['value' => $degree->value, 'label' => $degree->label()], ProfessionalDegree::cases()),
            'genders' => array_map(fn (ProfessionalGender $gender) => ['value' => $gender->value, 'label' => $gender->label()], ProfessionalGender::cases()),
        ]);
    }

    /**
     * Save «Mi perfil» (d87): only the groups the user may edit (the request rejects the rest).
     */
    public function update(ProfileUpdateRequest $request, PatientService $patients, ProfessionalService $professionals): RedirectResponse
    {
        $user = $request->user();
        $data = $request->validated();

        DB::transaction(function () use ($user, $data, $patients, $professionals): void {
            if (Permission::canEditOwnBasic($user)) {
                $user->fill(Arr::only($data, ProfileUpdateRequest::ACCOUNT_BASIC));

                if ($user->isDirty('email')) {
                    $user->email_verified_at = null;
                }

                $user->save();

                $patients->syncIdentity($user);
                $professionals->syncIdentity($user);

                if ($user->patient !== null) {
                    $user->patient->update(Arr::only($data, ['birth_date', 'address']));
                    $patients->syncHealthInsurance(
                        $user->patient,
                        $data['health_insurance_id'] ?? null,
                        $data['affiliate_number'] ?? null,
                    );
                }
            }

            if (Permission::canEditOwnSensitive($user)) {
                if ($user->professional !== null) {
                    $user->professional->update(Arr::only($data, ['dni', 'gender', 'degree', 'license_number']));
                } elseif ($user->patient !== null) {
                    $user->patient->update(Arr::only($data, ['dni']));
                }
            }
        });

        return to_route('profile.edit')->with('toast', ['message' => 'Guardaste los cambios de tu perfil.', 'variant' => 'ok']);
    }

    /**
     * Delete the user's account.
     */
    public function destroy(Request $request): RedirectResponse
    {
        $request->validate([
            'password' => ['required', 'current_password'],
        ]);

        $user = $request->user();

        Auth::logout();

        $user->delete();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }
}
