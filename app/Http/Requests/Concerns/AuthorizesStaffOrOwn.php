<?php

namespace App\Http\Requests\Concerns;

use App\Enums\Permission;
use App\Models\Professional;

/**
 * Staff-or-own authorization by capability (D10), never by route name: a route that names a
 * `{professional}` is allowed with the staff permission, or with the own permission when that
 * professional is the actor; a route without one acts on the actor's own agenda.
 */
trait AuthorizesStaffOrOwn
{
    protected function staffOrOwn(Permission $staff, Permission $own): bool
    {
        $user = $this->user();

        if ($user === null) {
            return false;
        }

        $target = $this->route('professional');

        if ($target === null) {
            return $own->allows($user);
        }

        $targetId = $target instanceof Professional ? $target->id : (int) $target;

        return $staff->allows($user)
            || ($own->allows($user) && $user->professional?->id === $targetId);
    }
}
