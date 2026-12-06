<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AdminUserService
{
    /**
     * d88: bootstrap only (artisan `app:create-super-admin`, there is no mail service for the first account): this is
     * the one place a password is set at creation. The admin panel never loads one, see `create`.
     *
     * @param  array{name: string, email: string, password: string, role: string, phone?: string|null}  $data
     */
    public function createWithPassword(array $data): User
    {
        $user = $this->create(Arr::except($data, 'password'), invite: false);
        $user->forceFill(['password' => $data['password']])->save();

        return $user;
    }

    /**
     * @param  array{name: string, email: string, role: string, phone?: string|null}  $data
     */
    public function create(array $data, bool $invite = true): User
    {
        $role = $data['role'];

        if (! in_array($role, ['admin', 'super_admin'], true)) {
            throw ValidationException::withMessages([
                'role' => 'El rol no es válido.',
            ]);
        }

        $user = DB::transaction(function () use ($data, $role) {
            /* d88: staff never loads a password; the invitation mail lets the person create it. */
            $user = User::query()->create([
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'] ?? null,
            ]);

            $user->assignRole($role);

            return $user;
        });

        if ($invite) {
            app(AccountInvitationService::class)->invite($user);
        }

        return $user;
    }

    /**
     * Administradores, 25 per page (d72).
     *
     * @return LengthAwarePaginator<int, User>
     */
    public function listStaff(?string $term = null): LengthAwarePaginator
    {
        $query = User::query()
            ->role(['admin', 'super_admin'])
            ->with('roles')
            ->orderBy('id');

        $term = trim((string) $term);

        if ($term !== '') {
            $query->where(function ($users) use ($term) {
                $users->where('name', 'like', '%'.$term.'%')
                    ->orWhere('email', 'like', '%'.$term.'%');
            });
        }

        $users = $query->paginate(25)->withQueryString();
        /* d88: «Pendiente de contraseña» + reenviar invitación in the ficha. */
        $users->getCollection()->each->append('invitation_pending');

        return $users;
    }
}
