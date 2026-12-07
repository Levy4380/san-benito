<?php

namespace App\Services;

use App\Models\Appointment;
use App\Models\AvailabilityException;
use App\Models\AvailabilityRule;
use App\Models\AvailabilityWindow;
use App\Models\Professional;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/**
 * Weekly schedule with exceptions (d63). The franjas of a day are computed, never stored:
 *   base   = the ranges of the rules of that ISO weekday, or the hours of an «otro horario» exception;
 *   + the stored `availability_windows` that start that day (franjas puntuales: legacy N×M and sobreturnos);
 *   − every «no atiende» exception of that day (all day, or its hours).
 * Slots, offers, tones and timelines read these effective windows (`AvailabilityService`, `AgendaService`).
 */
class WeeklyScheduleService
{
    public function __construct(private readonly ClinicScheduleService $clinic) {}

    /**
     * Effective windows overlapping [$from, $to], sorted by start. Each item is an `AvailabilityWindow`: a stored
     * franja puntual keeps its row (and id); a computed or merged one is unsaved (`id` null). `source` is
     * `rule` (from the schedule or an exception) or `puntual` (a stored row untouched).
     *
     * @return Collection<int, AvailabilityWindow>
     */
    public function effectiveWindows(Professional $professional, Carbon $from, Carbon $to): Collection
    {
        $firstDay = $from->copy()->startOfDay();
        $lastDay = $to->copy()->startOfDay();

        if ($lastDay->lt($firstDay)) {
            return collect();
        }

        $rules = AvailabilityRule::query()->where('professional_id', $professional->id)->orderBy('id')->get();
        $exceptions = AvailabilityException::query()
            ->where('professional_id', $professional->id)
            ->touching($firstDay, $lastDay)
            ->orderBy('id')
            ->get();
        /* A puntual window that starts the day before can reach into the range. */
        $stored = AvailabilityWindow::query()
            ->forProfessional($professional)
            ->overlapping($firstDay->copy()->subDay(), $lastDay->copy()->endOfDay())
            ->orderBy('starts_at')
            ->get();

        $out = collect();

        for ($day = $firstDay->copy()->subDay(); $day->lte($lastDay); $day->addDay()) {
            foreach ($this->dayIntervals($professional, $day, $rules, $exceptions, $stored) as [$start, $end, $model]) {
                $window = $model ?? new AvailabilityWindow([
                    'professional_id' => $professional->id,
                    'starts_at' => $day->copy()->addMinutes($start),
                    'ends_at' => $day->copy()->addMinutes($end),
                ]);
                $window->setAttribute('source', $model ? 'puntual' : 'rule');

                if ($window->starts_at->lt($to) && $window->ends_at->gt($from)) {
                    $out->push($window);
                }
            }
        }

        return $out->sortBy(fn (AvailabilityWindow $window) => $window->starts_at->format('Y-m-d H:i:s'))->values();
    }

    /**
     * d95: the professional does not attend that civil day («No atiende» all day).
     */
    public function isOffDay(Professional $professional, Carbon|string $date): bool
    {
        $key = $date instanceof Carbon ? $date->toDateString() : substr($date, 0, 10);

        return AvailabilityException::query()
            ->where('professional_id', $professional->id)
            ->where('mode', AvailabilityException::MODE_OFF)
            ->where('all_day', true)
            ->touching($key, $key)
            ->exists();
    }

    /**
     * d95: the civil days of [$from, $to] on which the professional does not attend (all-day «No atiende»).
     *
     * @return list<string> Y-m-d
     */
    public function offDays(Professional $professional, Carbon $from, Carbon $to): array
    {
        $days = [];

        AvailabilityException::query()
            ->where('professional_id', $professional->id)
            ->where('mode', AvailabilityException::MODE_OFF)
            ->where('all_day', true)
            ->touching($from, $to)
            ->get()
            ->each(function (AvailabilityException $exception) use (&$days, $from, $to): void {
                $start = Carbon::parse(max($exception->starts_on->toDateString(), $from->toDateString()));
                $end = Carbon::parse(min($exception->ends_on->toDateString(), $to->toDateString()));

                for ($day = $start->copy(); $day->lte($end); $day->addDay()) {
                    $days[$day->toDateString()] = true;
                }
            });

        ksort($days);

        return array_keys($days);
    }

