<?php

namespace App\Services;

use App\Enums\SurgeryStatus;
use App\Models\HealthInsurance;
use App\Models\Patient;
use App\Models\Professional;
use App\Models\Specialty;
use App\Models\Surgery;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Carbon;

class AdminSurgeryService
{
    /**
     * @param  array{q?: string, specialty_id?: int|null, professional_id?: int|null, patient_id?: int|null, health_insurance_id?: int|string|null, status?: string|null, date?: string|null}  $filters
     */
    public function paginate(string $section, array $filters, ?int $professionalId = null): LengthAwarePaginator
    {
        $section = $this->section($section);
        $paginator = $this->filtered($section, $filters, $professionalId)->paginate(25)->withQueryString();

        if ($section !== 'approved') {
            return $paginator;
        }

        $previousStatus = null;

        if ($paginator->currentPage() > 1) {
            $previous = $this->filtered($section, $filters, $professionalId)
                ->skip(($paginator->currentPage() - 1) * 25 - 1)
                ->first();
            $previousStatus = $previous?->status->value;
        }

        $paginator->getCollection()->transform(function (Surgery $surgery) use (&$previousStatus): Surgery {
            $current = $surgery->status->value;
            $surgery->setAttribute(
                'opens_scheduled_group',
                $current === SurgeryStatus::Scheduled->value && $previousStatus !== SurgeryStatus::Scheduled->value,
            );
            $previousStatus = $current;

            return $surgery;
        });

        return $paginator;
    }

    /**
     * @return array{pending: int, requested: int, approved: int}
     */
    public function counts(?int $professionalId = null): array
    {
        return [
            'pending' => $this->sectionQuery('pending', $professionalId)->count(),
            'requested' => $this->sectionQuery('requested', $professionalId)->count(),
            'approved' => $this->sectionQuery('approved', $professionalId)->count(),
        ];
    }

    /**
     * @return array{professionals: Collection<int, Professional>, specialties: Collection<int, Specialty>, healthInsurances: Collection<int, HealthInsurance>}
     */
    public function filterOptions(): array
    {
        return [
            'professionals' => Professional::query()->with(['specialties'])->orderBy('id')->get(),
            'specialties' => Specialty::query()->orderBy('name')->get(),
            'healthInsurances' => HealthInsurance::query()->orderBy('name')->get(),
        ];
    }

    /**
     * Portal create JSON: obras sociales only (no professionals list).
     *
     * @return array{healthInsurances: Collection<int, HealthInsurance>}
     */
    public function createOptionsForProfessional(): array
    {
        return [
            'healthInsurances' => HealthInsurance::query()->orderBy('name')->get(),
        ];
    }

    /**
     * @return Collection<int, Patient>
     */
    public function searchPatients(string $term): Collection
    {
        $term = trim($term);

        if (mb_strlen($term) < 2) {
            return new Collection;
        }

        $like = '%'.$term.'%';

        return Patient::query()
            ->with('insurance')
            ->where(function (Builder $patients) use ($like): void {
                $patients->where('patients.name', 'like', $like)
                    ->orWhere('patients.dni', 'like', $like)
                    ->orWhere('patients.email', 'like', $like);
            })
            ->orderBy('id')
            ->limit(25)
            ->get();
    }

    /**
     * Portal create search: only patients linked to the professional.
     *
     * @return Collection<int, Patient>
     */
    public function searchLinkedPatients(Professional $professional, string $term): Collection
    {
        $term = trim($term);

        if (mb_strlen($term) < 2) {
            return new Collection;
        }

        $like = '%'.$term.'%';

        return $professional->patients()
            ->with('insurance')
            ->where(function (Builder $patients) use ($like): void {
                $patients->where('patients.name', 'like', $like)
                    ->orWhere('patients.dni', 'like', $like)
                    ->orWhere('patients.email', 'like', $like);
            })
            ->orderBy('patients.id')
            ->limit(25)
            ->get();
    }

    /**
     * @param  array{q?: string, specialty_id?: int|null, professional_id?: int|null, patient_id?: int|null, health_insurance_id?: int|string|null, status?: string|null, date?: string|null}  $filters
     * @return Builder<Surgery>
     */
    private function filtered(string $section, array $filters, ?int $professionalId = null): Builder
    {
        $query = $this->sectionQuery($section, $professionalId)
            ->with(['patient', 'professional.specialties', 'healthInsurance']);

        $term = trim((string) ($filters['q'] ?? ''));

        if ($term !== '') {
            $like = '%'.$term.'%';
            $query->whereHas('patient', function (Builder $patient) use ($like): void {
                $patient->where('patients.name', 'like', $like)
                    ->orWhere('patients.dni', 'like', $like);
            });
        }

        if (! empty($filters['patient_id'])) {
            $query->where('patient_id', (int) $filters['patient_id']);
        }

        if ($professionalId === null && ! empty($filters['professional_id'])) {
            $query->where('professional_id', (int) $filters['professional_id']);
        }

        if (! empty($filters['specialty_id'])) {
            $specialtyId = (int) $filters['specialty_id'];
            $query->whereHas('professional', function (Builder $professional) use ($specialtyId): void {
                $professional->whereHas('specialties', function (Builder $specialties) use ($specialtyId): void {
                    $specialties->whereKey($specialtyId);
                });
            });
        }

        $insurance = $filters['health_insurance_id'] ?? null;

        if ($insurance === 'particular') {
            $query->whereNull('health_insurance_id');
        } elseif (! empty($insurance)) {
            $query->where('health_insurance_id', (int) $insurance);
        }

        if (! empty($filters['date'])) {
            $query->whereDate('starts_at', $filters['date']);
        }

        if (! empty($filters['upcoming'])) {
            // Futuros (d103): cirugías con fecha que todavía no empezó; las que no tienen fecha no entran.
            $query->whereNotNull('starts_at')->where('starts_at', '>', now())->reorder()->orderBy('starts_at')->orderBy('id');
        }

        if ($section === 'approved') {
            $status = $filters['status'] ?? null;

            if ($status === SurgeryStatus::ToSchedule->value || $status === SurgeryStatus::Scheduled->value) {
                $query->where('status', $status);
            }
        }

        return $query;
    }

