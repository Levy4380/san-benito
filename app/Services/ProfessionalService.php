<?php

namespace App\Services;

use App\Enums\ProfessionalDegree;
use App\Enums\ProfessionalGender;
use App\Models\Professional;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class ProfessionalService
{
    /**
     * Alta de professional (d55). With `with_account` it also creates the `users` row and assigns the
     * `professional` role (D10); the account is born without password (d88) and gets the invitation mail; without it, only the domain record exists: agenda, turnos and cirugías
     * work, but nobody can log in as that professional.
     *
     * @param  array{with_account?: bool, name: string, email?: string|null, phone?: string|null, dni: string, gender: string, degree: string, license_number: string, specialty_ids: list<int>, health_insurance_ids?: list<int>, slot_duration_minutes?: int}  $data
     */
    public function create(array $data): Professional
    {
        $professional = DB::transaction(function () use ($data) {
            $user = null;

            if ($data['with_account'] ?? false) {
                $user = User::query()->create([
                    'name' => $data['name'],
                    'email' => $data['email'],
                    'phone' => $data['phone'] ?? null,
                ]);
            }

            $professional = Professional::query()->create([
                'user_id' => $user?->id,
                'name' => $data['name'],
                'email' => $data['email'] ?? null,
                'phone' => $data['phone'] ?? null,
                'dni' => $data['dni'],
                'gender' => $data['gender'],
                'degree' => $data['degree'],
                'license_number' => $data['license_number'],
                'slot_duration_minutes' => $data['slot_duration_minutes'] ?? 40, // d91: 40 min by default
            ]);

            $professional->specialties()->sync($data['specialty_ids']);
            $professional->healthInsurances()->sync($data['health_insurance_ids'] ?? []);

            $user?->assignRole('professional');

            return $professional;
        });

        /* d88: no password is loaded; the invitation mail lets the professional create it. */
        if ($professional->user !== null) {
            app(AccountInvitationService::class)->invite($professional->user);
        }

        return $professional;
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public function genderOptions(): array
    {
        return array_map(fn (ProfessionalGender $gender): array => ['value' => $gender->value, 'label' => $gender->label()], ProfessionalGender::cases());
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public function degreeOptions(): array
    {
        return array_map(fn (ProfessionalDegree $degree): array => ['value' => $degree->value, 'label' => $degree->label()], ProfessionalDegree::cases());
    }

    /**
     * Keeps the professional record in step with its account after a profile edit (same as patients).
     */
    public function syncIdentity(User $user): void
    {
        $user->professional?->update([
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
        ]);
    }

    /**
     * @param  list<int>  $specialtyIds
     */
    public function syncSpecialties(Professional $professional, array $specialtyIds): Professional
    {
        $professional->specialties()->sync($specialtyIds);

        return $professional->refresh()->load(['specialties']);
    }

    /**
     * @param  list<int>  $healthInsuranceIds
     */
    public function syncHealthInsurances(Professional $professional, array $healthInsuranceIds): Professional
    {
        $professional->healthInsurances()->sync($healthInsuranceIds);

        return $professional->refresh()->load(['specialties', 'healthInsurances']);
    }

    public function forUser(User $user): Professional
    {
        $professional = $user->professional;

        if ($professional === null) {
            abort(403);
        }

        return $professional;
    }

    /** d91: duración del turno y cuántos turnos por día ve el paciente («Configurar agenda»). */
    public function updateAgendaSettings(Professional $professional, int $minutes, int $visibleSlots, int $horizonDays = Professional::DEFAULT_BOOKING_HORIZON_DAYS): Professional
    {
        $professional->update([
            'slot_duration_minutes' => $minutes,
            'patient_visible_slots' => $visibleSlots,
            'booking_horizon_days' => $horizonDays,
        ]);

        return $professional->refresh();
    }
}
