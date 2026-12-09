<?php

namespace App\Http\Controllers;

use App\Http\Requests\PersonData\UpdatePatientDataRequest;
use App\Http\Requests\PersonData\UpdateProfessionalDataRequest;
use App\Http\Requests\PersonData\UpdateStaffUserDataRequest;
use App\Models\Patient;
use App\Models\Professional;
use App\Models\User;
use App\Services\PatientService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

/**
 * d87: «Editar» in the fichas. Staff changes the basic and/or sensitive data of a patient, a professional or
 * (super admin only) another admin; the request already dropped what the viewer may not change.
 */
class PersonDataController extends Controller
{
    public function patient(UpdatePatientDataRequest $request, Patient $patient, PatientService $patients): RedirectResponse
    {
        $data = $request->validated();

        DB::transaction(function () use ($request, $patient, $patients, $data): void {
            if ($request->canEditBasic()) {
                $patient->update(Arr::only($data, ['name', 'email', 'phone', 'birth_date', 'address']));
                $patients->syncHealthInsurance($patient, $data['health_insurance_id'] ?? null, $data['affiliate_number'] ?? null);
                $this->syncAccount($patient->user, $data);
            }

            if ($request->canEditSensitive()) {
                $patient->update(Arr::only($data, ['dni']));
            }
        });

        return $this->saved($patient->name);
    }

    public function professional(UpdateProfessionalDataRequest $request, Professional $professional): RedirectResponse
    {
        $data = $request->validated();

        DB::transaction(function () use ($request, $professional, $data): void {
            if ($request->canEditBasic()) {
                $professional->update(Arr::only($data, ['name', 'email', 'phone']));
                $this->syncAccount($professional->user, $data);
            }

            if ($request->canEditSensitive()) {
                $professional->update(Arr::only($data, ['dni', 'gender', 'degree', 'license_number']));
            }
        });

        return $this->saved($professional->refresh()->display_name);
    }

    public function staff(UpdateStaffUserDataRequest $request, User $user): RedirectResponse
    {
        if (! $user->hasAnyRole(['admin', 'super_admin'])) {
            abort(404);
        }

        if ($request->canEditBasic()) {
            $this->syncAccount($user, $request->validated());
        }

        return $this->saved($user->name);
    }

    /**
     * The account mirrors the ficha's name, email and phone (the reverse of `syncIdentity`).
     *
     * @param  array<string, mixed>  $data
     */
    private function syncAccount(?User $user, array $data): void
    {
        if ($user === null) {
            return;
        }

        $user->fill(Arr::only($data, ['name', 'email', 'phone']));

        if ($user->isDirty('email')) {
            $user->email_verified_at = null;
        }

        $user->save();
    }

    private function saved(string $name): RedirectResponse
    {
        return back()->with('toast', ['message' => "Guardaste los datos de {$name}.", 'variant' => 'ok']);
    }
}
