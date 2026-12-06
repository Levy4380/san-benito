<?php

namespace App\Support;

use App\Enums\Permission;
use App\Models\User;

/**
 * d87: who may edit whose data. Basic data = name, email, phone (+ the patient's birth date, address, obra social
 * and afiliado); sensitive data = DNI (+ the professional's degree, gender and matrícula).
 *
 * - Own data: `own.profile.{basic,sensitive}.update`, or the any permission.
 * - A patient's or a professional's data: `profile.{basic,sensitive}.update` (admin, super_admin).
 * - Another admin's or super admin's data: the any permission **and** `admins.manage` (super_admin only).
 */
final class ProfileEditing
{
    /**
     * @param  User|null  $owner  The account behind the data (null: a chart / ficha without account).
     * @param  bool  $staffTarget  The data belongs to an admin or super admin.
     */
    public static function canEditBasic(?User $viewer, ?User $owner, bool $staffTarget = false): bool
    {
        return self::allows($viewer, $owner, $staffTarget, Permission::OwnProfileBasicUpdate, Permission::ProfileBasicUpdate);
    }

    public static function canEditSensitive(?User $viewer, ?User $owner, bool $staffTarget = false): bool
    {
        return self::allows($viewer, $owner, $staffTarget, Permission::OwnProfileSensitiveUpdate, Permission::ProfileSensitiveUpdate);
    }

    private static function allows(?User $viewer, ?User $owner, bool $staffTarget, Permission $own, Permission $any): bool
    {
        if ($viewer === null) {
            return false;
        }

        if ($owner !== null && $owner->is($viewer)) {
            return $own->allows($viewer) || $any->allows($viewer);
        }

        if (! $any->allows($viewer)) {
            return false;
        }

        return ! $staffTarget || Permission::AdminsManage->allows($viewer);
    }
}
