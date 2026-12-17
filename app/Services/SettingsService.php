<?php

namespace App\Services;

use App\Enums\Permission;
use App\Models\ClinicScheduleException;
use App\Models\HealthInsurance;
use App\Models\Specialty;
use App\Models\User;

/** Configuración hub (d34, d57): one live summary per category the user may manage. */
class SettingsService
{
    public function __construct(
        private readonly ClinicScheduleService $clinic,
        private readonly NotificationPreferences $notifications,
    ) {}

    /**
     * Keys are present only when the user holds the category's permission.
     *
     * @return array{specialties?: int, healthInsurances?: int, clinic?: array{openDays: list<int>, opensAt: string, closesAt: string, ranges: list<array{start: string, end: string}>, upcomingExceptions: int}, notifications?: array{enabled: int, total: int}}
     */
    public function overview(User $user): array
    {
        $overview = [];

        if (Permission::SpecialtiesManage->allows($user)) {
            $overview['specialties'] = Specialty::query()->count();
        }

        if (Permission::HealthInsurancesManage->allows($user)) {
            $overview['healthInsurances'] = HealthInsurance::query()->count();
        }

        if (Permission::ClinicManage->allows($user)) {
            $shared = $this->clinic->share();
            $overview['clinic'] = [
                'openDays' => $shared['openDays'],
                'opensAt' => $shared['opensAt'],
                'closesAt' => $shared['closesAt'],
                'ranges' => $shared['ranges'],
                'upcomingExceptions' => ClinicScheduleException::query()->upcoming()->count(),
            ];
        }

        if (Permission::NotificationsManage->allows($user)) {
            $switches = $this->notifications->overview();
            $overview['notifications'] = [
                'enabled' => count(array_filter($switches, fn (array $item): bool => $item['enabled'])),
                'total' => count($switches),
            ];
        }

        return $overview;
    }
}