    /**
     * Future reservations that no effective window covers whole («Turnos a reprogramar», d63).
     *
     * @return Collection<int, array{appointment: Appointment, reason: string}>
     */
    public function pendingAppointments(Professional $professional): Collection
    {
        $appointments = Appointment::query()
            ->forProfessional($professional)
            ->with(['patient.user', 'specialty', 'professional.specialties'])
            ->where('starts_at', '>', now())
            ->orderBy('starts_at')
            ->get();

        if ($appointments->isEmpty()) {
            return collect();
        }

        /** @var Appointment $last */
        $last = $appointments->last();
        $windows = $this->effectiveWindows($professional, now()->startOfDay(), $last->ends_at->copy()->endOfDay());
        $exceptions = AvailabilityException::query()
            ->where('professional_id', $professional->id)
            ->where('mode', AvailabilityException::MODE_OFF)
            ->touching(now(), $last->ends_at)
            ->get();

        return $appointments
            ->reject(fn (Appointment $appointment) => $windows->contains(
                fn (AvailabilityWindow $window) => $window->starts_at->lte($appointment->starts_at) && $window->ends_at->gte($appointment->ends_at),
            ))
            ->map(function (Appointment $appointment) use ($exceptions): array {
                $day = $appointment->starts_at->toDateString();
                $off = $exceptions->first(function (AvailabilityException $exception) use ($appointment, $day): bool {
                    if ($exception->starts_on->toDateString() > $day || $exception->ends_on->toDateString() < $day) {
                        return false;
                    }
                    if ($exception->all_day) {
                        return true;
                    }
                    $minutes = ($appointment->starts_at->hour * 60) + $appointment->starts_at->minute;

                    return $minutes < $this->minutes((string) $exception->closes_at)
                        && $minutes + (int) $appointment->starts_at->diffInMinutes($appointment->ends_at) > $this->minutes((string) $exception->opens_at);
                });

                return [
                    'appointment' => $appointment,
                    'reason' => $off ? 'Excepción: '.($off->reason ?? 'no atiende') : 'Fuera del horario',
                ];
            })
            ->values();
    }

    /**
     * @param  array{weekdays: list<int|string>, ranges: list<array{start: string, end: string}>}  $data
     */
    public function saveRule(Professional $professional, array $data, ?AvailabilityRule $rule = null): AvailabilityRule
    {
        $weekdays = collect($data['weekdays'])->map(fn ($day) => (int) $day)->unique()->sort()->values()->all();

        /* d98: the sanatorium's schedule is the authority: no rule on a weekday it does not open, none outside its franjas. */
        $plural = [1 => 'lunes', 2 => 'martes', 3 => 'miércoles', 4 => 'jueves', 5 => 'viernes', 6 => 'sábados', 7 => 'domingos'];
        $clinicSets = [];
        foreach ($weekdays as $weekday) {
            $clinicRanges = $this->clinic->weeklyRanges($weekday);

            if ($clinicRanges === []) {
                throw ValidationException::withMessages(['weekdays' => 'El sanatorio no abre los '.($plural[$weekday] ?? 'días elegidos').'. No se puede cargar un horario esos días.']);
            }

            $clinicSets[] = $clinicRanges;
        }

        $ranges = $this->validRanges($professional, $data['ranges'], 'ranges', $clinicSets);

        $clash = AvailabilityRule::query()
            ->where('professional_id', $professional->id)
            ->when($rule !== null, fn ($query) => $query->whereKeyNot($rule->id))
            ->get()
            ->first(fn (AvailabilityRule $other) => array_intersect($other->weekdays, $weekdays) !== []
                && collect($other->ranges)->contains(fn (array $range) => collect($ranges)->contains(
                    fn (array $mine) => $mine['start'] < $range['end'] && $range['start'] < $mine['end'],
                )));

        if ($clash instanceof AvailabilityRule) {
            throw ValidationException::withMessages([
                'ranges' => 'Se pisa con el horario de '.$this->weekdaysLabel($clash->weekdays).' ('.collect($clash->ranges)->map(fn ($range) => $range['start'].'–'.$range['end'])->implode(' y ').').',
            ]);
        }

        $rule ??= new AvailabilityRule(['professional_id' => $professional->id]);
        $rule->fill(['weekdays' => $weekdays, 'ranges' => $ranges])->save();

        return $rule;
    }

