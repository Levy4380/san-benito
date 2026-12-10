<?php

namespace App\Services;

use App\Models\Patient;
use App\Models\Professional;
use App\Models\Specialty;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class BookingWizardService
{
    public function __construct(
        private readonly ProfessionalSearchService $search,
        private readonly AvailabilityService $availability,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function pageData(?string $coverage, ?int $specialtyId, ?int $professionalId, ?string $date, Patient $patient, ?string $startsAt = null): array
    {
        $patient->loadMissing('insurance');
        $insuranceId = $patient->health_insurance_id;
        $effective = $this->effectiveCoverage($coverage, $insuranceId);

        $specialties = $effective === null
            ? collect()
            : $this->specialtiesFor($effective, $insuranceId);

        $professionals = collect();
        $nearestProfessionalId = null;

        if ($effective !== null && $specialtyId && $professionalId === null) {
            $found = $this->search->search($specialtyId, null, true);

            if ($effective === 'health_insurance' && $insuranceId !== null) {
                $found = $this->onlyProfessionalsWithInsurance($found, $insuranceId);
            }

            [$professionals, $nearestProfessionalId] = $this->professionalsWithAvailability($found);
        }

        $professional = null;
        $slots = collect();
        $daysWithSlots = collect();

        if ($effective !== null && $professionalId) {
            $professional = Professional::query()->with(['specialties'])->find($professionalId);

            if (
                $professional
                && $effective === 'health_insurance'
                && $insuranceId !== null
                && ! $professional->healthInsurances()->whereKey($insuranceId)->exists()
            ) {
                $professional = null;
            }

            if ($professional) {
                $daysWithSlots = $this->availability->upcomingDaysWithSlots($professional, 12);
                if ($date) {
                    $start = Carbon::parse($date)->startOfDay();
                    $end = Carbon::parse($date)->endOfDay();
                    $slots = $this->availability->offerableSlotsPerDay($professional, $start, $end);
                } else {
                    /* d91: the earliest `patient_visible_slots` of each of the next 12 days with an offer. */
                    $days = $daysWithSlots->all();
                    $slots = $this->availability->offerableSlotsPerDay(
                        $professional,
                        now(),
                        $this->availability->bookingHorizonEnd($professional),
                    )->filter(fn (array $slot): bool => in_array(substr($slot['starts_at'], 0, 10), $days, true))->values();
                }
            }
        }

        $confirm = $professional && $specialtyId ? $this->offeredSlot($professional, $startsAt) : null;

        return [
            'specialties' => $specialties,
            'professionals' => $professionals,
            'nearest_professional_id' => $nearestProfessionalId,
            'professional' => $professional,
            'slots' => $slots,
            'daysWithSlots' => $daysWithSlots,
            'has_health_insurance' => $insuranceId !== null,
            'my_health_insurance' => $insuranceId === null ? null : ['id' => $insuranceId, 'name' => $patient->insurance->name],
            'filters' => [
                'coverage' => $effective,
                'specialty_id' => $effective ? $specialtyId : null,
                'professional_id' => $professional?->id,
                'date' => $professional ? $date : null,
                'starts_at' => $confirm['starts_at'] ?? null,
            ],
            'confirm' => $confirm,
        ];
    }

    /**
     * d77: the Confirmar step only opens for a slot the patient is offered that day (d91);
     * anything else (stale link, taken or skipped slot) falls back to Horario.
     *
     * @return array{starts_at: string, ends_at: string}|null
     */
    private function offeredSlot(Professional $professional, ?string $startsAt): ?array
    {
        if ($startsAt === null || $startsAt === '') {
            return null;
        }

        try {
            $day = Carbon::createFromFormat('Y-m-d H:i:s', $startsAt);
        } catch (\Throwable) {
            return null;
        }

        if ($day === null || $day->format('Y-m-d H:i:s') !== $startsAt) {
            return null;
        }

        $offer = $this->availability
            ->offerableSlotsPerDay($professional, $day->copy()->startOfDay(), $day->copy()->endOfDay())
            ->first(fn (array $slot): bool => $slot['starts_at'] === $startsAt);

        return $offer !== null
            ? ['starts_at' => $offer['starts_at'], 'ends_at' => $offer['ends_at']]
            : null;
    }

    private function effectiveCoverage(?string $coverage, ?int $insuranceId): ?string
    {
        if ($coverage === 'particular') {
            return 'particular';
        }

        if ($coverage === 'health_insurance' && $insuranceId !== null) {
            return 'health_insurance';
        }

        return null;
    }

    /**
     * @return Collection<int, Specialty>
     */
    private function specialtiesFor(string $coverage, ?int $insuranceId): Collection
    {
        if ($coverage === 'health_insurance' && $insuranceId !== null) {
            return Specialty::query()
                ->whereHas('professionals', function ($professionals) use ($insuranceId): void {
                    $professionals->whereHas('healthInsurances', function ($insurances) use ($insuranceId): void {
                        $insurances->whereKey($insuranceId);
                    });
                })
                ->orderBy('name')
                ->get();
        }

        return $this->search->specialties(onlyWithProfessionals: true);
    }

    /**
     * @param  Collection<int, Professional>  $professionals
     * @return Collection<int, Professional>
     */
    private function onlyProfessionalsWithInsurance(Collection $professionals, int $insuranceId): Collection
    {
        if ($professionals->isEmpty()) {
            return $professionals;
        }

        $allowed = Professional::query()
            ->whereKey($professionals->modelKeys())
            ->whereHas('healthInsurances', function ($insurances) use ($insuranceId): void {
                $insurances->whereKey($insuranceId);
            })
            ->pluck('id');

        return $professionals->whereIn('id', $allowed->all())->values();
    }

    /**
     * Professionals with at least one free calculated slot (each professional's booking horizon, d107), nearest first.
     *
     * @param  Collection<int, Professional>  $professionals
     * @return array{0: Collection<int, Professional>, 1: ?int}
     */
    private function professionalsWithAvailability(Collection $professionals): array
    {
        $nearestId = null;
        $nearestAt = null;
        $withSlots = collect();

        foreach ($professionals as $professional) {
            $startsAt = $this->availability->nextAvailableStartsAt($professional);

            if ($startsAt === null) {
                continue;
            }

            // d77: the card shows the professional's first free slot.
            $professional->setAttribute('next_starts_at', $startsAt);
            $withSlots->push($professional);

            if ($nearestAt === null || $startsAt < $nearestAt) {
                $nearestAt = $startsAt;
                $nearestId = $professional->id;
            }
        }

        if ($nearestId !== null) {
            $withSlots = $withSlots
                ->sortBy(fn (Professional $professional): int => $professional->id === $nearestId ? 0 : 1)
                ->values();
        }

        return [$withSlots, $nearestId];
    }
}
