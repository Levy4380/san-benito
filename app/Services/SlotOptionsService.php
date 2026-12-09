<?php

namespace App\Services;

use App\Enums\Permission;
use App\Models\Professional;
use App\Models\User;
use Illuminate\Support\Carbon;

/**
 * One payload for every slot picker (patient, the agenda owner, staff). What changes per viewer is
 * decided here, by capability (D10), so the client only reads flags:
 * - `offerMode`: `all` (every free slot, d42/d45) or `earliest-per-day` (patient: the earliest `patient_visible_slots` of the day, d91);
 * - `canOverbook`: staff with `appointments.overbook`, or the owner with `own.appointments.overbook` (d59, d66), may
 *   book outside windows (sobreturno); patients never;
 * - `timeline`: windows + bookings of the day, only for staff and the owner.
 */
class SlotOptionsService
{
    public function __construct(
        private readonly AvailabilityService $availability,
        private readonly AgendaService $agenda,
        private readonly WeeklyScheduleService $schedule,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function forViewer(User $viewer, Professional $professional, ?string $date, ?string $month): array
    {
        $staff = Permission::AppointmentsAssign->allows($viewer);
        $own = Permission::OwnAppointmentsAssign->allows($viewer) && (bool) $viewer->professional?->is($professional);
        $full = $staff || $own;

        if (! $full && ! Permission::ProfessionalsBrowse->allows($viewer)) {
            abort(403);
        }

        $professional->loadMissing(['specialties']);
        $days = $this->availability->upcomingDaysWithSlots($professional, $full ? 10 : 12);
        $day = Carbon::parse($date ?? $days->first() ?? now()->toDateString());
        $slots = $full
            ? $this->availability->freeSlotsOfDay($professional, $day)
            : $this->availability->offerableSlotsPerDay($professional, $day->copy()->startOfDay(), $day->copy()->endOfDay());
        $monthStart = Carbon::parse($month ?? $day->toDateString())->startOfMonth();
        $tones = $this->agenda->tonesForMonth($professional, $monthStart);

        if (! $full) {
            /* Patients only learn whether a day has something to offer, not how full it is. */
            $tones = array_map(fn (string $tone) => $tone === 'has' ? 'has' : 'empty', $tones);
        }

        return [
            'professional' => [
                'id' => $professional->id,
                'name' => $professional->display_name,
                'slotMinutes' => (int) $professional->slot_duration_minutes,
                'specialties' => $professional->specialties
                    ->sortBy('name')
                    ->map(fn ($specialty) => ['id' => $specialty->id, 'name' => $specialty->name])
                    ->values(),
                /* d40: obras sociales the professional accepts, so the confirm step can disable the rest. */
                'healthInsuranceIds' => $professional->healthInsurances()->pluck('health_insurances.id'),
            ],
            'today' => now()->toDateString(),
            'date' => $day->toDateString(),
            'month' => $monthStart->toDateString(),
            'days' => $days->values(),
            'slots' => $slots,
            'tones' => $tones,
            /* d95: days with «No atiende» all day (staff and the owner see them orange; no slots, no sobreturnos). */
            'offDays' => $full ? $this->schedule->offDays($professional, $monthStart->copy()->subDays(7), $monthStart->copy()->endOfMonth()->addDays(7)) : [],
            'offerMode' => $full ? 'all' : 'earliest-per-day',
            'canOverbook' => ($staff && Permission::AppointmentsOverbook->allows($viewer))
                || ($own && Permission::OwnAppointmentsOverbook->allows($viewer)),
            'timeline' => $full ? $this->agenda->dayTimeline($professional, $day) : null,
        ];
    }
}