    /**
     * @param  array{mode: string, starts_on: string, ends_on: string, all_day?: bool|null, opens_at?: string|null, closes_at?: string|null, ranges?: list<array{start?: string, end?: string}>|null, reason?: string|null}  $data
     */
    public function saveException(Professional $professional, array $data, ?AvailabilityException $exception = null): AvailabilityException
    {
        $from = Carbon::parse($data['starts_on'])->startOfDay();
        $to = Carbon::parse($data['ends_on'])->startOfDay();

        if ($from->lt(now()->startOfDay())) {
            throw ValidationException::withMessages(['starts_on' => 'La excepción no puede empezar en un día pasado.']);
        }

        if ($to->lt($from)) {
            throw ValidationException::withMessages(['ends_on' => 'La fecha de fin no puede ser anterior a la de inicio.']);
        }

        /* «No atiende» is always the whole day; partial hours go through «Otro horario» (d94). */
        $custom = $data['mode'] === AvailabilityException::MODE_CUSTOM;
        $ranges = null;
        $opensAt = null;
        $closesAt = null;

        /* d98: the sanatorium is the authority: effective franjas of every day of the exception (weekly schedule + its exceptions). */
        $clinicSets = [];
        for ($cursor = $from->copy(); $cursor->lte($to) && count($clinicSets) < 400; $cursor->addDay()) {
            $clinicSets[$cursor->toDateString()] = $this->clinic->rangesOn($cursor);
        }
        $closedDays = array_keys(array_filter($clinicSets, fn (array $set): bool => $set === []));

        if (! $custom && count($closedDays) === count($clinicSets)) {
            throw ValidationException::withMessages(['starts_on' => 'El sanatorio está cerrado '.($from->eq($to) ? 'el '.$from->format('d/m/Y') : 'esos días').'. No hace falta cargar una excepción.']);
        }

        if ($custom && $closedDays !== []) {
            throw ValidationException::withMessages(['starts_on' => 'El sanatorio está cerrado el '.Carbon::parse($closedDays[0])->format('d/m/Y').'. No se puede cargar otro horario ese día.']);
        }

        if ($custom) {
            $input = $data['ranges'] ?? null;
            if (! is_array($input) || $input === []) {
                $input = [['start' => (string) ($data['opens_at'] ?? ''), 'end' => (string) ($data['closes_at'] ?? '')]];
            }
            $ranges = $this->validRanges($professional, $input, 'ranges', array_values($clinicSets));
            $opensAt = $ranges[0]['start'];
            $closesAt = $ranges[count($ranges) - 1]['end'];

            $overlap = AvailabilityException::query()
                ->where('professional_id', $professional->id)
                ->where('mode', AvailabilityException::MODE_CUSTOM)
                ->when($exception !== null, fn ($query) => $query->whereKeyNot($exception->id))
                ->touching($from, $to)
                ->exists();

            if ($overlap) {
                throw ValidationException::withMessages(['starts_on' => 'Esos días ya tienen otro horario cargado. Quitalo primero.']);
            }
        }

        $exception ??= new AvailabilityException(['professional_id' => $professional->id]);
        $exception->fill([
            'mode' => $custom ? AvailabilityException::MODE_CUSTOM : AvailabilityException::MODE_OFF,
            'starts_on' => $from->toDateString(),
            'ends_on' => $to->toDateString(),
            'all_day' => ! $custom,
            'opens_at' => $opensAt,
            'closes_at' => $closesAt,
            'ranges' => $ranges,
            'reason' => $custom ? null : ($data['reason'] ?? 'Otro'),
        ])->save();

        return $exception;
    }

    /**
     * What the agenda page needs for the schedule panels (d63).
     *
     * @return array{rules: Collection<int, AvailabilityRule>, exceptions: Collection<int, AvailabilityException>, pending: Collection<int, array<string, mixed>>}
     */
    public function panelData(Professional $professional): array
    {
        return [
            'rules' => AvailabilityRule::query()->where('professional_id', $professional->id)->orderBy('id')->get(),
            'exceptions' => AvailabilityException::query()
                ->where('professional_id', $professional->id)
                ->whereDate('ends_on', '>=', now()->toDateString())
                ->orderBy('starts_on')
                ->get(),
            'pending' => $this->pendingAppointments($professional)
                ->map(fn (array $item) => [...$item['appointment']->toArray(), 'reason' => $item['reason']])
                ->values(),
        ];
    }

