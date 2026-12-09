<?php

namespace App\Services;

use App\Models\ClinicSchedule;
use App\Models\ClinicScheduleException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class ClinicScheduleService
{
    /**
     * @var array<int, string>
     */
    private const DAY_NAMES = [
        1 => 'lunes',
        2 => 'martes',
        3 => 'miércoles',
        4 => 'jueves',
        5 => 'viernes',
        6 => 'sábado',
        7 => 'domingo',
    ];

    /**
     * @var Collection<string, ClinicScheduleException>|null
     */
    private ?Collection $exceptionsByDate = null;

    public function current(): ClinicSchedule
    {
        $schedule = ClinicSchedule::query()->first();

        if ($schedule instanceof ClinicSchedule) {
            return $schedule;
        }

        return ClinicSchedule::query()->create([
            'open_days' => [1, 2, 3, 4, 5, 6, 7],
            'opens_at' => '07:00:00',
            'closes_at' => '21:00:00',
        ]);
    }

    /**
     * @param  list<int>  $openDays  ISO-8601, 1 = lunes … 7 = domingo
     * @param  list<array{start?: string, end?: string}>  $ranges  franjas of every open day (d94)
     */
    public function update(array $openDays, array $ranges): ClinicSchedule
    {
        $days = collect($openDays)
            ->map(fn (int|string $day) => (int) $day)
            ->unique()
            ->sort()
            ->values()
            ->all();

        $clean = $this->normalizeRanges($ranges);

        $schedule = $this->current();
        $schedule->update([
            'open_days' => $days,
            'ranges' => $clean,
            'opens_at' => $clean[0]['start'].':00',
            'closes_at' => $clean[count($clean) - 1]['end'].':00',
        ]);

        return $schedule->refresh();
    }

    /**
     * «Cerrado» is always the whole day; «otro horario» carries one or more franjas (d94).
     *
     * @param  list<array{start?: string, end?: string}>|null  $ranges
     */
    public function storeException(string $date, bool $closed, ?array $ranges, ?string $label): ClinicScheduleException
    {
        $clean = $closed ? null : $this->normalizeRanges($ranges ?? []);

        $exception = ClinicScheduleException::query()->create([
            'date' => $date,
            'closed' => $closed,
            'ranges' => $clean,
            'opens_at' => $clean === null ? null : $clean[0]['start'].':00',
            'closes_at' => $clean === null ? null : $clean[count($clean) - 1]['end'].':00',
            'label' => $this->label($label),
        ]);

        $this->exceptionsByDate = null;

        return $exception;
    }

    /**
     * Sorted, non overlapping franjas «HH:MM». Throws a validation error on `ranges` otherwise.
     *
     * @param  list<array{start?: string, end?: string}>  $ranges
     * @return list<array{start: string, end: string}>
     */
    public function normalizeRanges(array $ranges): array
    {
        $clean = [];

        foreach ($ranges as $range) {
            $start = (string) ($range['start'] ?? '');
            $end = (string) ($range['end'] ?? '');

            if (preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $start) !== 1 || preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $end) !== 1 || $end <= $start) {
                throw ValidationException::withMessages(['ranges' => 'En cada franja, el cierre tiene que ser posterior a la apertura.']);
            }

            $clean[] = ['start' => $start, 'end' => $end];
        }

        if ($clean === []) {
            throw ValidationException::withMessages(['ranges' => 'Agregá al menos una franja.']);
        }

        usort($clean, fn (array $a, array $b) => strcmp($a['start'], $b['start']));

        foreach ($clean as $index => $range) {
            if ($index > 0 && $range['start'] < $clean[$index - 1]['end']) {
                throw ValidationException::withMessages(['ranges' => 'Las franjas '.$clean[$index - 1]['start'].'–'.$clean[$index - 1]['end'].' y '.$range['start'].'–'.$range['end'].' se pisan.']);
            }
        }

        return $clean;
    }

    public function deleteException(ClinicScheduleException $exception): void
    {
        $exception->delete();
        $this->exceptionsByDate = null;
    }

    /**
     * Effective franjas for a civil day. An exception replaces the weekly schedule. Empty means closed.
     *
     * @return list<array{start: string, end: string}>
     */
    public function rangesOn(Carbon|string $date): array
    {
        $key = $date instanceof Carbon ? $date->toDateString() : substr($date, 0, 10);
        $exception = $this->exceptionsByDate()->get($key);

        if ($exception instanceof ClinicScheduleException) {
            return $exception->closed ? [] : $this->exceptionRanges($exception);
        }

        $schedule = $this->current();

        if (! in_array(Carbon::parse($key)->dayOfWeekIso, $this->openDays($schedule), true)) {
            return [];
        }

        return $this->scheduleRanges($schedule);
    }

    /**
     * d98: franjas of a weekly ISO weekday, ignoring date exceptions. Empty when the sanatorium does not open that day.
     *
     * @return list<array{start: string, end: string}>
     */
    public function weeklyRanges(int $weekday): array
    {
        $schedule = $this->current();

        return in_array($weekday, $this->openDays($schedule), true) ? $this->scheduleRanges($schedule) : [];
    }

    /**
     * Envelope of the day's franjas (first opening, last closing). Null means the sanatorium is closed that day.
     *
     * @return array{opensAt: string, closesAt: string}|null
     */
    public function hoursOn(Carbon|string $date): ?array
    {
        $ranges = $this->rangesOn($date);

        if ($ranges === []) {
            return null;
        }

        return ['opensAt' => $ranges[0]['start'], 'closesAt' => $ranges[count($ranges) - 1]['end']];
    }

    public function contains(Carbon $start, Carbon $end): bool
    {
        if (! $start->isSameDay($end)) {
            return false;
        }

        $startMinutes = ($start->hour * 60) + $start->minute;
        $endMinutes = ($end->hour * 60) + $end->minute;

        foreach ($this->rangesOn($start) as $range) {
            if ($startMinutes >= $this->minutes($range['start']) && $endMinutes <= $this->minutes($range['end'])) {
                return true;
            }
        }

        return false;
    }

    /**
     * @return array{openDays: list<int>, opensAt: string, closesAt: string, ranges: list<array{start: string, end: string}>, exceptions: list<array{id: int, date: string, closed: bool, opensAt: string|null, closesAt: string|null, ranges: list<array{start: string, end: string}>, label: string|null}>}
     */
    public function share(): array
    {
        $schedule = $this->current();

        return [
            'openDays' => $this->openDays($schedule),
            'opensAt' => $this->clock($schedule->opens_at),
            'closesAt' => $this->clock($schedule->closes_at),
            'ranges' => $this->scheduleRanges($schedule),
            'exceptions' => $this->exceptionsByDate()
                ->sortBy(fn (ClinicScheduleException $exception): string => $this->dateKey($exception))
                ->values()
                ->map(fn (ClinicScheduleException $exception): array => [
                    'id' => $exception->id,
                    'date' => $this->dateKey($exception),
                    'closed' => $exception->closed,
                    'opensAt' => $exception->closed ? null : $this->clock($exception->opens_at),
                    'closesAt' => $exception->closed ? null : $this->clock($exception->closes_at),
                    'ranges' => $exception->closed ? [] : $this->exceptionRanges($exception),
                    'label' => $exception->label,
                ])
                ->all(),
        ];
    }

    public function assertWindow(Carbon $start, Carbon $end): void
    {
        $hours = $this->hoursOn($start);

        if ($hours === null) {
            $exception = $this->exceptionsByDate()->get($start->toDateString());

            if ($exception instanceof ClinicScheduleException && $exception->closed) {
                throw ValidationException::withMessages([
                    'dates' => 'El sanatorio está cerrado el '.$start->format('d/m/Y').'.',
                ]);
            }

            $name = self::DAY_NAMES[$start->dayOfWeekIso] ?? 'ese día';

            throw ValidationException::withMessages([
                'dates' => 'El sanatorio no abre los '.$name.'. No se puede programar el '.$start->format('d/m/Y').'.',
            ]);
        }

        if ($this->contains($start, $end)) {
            return;
        }

        $attends = collect($this->rangesOn($start))
            ->map(fn (array $range): string => $range['start'].' a '.$range['end'])
            ->implode(' y de ');

        throw ValidationException::withMessages([
            'ranges' => sprintf(
                'El sanatorio atiende de %s. La franja %s–%s del %s queda fuera de ese horario.',
                $attends,
                $start->format('H:i'),
                $end->format('H:i'),
                $start->format('d/m/Y'),
            ),
        ]);
    }

    /**
     * @return Collection<string, ClinicScheduleException>
     */
    private function exceptionsByDate(): Collection
    {
        if ($this->exceptionsByDate instanceof Collection) {
            return $this->exceptionsByDate;
        }

        $this->exceptionsByDate = ClinicScheduleException::query()
            ->orderBy('date')
            ->get()
            ->keyBy(fn (ClinicScheduleException $exception): string => $this->dateKey($exception));

        return $this->exceptionsByDate;
    }

    /**
     * @return list<int>
     */
    private function openDays(ClinicSchedule $schedule): array
    {
        return collect($schedule->open_days)
            ->map(fn (mixed $day) => (int) $day)
            ->values()
            ->all();
    }

    /**
     * @return list<array{start: string, end: string}>
     */
    private function scheduleRanges(ClinicSchedule $schedule): array
    {
        return $this->rangesFrom($schedule->ranges, $schedule->opens_at, $schedule->closes_at);
    }

    /**
     * @return list<array{start: string, end: string}>
     */
    private function exceptionRanges(ClinicScheduleException $exception): array
    {
        return $this->rangesFrom($exception->ranges, $exception->opens_at, $exception->closes_at);
    }

    /**
     * Rows saved before d94 have no `ranges`: their single opens_at–closes_at is the franja.
     *
     * @return list<array{start: string, end: string}>
     */
    private function rangesFrom(mixed $ranges, mixed $opensAt, mixed $closesAt): array
    {
        if (is_array($ranges) && $ranges !== []) {
            return collect($ranges)
                ->map(fn (array $range): array => ['start' => $this->clock($range['start']), 'end' => $this->clock($range['end'])])
                ->sortBy('start')
                ->values()
                ->all();
        }

        if ($opensAt === null || $closesAt === null) {
            return [];
        }

        return [['start' => $this->clock($opensAt), 'end' => $this->clock($closesAt)]];
    }

    private function dateKey(ClinicScheduleException $exception): string
    {
        $date = $exception->date;

        return $date instanceof Carbon ? $date->toDateString() : substr((string) $date, 0, 10);
    }

    private function label(?string $label): ?string
    {
        $trimmed = trim((string) $label);

        return $trimmed === '' ? null : $trimmed;
    }

    private function clock(mixed $value): string
    {
        return substr((string) $value, 0, 5);
    }

    private function minutes(string $clock): int
    {
        [$hour, $minute] = array_map(intval(...), explode(':', $clock));

        return ($hour * 60) + $minute;
    }
}
