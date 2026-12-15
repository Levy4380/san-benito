<?php

namespace App\Http\Controllers\Admin;

use App\Enums\SurgeryStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ScheduleSurgeryRequest;
use App\Http\Requests\Admin\StoreSurgeryRequest;
use App\Models\Appointment;
use App\Models\Surgery;
use App\Services\AdminSurgeryService;
use App\Services\ClinicScheduleService;
use App\Services\SurgeryService;
use App\Support\SearchCriteria;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class SurgeryController extends Controller
{
    public function index(Request $request, AdminSurgeryService $surgeries): Response|RedirectResponse
    {
        $this->authorize('viewAny', Surgery::class);

        // Compat: ex `?section=history` workflow tab → Buscador.
        if (in_array($request->string('section')->toString(), ['history', 'search'], true)) {
            return redirect()->route('admin.search.surgeries', $request->except('section'));
        }

        $section = $this->section($request->string('section')->toString());

        return Inertia::render('Admin/Surgeries', $this->listProps($request, $surgeries, $section));
    }

    public function search(Request $request, AdminSurgeryService $surgeries): Response
    {
        $this->authorize('viewAny', Surgery::class);

        return Inertia::render('Admin/Surgeries', $this->listProps($request, $surgeries, 'search'));
    }

    public function create(AdminSurgeryService $surgeries): JsonResponse
    {
        $this->authorize('create', Surgery::class);

        $options = $surgeries->filterOptions();

        return response()->json([
            'professionals' => $options['professionals'],
            'healthInsurances' => $options['healthInsurances'],
        ]);
    }

    public function store(StoreSurgeryRequest $request, SurgeryService $surgeries): RedirectResponse
    {
        $this->authorize('create', Surgery::class);

        $insurance = $request->validated('health_insurance_id');

        $surgery = $surgeries->request(
            $request->user(),
            (int) $request->validated('patient_id'),
            (int) $request->validated('professional_id'),
            $insurance === null ? null : (int) $insurance,
            (string) $request->validated('process'),
            (array) $request->validated('codes', []),
            $request->validated('note'),
        );

        $section = $surgery->status === SurgeryStatus::ToSchedule ? 'approved' : 'pending';

        return redirect()
            ->route('admin.surgeries.index', ['section' => $section])
            ->with('toast', [
                'message' => $section === 'approved'
                    ? 'Solicitaste la cirugía. Quedó a programar.'
                    : 'Solicitaste la cirugía.',
                'variant' => 'ok',
            ]);
    }

    public function patients(Request $request, AdminSurgeryService $surgeries): JsonResponse
    {
        $this->authorize('create', Surgery::class);

        return response()->json([
            'patients' => $surgeries->searchPatients($request->string('q')->toString()),
        ]);
    }

    public function markRequested(Surgery $surgery, SurgeryService $surgeries): RedirectResponse
    {
        $this->authorize('markRequested', $surgery);

        $surgeries->markRequested($surgery);

        return redirect()
            ->route('admin.surgeries.index', ['section' => 'requested', 'surgery' => $surgery->id])
            ->with('toast', [
                'message' => 'Marcaste la cirugía como solicitada.',
                'variant' => 'ok',
            ]);
    }

    public function approve(Surgery $surgery, SurgeryService $surgeries): RedirectResponse
    {
        $this->authorize('approve', $surgery);

        $surgeries->approve($surgery);

        return redirect()
            ->route('admin.surgeries.index', ['section' => 'approved', 'surgery' => $surgery->id])
            ->with('toast', [
                'message' => 'Cirugía aprobada. Quedó a programar.',
                'variant' => 'ok',
            ]);
    }

    public function calendar(Request $request, ClinicScheduleService $clinic, AdminSurgeryService $surgeries): Response
    {
        $this->authorize('viewAny', Surgery::class);

        return Inertia::render('Admin/SurgeryCalendar', $this->calendarProps($request, null, $clinic, $surgeries));
    }

    public function schedule(Request $request, Surgery $surgery, ClinicScheduleService $clinic, AdminSurgeryService $surgeries): Response
    {
        $this->authorize('schedule', $surgery);

        if (! $surgery->isSchedulable()) {
            throw ValidationException::withMessages([
                'status' => 'Solo se puede programar una cirugía a programar o reprogramar una programada que no empezó.',
            ]);
        }

        $surgery->load(['patient', 'professional.specialties', 'healthInsurance']);

        return Inertia::render('Admin/SurgeryCalendar', $this->calendarProps($request, $surgery, $clinic, $surgeries));
    }

    public function storeSchedule(ScheduleSurgeryRequest $request, Surgery $surgery, SurgeryService $surgeries): RedirectResponse
    {
        $this->authorize('schedule', $surgery);

        $rescheduling = $surgery->status === SurgeryStatus::Scheduled;

        $saved = $surgeries->schedule(
            $surgery,
            (string) $request->validated('starts_at'),
            (string) $request->validated('ends_at'),
        );

        return redirect()
            ->route('admin.surgeries.index', ['section' => 'approved', 'surgery' => $saved->id])
            ->with('toast', [
                'message' => sprintf(
                    $rescheduling ? 'Cirugía reprogramada: %s %s–%s.' : 'Cirugía programada: %s %s–%s.',
                    $saved->starts_at?->toDateString(),
                    $saved->starts_at?->format('H:i'),
                    $saved->ends_at?->format('H:i'),
                ),
                'variant' => 'ok',
            ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function listProps(Request $request, AdminSurgeryService $surgeries, string $section): array
    {
        $filters = [
            'q' => trim($request->string('q')->toString()),
            'specialty_id' => $request->integer('specialty_id') ?: null,
            'professional_id' => $request->integer('professional_id') ?: null,
            'health_insurance_id' => $this->insuranceFilter($request),
            'status' => $section === 'approved' ? $this->statusFilter($request) : null,
            'date' => $request->filled('date') ? $request->string('date')->toString() : null,
        ];

        $by = $section === 'search' ? SearchCriteria::surgeryBy($request, true) : null;
        $searched = $section !== 'search' || $by !== null;

        return [
            'section' => $section,
            'surgeries' => $searched
                ? $surgeries->paginate($section, $filters)
                : SearchCriteria::emptyPaginator($request),
            'filters' => $filters,
            'by' => $section === 'search' ? $by : null,
            'openSurgery' => $surgeries->findInSection($section, $request->integer('surgery')),
            ...$surgeries->filterOptions(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function calendarProps(Request $request, ?Surgery $scheduling, ClinicScheduleService $clinic, AdminSurgeryService $surgeries): array
    {
        $today = now()->toDateString();
        $defaultDate = match (true) {
            $scheduling === null => $today,
            $scheduling->status === SurgeryStatus::Scheduled && $scheduling->starts_at !== null => $scheduling->starts_at->toDateString(),
            default => now()->addDay()->toDateString(),
        };
        $date = $this->wallDate($request->string('date')->toString(), $defaultDate);

        if ($scheduling !== null && $date < $today) {
            $date = $defaultDate;
        }

        $month = $this->wallDate($request->string('month')->toString(), substr($date, 0, 7).'-01');
        $monthStart = Carbon::parse($month)->startOfMonth();
        $monthEnd = $monthStart->copy()->endOfMonth();

        $counts = Surgery::query()
            ->where('status', SurgeryStatus::Scheduled)
            ->whereDate('starts_at', '>=', $monthStart->toDateString())
            ->whereDate('starts_at', '<=', $monthEnd->toDateString())
            ->selectRaw('DATE(starts_at) as day, COUNT(*) as total')
            ->groupByRaw('DATE(starts_at)')
            ->pluck('total', 'day');

        $tones = [];

        for ($cursor = $monthStart->copy(); $cursor->lte($monthEnd); $cursor->addDay()) {
            $key = $cursor->toDateString();
            $total = (int) ($counts[$key] ?? 0);
            $tones[$key] = $total >= 3 ? 'full' : ($total > 0 ? 'has' : 'empty');
        }

        $daySurgeries = Surgery::query()
            ->with(['patient', 'professional.specialties', 'healthInsurance'])
            ->scheduledOnDate($date)
            ->when($scheduling !== null, fn ($query) => $query->whereKeyNot($scheduling->id))
            ->get();

        /* d61: while scheduling, the requesting professional's reservations of the day also block the slot. */
        $doctorAppointments = $scheduling === null
            ? new Collection
            : Appointment::query()
                ->with(['patient', 'specialty'])
                ->where('professional_id', $scheduling->professional_id)
                ->overlapping(Carbon::parse($date)->startOfDay(), Carbon::parse($date)->endOfDay())
                ->orderBy('starts_at')
                ->get();

        /* d68: the week shown when the calendar has room; it starts on `start` (default: the selected day). */
        $weekStart = $this->wallDate($request->string('start')->toString(), $date);
        $weekEnd = Carbon::parse($weekStart)->addDays(6)->toDateString();
        $weekSurgeries = $surgeries->scheduledBetween($weekStart, $weekEnd)
            ->reject(fn (Surgery $other) => $other->id === $scheduling?->id)
            ->values();
        $weekDoctorAppointments = $scheduling === null
            ? new Collection
            : Appointment::query()
                ->with(['patient', 'specialty'])
                ->where('professional_id', $scheduling->professional_id)
                ->overlapping(Carbon::parse($weekStart)->startOfDay(), Carbon::parse($weekEnd)->endOfDay())
                ->orderBy('starts_at')
                ->get();

        $from = $this->section($request->string('from')->toString() ?: ($scheduling === null ? 'pending' : 'approved'));

        return [
            'date' => $date,
            'month' => $monthStart->toDateString(),
            'today' => $today,
            'now' => now()->format('Y-m-d H:i:s'),
            'from' => $from,
            'scheduling' => $scheduling !== null,
            'surgery' => $scheduling,
            'suggestion' => $this->suggestion($date, $daySurgeries, $clinic, $doctorAppointments),
            'gaps' => $this->freeGaps($date, $daySurgeries, $clinic, $doctorAppointments),
            'doctorAppointments' => $doctorAppointments,
            'tones' => $tones,
            'daySurgeries' => $daySurgeries,
            'weekStart' => $weekStart,
            'weekSurgeries' => $weekSurgeries,
            'weekDoctorAppointments' => $weekDoctorAppointments,
        ];
    }

    /**
     * @param  Collection<int, Surgery>  $busy
     * @return array{starts_at: string, ends_at: string}|null
     */
    private function suggestion(string $date, $busy, ClinicScheduleService $clinic, ?Collection $appointments = null): ?array
    {
        $gaps = $this->freeGaps($date, $busy, $clinic, $appointments);

        if ($gaps === []) {
            return null;
        }

        [$from, $to] = $gaps[0];
        $end = min($from + 60, $to);

        if ($end - $from < 30) {
            return null;
        }

        return [
            'starts_at' => $this->minutesToTime($from),
            'ends_at' => $this->minutesToTime($end),
        ];
    }

    /**
     * @param  Collection<int, Surgery>  $busy
     * @param  Collection<int, Appointment>|null  $appointments  the requesting professional's reservations (d61)
     * @return list<array{0: int, 1: int}>
     */
    private function freeGaps(string $date, $busy, ClinicScheduleService $clinic, ?Collection $appointments = null): array
    {
        $hours = $clinic->hoursOn($date);

        if ($hours === null) {
            return [];
        }

        $dayStart = $this->clockMinutes($hours['opensAt']);
        $dayEnd = $this->clockMinutes($hours['closesAt']);
        $today = now()->toDateString();

        if ($date < $today) {
            $cursor = 24 * 60;
        } elseif ($date > $today) {
            $cursor = $dayStart;
        } else {
            $minutes = (now()->hour * 60) + now()->minute;
            $cursor = max($dayStart, (int) (ceil($minutes / 5) * 5));
        }

        $ranges = $busy
            ->filter(fn (Surgery $surgery): bool => $surgery->starts_at !== null && $surgery->ends_at !== null)
            ->map(fn (Surgery $surgery): array => [
                ($surgery->starts_at->hour * 60) + $surgery->starts_at->minute,
                ($surgery->ends_at->hour * 60) + $surgery->ends_at->minute,
            ])
            ->values()
            ->concat(($appointments ?? collect())->map(fn (Appointment $appointment): array => [
                ($appointment->starts_at->hour * 60) + $appointment->starts_at->minute,
                ($appointment->ends_at->hour * 60) + $appointment->ends_at->minute,
            ]))
            ->sortBy(fn (array $range): int => $range[0])
            ->values();

        $gaps = [];

        foreach ($ranges as [$start, $end]) {
            if ($start - $cursor >= 30) {
                $gaps[] = [$cursor, $start];
            }

            $cursor = max($cursor, $end);
        }

        if ($dayEnd - $cursor >= 30) {
            $gaps[] = [$cursor, $dayEnd];
        }

        return $gaps;
    }

    private function minutesToTime(int $minutes): string
    {
        $minutes = max(0, min($minutes, (23 * 60) + 55));

        return sprintf('%02d:%02d', intdiv($minutes, 60), $minutes % 60);
    }

    private function clockMinutes(string $clock): int
    {
        [$hour, $minute] = array_map(intval(...), explode(':', $clock));

        return ($hour * 60) + $minute;
    }

    private function wallDate(string $value, string $fallback): string
    {
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) !== 1) {
            return $fallback;
        }

        $parsed = Carbon::createFromFormat('Y-m-d', $value);

        return $parsed instanceof Carbon ? $parsed->toDateString() : $fallback;
    }

    private function section(string $section): string
    {
        return in_array($section, ['pending', 'requested', 'approved', 'search'], true) ? $section : 'pending';
    }

    private function insuranceFilter(Request $request): int|string|null
    {
        $value = $request->input('health_insurance_id');

        if ($value === null || $value === '' || $value === 'all') {
            return null;
        }

        if ($value === 'particular') {
            return 'particular';
        }

        $id = (int) $value;

        return $id > 0 ? $id : null;
    }

    private function statusFilter(Request $request): ?string
    {
        $status = $request->string('status')->toString();

        if ($status === SurgeryStatus::ToSchedule->value || $status === SurgeryStatus::Scheduled->value) {
            return $status;
        }

        return null;
    }
}