    /**
     * @param  Collection<int, AvailabilityRule>  $rules
     * @param  Collection<int, AvailabilityException>  $exceptions
     * @param  Collection<int, AvailabilityWindow>  $stored
     * @return list<array{0: int, 1: int, 2: AvailabilityWindow|null}> minutes from the day start
     */
    private function dayIntervals(Professional $professional, Carbon $day, Collection $rules, Collection $exceptions, Collection $stored): array
    {
        $key = $day->toDateString();
        $dayExceptions = $exceptions->filter(
            fn (AvailabilityException $exception) => $exception->starts_on->toDateString() <= $key && $exception->ends_on->toDateString() >= $key,
        );
        $custom = $dayExceptions->last(fn (AvailabilityException $exception) => $exception->mode === AvailabilityException::MODE_CUSTOM);

        $base = $custom instanceof AvailabilityException
            ? array_map(fn (array $range) => [$this->minutes($range['start']), $this->minutes($range['end'])], $custom->customRanges())
            : $rules
                ->filter(fn (AvailabilityRule $rule) => in_array($day->dayOfWeekIso, array_map('intval', $rule->weekdays), true))
                ->flatMap(fn (AvailabilityRule $rule) => collect($rule->ranges)->map(fn (array $range) => [$this->minutes($range['start']), $this->minutes($range['end'])]))
                ->all();

        /** @var list<array{0: int, 1: int, 2: AvailabilityWindow|null}> $intervals */
        $intervals = array_map(fn (array $range) => [$range[0], $range[1], null], array_values($base));

        foreach ($stored as $window) {
            if ($window->starts_at->toDateString() !== $key) {
                continue;
            }
            $start = (int) $day->diffInMinutes($window->starts_at);
            $end = (int) $day->diffInMinutes($window->ends_at);
            $merged = false;

            foreach ($intervals as $index => [$from, $to]) {
                if ($start < $to && $from < $end) {
                    $intervals[$index] = [min($from, $start), max($to, $end), null];
                    $merged = true;
                    break;
                }
            }

            if (! $merged) {
                $intervals[] = [$start, $end, $window];
            }
        }

        foreach ($dayExceptions as $exception) {
            if ($exception->mode !== AvailabilityException::MODE_OFF) {
                continue;
            }
            if ($exception->all_day) {
                return [];
            }
            $cutFrom = $this->minutes((string) $exception->opens_at);
            $cutTo = $this->minutes((string) $exception->closes_at);
            $next = [];

            foreach ($intervals as [$from, $to, $model]) {
                if ($to <= $cutFrom || $from >= $cutTo) {
                    $next[] = [$from, $to, $model];

                    continue;
                }
                if ($from < $cutFrom) {
                    $next[] = [$from, $cutFrom, null];
                }
                if ($to > $cutTo) {
                    $next[] = [$cutTo, $to, null];
                }
            }
            $intervals = $next;
        }

        return array_values(array_filter($intervals, fn (array $interval) => $interval[1] > $interval[0]));
    }

    /**
     * @param  list<array{start?: string, end?: string}>  $ranges
     * @param  list<list<array{start: string, end: string}>>  $clinicSets  franjas of the sanatorium for each day the ranges apply to
     * @return list<array{start: string, end: string}>
     */
    private function validRanges(Professional $professional, array $ranges, string $field, array $clinicSets = []): array
    {
        $step = (int) $professional->slot_duration_minutes;
        $clean = [];

        foreach ($ranges as $range) {
            $start = (string) ($range['start'] ?? '');
            $end = (string) ($range['end'] ?? '');

            if (! $this->isClock($start) || ! $this->isClock($end) || $end <= $start) {
                throw ValidationException::withMessages([$field => 'En cada franja, el fin tiene que ser posterior al inicio.']);
            }
            foreach ($clinicSets as $clinicRanges) {
                $inside = collect($clinicRanges)->contains(fn (array $open): bool => $start >= $open['start'] && $end <= $open['end']);

                if (! $inside) {
                    $label = collect($clinicRanges)->map(fn (array $open): string => $open['start'].'–'.$open['end'])->implode(' y ');

                    throw ValidationException::withMessages([$field => "La franja {$start}–{$end} queda fuera del horario del sanatorio ({$label})."]);
                }
            }
            if ($this->minutes($end) - $this->minutes($start) < $step) {
                throw ValidationException::withMessages([$field => "La franja {$start}–{$end} es más corta que un turno ({$step} min)."]);
            }

            $clean[] = ['start' => $start, 'end' => $end];
        }

        if ($clean === []) {
            throw ValidationException::withMessages([$field => 'Agregá al menos una franja.']);
        }

        usort($clean, fn (array $a, array $b) => strcmp($a['start'], $b['start']));

        foreach ($clean as $index => $range) {
            if ($index > 0 && $range['start'] < $clean[$index - 1]['end']) {
                throw ValidationException::withMessages([$field => 'Las franjas '.$clean[$index - 1]['start'].'–'.$clean[$index - 1]['end'].' y '.$range['start'].'–'.$range['end'].' se pisan.']);
            }
        }

        return $clean;
    }

    /**
     * @param  list<int>  $weekdays
     */
    private function weekdaysLabel(array $weekdays): string
    {
        $names = [1 => 'lun', 2 => 'mar', 3 => 'mié', 4 => 'jue', 5 => 'vie', 6 => 'sáb', 7 => 'dom'];

        return collect($weekdays)->map(fn ($day) => $names[(int) $day] ?? '')->implode(', ');
    }

    private function isClock(string $value): bool
    {
        return preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $value) === 1;
    }

    private function minutes(string $clock): int
    {
        [$hour, $minute] = array_map(intval(...), explode(':', substr($clock, 0, 5)));

        return ($hour * 60) + $minute;
    }
}