    public function findInSection(string $section, int $id, ?int $professionalId = null): ?Surgery
    {
        if ($id < 1) {
            return null;
        }

        return $this->sectionQuery($this->section($section), $professionalId)
            ->with(['patient', 'professional.specialties', 'healthInsurance'])
            ->whereKey($id)
            ->first();
    }

    /**
     * @return Collection<int, Surgery>
     */
    public function scheduledOnDate(string $date, ?int $professionalId = null): Collection
    {
        $query = Surgery::query()
            ->with(['patient', 'professional.specialties', 'healthInsurance'])
            ->scheduledOnDate($date);

        $this->constrainProfessional($query, $professionalId);

        return $query->get();
    }

    /**
     * Scheduled surgeries whose start falls in [from, to] (Y-m-d, both inclusive): the week of the calendar (d68).
     *
     * @return Collection<int, Surgery>
     */
    public function scheduledBetween(string $from, string $to, ?int $professionalId = null): Collection
    {
        $query = Surgery::query()
            ->with(['patient', 'professional.specialties', 'healthInsurance'])
            ->where('status', SurgeryStatus::Scheduled)
            ->whereDate('starts_at', '>=', $from)
            ->whereDate('starts_at', '<=', $to)
            ->orderBy('starts_at');

        $this->constrainProfessional($query, $professionalId);

        return $query->get();
    }

    /**
     * Staff home: the first surgeries scheduled today (d53).
     *
     * @return Collection<int, Surgery>
     */
    /**
     * «Mis turnos» del paciente (d85): sus cirugías programadas desde el inicio de hoy (las de hoy siguen
     * visibles todo el día), por `starts_at` asc. Sin fecha (pendiente / solicitada / a programar) no entran.
     *
     * @return Collection<int, Surgery>
     */
    public function upcomingScheduledForPatient(Patient $patient): Collection
    {
        return Surgery::query()
            ->with(['professional.specialties', 'healthInsurance'])
            ->where('patient_id', $patient->id)
            ->where('status', SurgeryStatus::Scheduled)
            ->where('ends_at', '>', now()->startOfDay())
            ->orderBy('starts_at')
            ->get();
    }

    /**
     * d101: las próximas cirugías programadas del paciente que todavía no terminaron (home del paciente).
     *
     * @return Collection<int, Surgery>
     */
    public function nextScheduledForPatient(Patient $patient, int $limit = 5): Collection
    {
        return Surgery::query()
            ->with(['professional.specialties', 'healthInsurance'])
            ->where('patient_id', $patient->id)
            ->where('status', SurgeryStatus::Scheduled)
            ->where('ends_at', '>', now())
            ->orderBy('starts_at')
            ->limit($limit)
            ->get();
    }

    /**
     * d106: todas las cirugías programadas del paciente cuya hora de inicio todavía no llegó (página «Próximos»).
     *
     * @return Collection<int, Surgery>
     */
    public function futureScheduledForPatient(Patient $patient): Collection
    {
        return Surgery::query()
            ->with(['professional.specialties', 'healthInsurance', 'patient'])
            ->where('patient_id', $patient->id)
            ->where('status', SurgeryStatus::Scheduled)
            ->where('starts_at', '>', now())
            ->orderBy('starts_at')
            ->get();
    }

    public function scheduledToday(int $limit = 3): Collection
    {
        return Surgery::query()
            ->with(['patient', 'professional.specialties', 'healthInsurance'])
            ->scheduledOnDate(now()->toDateString())
            ->limit($limit)
            ->get();
    }

    /**
     * @return array<string, int>
     */
    public function monthScheduledCounts(Carbon|string $monthStart, Carbon|string $monthEnd, ?int $professionalId = null): array
    {
        $start = $monthStart instanceof Carbon ? $monthStart : Carbon::parse($monthStart);
        $end = $monthEnd instanceof Carbon ? $monthEnd : Carbon::parse($monthEnd);

        $query = Surgery::query()
            ->where('status', SurgeryStatus::Scheduled)
            ->whereDate('starts_at', '>=', $start->toDateString())
            ->whereDate('starts_at', '<=', $end->toDateString());

        $this->constrainProfessional($query, $professionalId);

        return $query
            ->selectRaw('DATE(starts_at) as day, COUNT(*) as total')
            ->groupByRaw('DATE(starts_at)')
            ->pluck('total', 'day')
            ->map(fn ($total): int => (int) $total)
            ->all();
    }

    /**
     * @return Builder<Surgery>
     */
    private function sectionQuery(string $section, ?int $professionalId = null): Builder
    {
        $query = Surgery::query()->inSection($section);
        $this->constrainProfessional($query, $professionalId);

        return $query;
    }

    /**
     * @param  Builder<Surgery>  $query
     */
    private function constrainProfessional(Builder $query, ?int $professionalId): void
    {
        if ($professionalId !== null) {
            $query->where('professional_id', $professionalId);
        }
    }

    private function section(string $section): string
    {
        return in_array($section, ['pending', 'requested', 'approved', 'search'], true) ? $section : 'pending';
    }
}
