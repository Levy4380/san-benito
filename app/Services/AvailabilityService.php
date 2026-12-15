<?php

namespace App\Services;

use App\Models\Appointment;
use App\Models\AvailabilityWindow;
use App\Models\Professional;
use App\Models\Surgery;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class AvailabilityService
{
    public function __construct(
        private readonly ClinicScheduleService $clinic,
        private readonly WeeklyScheduleService $schedule,
    ) {}

    /**
     * @return Collection<int, array{starts_at: string, ends_at: string}>
     */
    public function calculateSlots(Professional $professional, Carbon $rangeStart, Carbon $rangeEnd): Collection
    {
        $duration = (int) $professional->slot_duration_minutes;

        /* d63: weekly schedule ± exceptions + franjas puntuales. */
        $windows = $this->schedule->effectiveWindows($professional, $rangeStart, $rangeEnd);

        $appointments = Appointment::query()
            ->forProfessional($professional)
            ->overlapping($rangeStart, $rangeEnd)
            ->get();

        /* d61: the professional's own scheduled surgeries block their slots. */
        $surgeries = Surgery::query()
            ->scheduledForProfessionalOverlapping($professional->id, $rangeStart, $rangeEnd)
            ->get(['id', 'starts_at', 'ends_at']);

        $now = now();
        $slots = collect();

        foreach ($windows as $window) {
            $cursor = $window->starts_at->copy();
            $windowEnd = $window->ends_at;

            while (true) {
                $slotEnd = $cursor->copy()->addMinutes($duration);

                if ($slotEnd->gt($windowEnd)) {
                    break;
                }

                if ($cursor->gt($now) && $this->clinic->contains($cursor, $slotEnd)) {
                    $overlaps = $appointments->contains(function (Appointment $appointment) use ($cursor, $slotEnd) {
                        return $appointment->starts_at->lt($slotEnd) && $appointment->ends_at->gt($cursor);
                    }) || $surgeries->contains(function (Surgery $surgery) use ($cursor, $slotEnd) {
                        return $surgery->starts_at !== null && $surgery->ends_at !== null
                            && $surgery->starts_at->lt($slotEnd) && $surgery->ends_at->gt($cursor);
                    });

                    if (! $overlaps) {
                        $slots->push([
                            'starts_at' => $cursor->format('Y-m-d H:i:s'),
                            'ends_at' => $slotEnd->format('Y-m-d H:i:s'),
                        ]);
                    }
                }

                $cursor = $slotEnd;
            }
        }

        return $slots->sortBy('starts_at')->values();
    }

    /**
     * Every free calculated slot of one day from now on (past day = none). Staff and the agenda owner
     * offer all of them (d42, d45); patients get `offerableSlotsPerDay` instead (d91).
     *
     * @return Collection<int, array{starts_at: string, ends_at: string}>
     */
    public function freeSlotsOfDay(Professional $professional, Carbon $day): Collection
    {
        $dayStart = $day->copy()->startOfDay();
        $dayEnd = $day->copy()->endOfDay();

        if ($dayEnd->lt(now())) {
            return collect();
        }

        return $this->calculateSlots($professional, $dayStart->lt(now()) ? now() : $dayStart, $dayEnd)->values();
    }

    /**
     * d91 (replaces d39): what a patient is offered. The earliest `patient_visible_slots` free slots of each civil day
     * (institutional timezone), in order, so the agenda fills from the start of the day.
     *
     * @return Collection<int, array{starts_at: string, ends_at: string}>
     */
    public function offerableSlotsPerDay(Professional $professional, Carbon $rangeStart, Carbon $rangeEnd): Collection
    {
        $perDay = max(1, (int) $professional->patient_visible_slots);
        $horizon = $this->bookingHorizonEnd($professional);

        /* d107: nothing is offered past the professional's booking horizon. */
        if ($rangeStart->gt($horizon)) {
            return collect();
        }

        return $this->calculateSlots($professional, $rangeStart, $rangeEnd->gt($horizon) ? $horizon : $rangeEnd)
            ->groupBy(fn (array $slot): string => substr($slot['starts_at'], 0, 10))
            ->flatMap(fn (Collection $day): Collection => $day->take($perDay))
            ->values();
    }

    /** d91: whether `$startsAt` is one of the slots the patient is offered that day. */
    public function isOfferedToPatient(Professional $professional, string $startsAt): bool
    {
        $day = Carbon::parse($startsAt);

        return $this->offerableSlotsPerDay($professional, $day->copy()->startOfDay(), $day->copy()->endOfDay())
            ->contains(fn (array $slot): bool => $slot['starts_at'] === $startsAt);
    }

    /** `$ignore`: the reservation being moved (reprogramar) does not block its own new slot. */
    public function isBookableSlot(Professional $professional, Carbon $startsAt, ?Appointment $ignore = null): bool
    {
        $duration = (int) $professional->slot_duration_minutes;
        $endsAt = $startsAt->copy()->addMinutes($duration);

        if (! $startsAt->gt(now()) || ! $this->clinic->contains($startsAt, $endsAt)) {
            return false;
        }

        $window = $this->schedule
            ->effectiveWindows($professional, $startsAt->copy()->startOfDay(), $endsAt->copy()->endOfDay())
            ->first(fn (AvailabilityWindow $candidate) => $candidate->starts_at->lte($startsAt) && $candidate->ends_at->gte($endsAt));

        if ($window === null) {
            return false;
        }

        $offset = (int) $window->starts_at->diffInMinutes($startsAt, false);

        if ($offset < 0 || $offset % $duration !== 0) {
            return false;
        }

        $overlaps = Appointment::query()
            ->forProfessional($professional)
            ->overlapping($startsAt, $endsAt)
            ->when($ignore !== null, fn ($query) => $query->whereKeyNot($ignore->id))
            ->exists();

        return ! $overlaps && ! $this->hasSurgeryAt($professional, $startsAt, $endsAt);
    }

    /** d61: the professional is in the operating room (a scheduled surgery of theirs overlaps). */
    public function hasSurgeryAt(Professional $professional, Carbon $startsAt, Carbon $endsAt): bool
    {
        return Surgery::query()
            ->scheduledForProfessionalOverlapping($professional->id, $startsAt, $endsAt)
            ->exists();
    }

    /** d107: last instant patients can be offered a turno (`booking_horizon_days`, default 60). */
    public function bookingHorizonEnd(Professional $professional): Carbon
    {
        $days = (int) ($professional->booking_horizon_days ?: Professional::DEFAULT_BOOKING_HORIZON_DAYS);

        return now()->addDays($days)->endOfDay();
    }

    /**
     * @return Collection<int, string> Y-m-d keys of days that have at least one free slot
     */
    public function upcomingDaysWithSlots(Professional $professional, int $limitDays): Collection
    {
        $start = now();
        $end = $this->bookingHorizonEnd($professional);
        $slots = $this->calculateSlots($professional, $start, $end);

        return $slots
            ->map(fn (array $slot) => substr($slot['starts_at'], 0, 10))
            ->unique()
            ->take($limitDays)
            ->values();
    }

    public function nextAvailableStartsAt(Professional $professional, ?Carbon $until = null): ?string
    {
        $slot = $this->calculateSlots(
            $professional,
            now(),
            $until ?? $this->bookingHorizonEnd($professional),
        )->first();

        return is_array($slot) ? $slot['starts_at'] : null;
    }
}
