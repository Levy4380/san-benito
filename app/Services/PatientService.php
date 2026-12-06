<?php

namespace App\Services;

use App\Enums\Permission;
use App\Models\Patient;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Contracts\Pagination\Paginator;
use Illuminate\Pagination\Paginator as SimplePaginator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class PatientService
{
    /**
     * @param  array{name: string, email: string, password?: string|null, dni: string, birth_date: string, phone?: string|null, address?: string|null, health_insurance_id?: int|null, affiliate_number?: string|null}  $data
     */
    public function register(array $data): User
    {
        return DB::transaction(function () use ($data) {
            $chart = Patient::query()
                ->where('email', $data['email'])
                ->lockForUpdate()
                ->first();

            if ($chart !== null) {
                if ($chart->user_id !== null) {
                    throw ValidationException::withMessages([
                        'email' => 'El correo ya está registrado.',
                    ]);
                }

                return $this->attachAccount($chart, $data);
            }

            if (User::query()->where('email', $data['email'])->exists()) {
                throw ValidationException::withMessages([
                    'email' => 'El correo ya está registrado.',
                ]);
            }

            /* d86: a chart created without email is matched by DNI (birth date must match too). */
            $chartWithoutEmail = Patient::query()
                ->where('dni', $data['dni'])
                ->whereNull('user_id')
                ->whereNull('email')
                ->lockForUpdate()
                ->first();

            if ($chartWithoutEmail !== null) {
                return $this->attachAccount($chartWithoutEmail, $data);
            }

            return $this->createAccount($data);
        });
    }

    /**
     * d88: staff creates a patient account. No password is loaded: the account is born pending and the patient gets
     * the invitation mail with the one-use link to create it.
     *
     * @param  array{name: string, email: string, dni: string, birth_date: string, phone?: string|null, address?: string|null, health_insurance_id?: int|null, affiliate_number?: string|null}  $data
     */
    public function registerByStaff(array $data): User
    {
        unset($data['password']);

        $user = $this->register($data);
        app(AccountInvitationService::class)->invite($user);

        return $user;
    }

    /**
     * d89: staff creates the account of a chart that has none. The account is born without password (d88) and the
     * patient gets the invitation mail. The chart's email is used; when it has none, `$email` is saved on both.
     */
    public function createAccountForChart(Patient $patient, ?string $email = null): User
    {
        $user = DB::transaction(function () use ($patient, $email): User {
            $chart = Patient::query()->whereKey($patient->id)->lockForUpdate()->firstOrFail();

            if ($chart->user_id !== null) {
                throw ValidationException::withMessages(['email' => 'El paciente ya tiene cuenta.']);
            }

            $address = $chart->email ?? $email;

            if ($address === null || $address === '') {
                throw ValidationException::withMessages(['email' => 'Cargá el correo del paciente para crear la cuenta.']);
            }

            if (User::query()->where('email', $address)->exists()
                || Patient::query()->where('email', $address)->whereKeyNot($chart->id)->exists()) {
                throw ValidationException::withMessages(['email' => 'El correo ya está registrado.']);
            }

            $user = User::query()->create([
                'name' => $chart->name,
                'email' => $address,
                'phone' => $chart->phone,
            ]);

            $chart->update(['user_id' => $user->id, 'email' => $address]);
            $user->assignRole('patient');

            return $user;
        });

        app(AccountInvitationService::class)->invite($user);

        return $user;
    }

    /**
     * @param  array{name: string, email?: string|null, dni: string, birth_date: string, phone?: string|null, address?: string|null, health_insurance_id?: int|null, affiliate_number?: string|null}  $data
     */
    public function createWithoutAccount(array $data): Patient
    {
        return DB::transaction(function () use ($data) {
            $patient = Patient::query()->create([
                'name' => $data['name'],
                'email' => $data['email'] ?? null,
                'phone' => $data['phone'] ?? null,
                'dni' => $data['dni'],
                'birth_date' => $data['birth_date'],
                'address' => $data['address'] ?? null,
                'health_insurance_id' => $this->healthInsuranceIdFor($data),
                'affiliate_number' => $this->affiliateNumberFor($data),
            ]);

            return $patient;
        });
    }

    public function syncIdentity(User $user): void
    {
        $patient = $user->patient;

        if ($patient === null) {
            return;
        }

        $patient->update([
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
        ]);
    }

    public function syncHealthInsurance(Patient $patient, ?int $healthInsuranceId, ?string $affiliateNumber = null): Patient
    {
        $patient->update([
            'health_insurance_id' => $healthInsuranceId,
            'affiliate_number' => $healthInsuranceId === null ? null : $affiliateNumber,
        ]);

        return $patient->refresh()->load(['user', 'insurance']);
    }

    public function forUser(User $user): Patient
    {
        $patient = $user->patient;

        if ($patient === null) {
            abort(403);
        }

        return $patient;
    }

    /**
     * Picker search for booking (D10 by capability): staff see every patient, a professional only
     * the ones linked to them (D21). Empty term lists everyone alphabetically, `$perPage` at a time (d90).
     *
     * @return Paginator<int, array{id: int, name: string, dni: string, health_insurance: array{id: int, name: string}|null}>
     */
    public function search(User $viewer, string $term, int $page = 1, int $perPage = 25): Paginator
    {
        if (Permission::AppointmentsAssign->allows($viewer)) {
            $query = Patient::query();
        } elseif ($viewer->professional) {
            $query = $viewer->professional->patients()->getQuery();
        } else {
            return new SimplePaginator([], $perPage, 1);
        }

        $term = trim($term);

        if ($term !== '') {
            $query->where(function ($patients) use ($term) {
                $patients->where('patients.dni', 'like', '%'.$term.'%')
                    ->orWhere('patients.name', 'like', '%'.$term.'%');
            });
        }

        return $query->orderBy('patients.name')
            ->orderBy('patients.id')
            ->with('insurance:id,name')
            ->simplePaginate($perPage, ['patients.id', 'patients.name', 'patients.dni', 'patients.health_insurance_id'], 'page', $page)
            ->through(fn (Patient $patient) => [
                'id' => $patient->id,
                'name' => $patient->name,
                'dni' => $patient->dni,
                'health_insurance' => $this->coverageOf($patient),
            ]);
    }

    /**
     * The patient's obra social as `{id, name}` for booking (d40), or null (Particular).
     *
     * @return array{id: int, name: string}|null
     */
    public function coverageOf(?Patient $patient): ?array
    {
        $insurance = $patient?->health_insurance_id === null ? null : $patient->insurance;

        return $insurance === null ? null : ['id' => $insurance->id, 'name' => $insurance->name];
    }

    /**
     * Query string `health_insurance_id`: vacío o "all" = Todas (lista completa).
     *
     * @return array{id: ?int, value: string}
     */
    public function parseHealthInsuranceFilter(mixed $input): array
    {
        if (! is_string($input) || $input === '' || $input === 'all') {
            return ['id' => null, 'value' => 'all'];
        }

        return ['id' => (int) $input, 'value' => $input];
    }

    /**
     * Admin Pacientes, 25 per page (d72).
     *
     * @return LengthAwarePaginator<int, Patient>
     */
    public function list(?string $term = null, ?int $healthInsuranceId = null): LengthAwarePaginator
    {
        $query = Patient::query()
            ->with(['user', 'insurance'])
            ->orderBy('id');

        if ($healthInsuranceId !== null) {
            $query->where('health_insurance_id', $healthInsuranceId);
        }

        $term = trim((string) $term);

        if ($term !== '') {
            $query->where(function ($patients) use ($term) {
                $patients->where('dni', 'like', '%'.$term.'%')
                    ->orWhere('name', 'like', '%'.$term.'%')
                    ->orWhere('email', 'like', '%'.$term.'%');
            });
        }

        return $query->paginate(25)->withQueryString();
    }

    /**
     * @param  array{name: string, email: string, password?: string|null, dni: string, birth_date: string, phone?: string|null, address?: string|null, health_insurance_id?: int|null, affiliate_number?: string|null}  $data
     */
    private function createAccount(array $data): User
    {
        $user = User::query()->create([
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'password' => isset($data['password']) ? Hash::make($data['password']) : null,
        ]);

        $patient = Patient::query()->create([
            'user_id' => $user->id,
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'dni' => $data['dni'],
            'birth_date' => $data['birth_date'],
            'address' => $data['address'] ?? null,
            'health_insurance_id' => $this->healthInsuranceIdFor($data),
            'affiliate_number' => $this->affiliateNumberFor($data),
        ]);

        $user->assignRole('patient');

        return $user;
    }

    /**
     * @param  array{name: string, email: string, password?: string|null, dni: string, birth_date: string, phone?: string|null}  $data
     */
    private function attachAccount(Patient $patient, array $data): User
    {
        $errors = [];

        if ($patient->dni !== $data['dni']) {
            $errors['dni'] = 'El DNI no coincide con la ficha.';
        }

        $birthDate = $patient->birth_date->toDateString();
        $submitted = Carbon::parse($data['birth_date'])->toDateString();

        if ($birthDate !== $submitted) {
            $errors['birth_date'] = 'La fecha de nacimiento no coincide con la ficha.';
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        $user = User::query()->create([
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'password' => isset($data['password']) ? Hash::make($data['password']) : null,
        ]);

        $patient->update([
            'user_id' => $user->id,
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'address' => $data['address'] ?? $patient->address,
        ]);

        $user->assignRole('patient');

        return $user;
    }

    /**
     * d56: the número de afiliado only makes sense with an obra social (Particular has none).
     *
     * @param  array<string, mixed>  $data
     */
    private function affiliateNumberFor(array $data): ?string
    {
        if ($this->healthInsuranceIdFor($data) === null) {
            return null;
        }

        return $data['affiliate_number'] ?? null;
    }

    /**
     * d86: one obra social per patient, or null (Particular).
     *
     * @param  array<string, mixed>  $data
     */
    private function healthInsuranceIdFor(array $data): ?int
    {
        $insurance = $data['health_insurance_id'] ?? null;

        if ($insurance === null || $insurance === '') {
            return null;
        }

        return (int) $insurance;
    }
}
