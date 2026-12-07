<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Exception to the weekly schedule (d63) for the days `starts_on`…`ends_on`: `off` = no atiende (all day or
 * `opens_at`–`closes_at`), `custom` = atiende solo `opens_at`–`closes_at` (replaces the rules those days).
 *
 * @property int $id
 * @property int $professional_id
 * @property Carbon $starts_on
 * @property Carbon $ends_on
 * @property string $mode
 * @property bool $all_day
 * @property string|null $opens_at
 * @property string|null $closes_at
 * @property list<array{start: string, end: string}>|null $ranges
 * @property string|null $reason
 */
class AvailabilityException extends Model
{
    public const MODE_OFF = 'off';

    public const MODE_CUSTOM = 'custom';

    public const REASONS = ['Enfermedad', 'Vacaciones', 'Congreso', 'Trámite personal', 'Otro'];

    protected $fillable = [
        'professional_id',
        'starts_on',
        'ends_on',
        'mode',
        'all_day',
        'opens_at',
        'closes_at',
        'ranges',
        'reason',
    ];

    protected function casts(): array
    {
        return [
            'starts_on' => 'date:Y-m-d',
            'ends_on' => 'date:Y-m-d',
            'all_day' => 'boolean',
            'ranges' => 'array',
        ];
    }

    /**
     * Franjas of an «otro horario» exception (rows saved before d94 only have opens_at–closes_at).
     *
     * @return list<array{start: string, end: string}>
     */
    public function customRanges(): array
    {
        if (is_array($this->ranges) && $this->ranges !== []) {
            return array_values($this->ranges);
        }

        if ($this->opens_at === null || $this->closes_at === null) {
            return [];
        }

        return [['start' => substr((string) $this->opens_at, 0, 5), 'end' => substr((string) $this->closes_at, 0, 5)]];
    }

    /**
     * @return BelongsTo<Professional, $this>
     */
    public function professional(): BelongsTo
    {
        return $this->belongsTo(Professional::class);
    }

    /**
     * @param  Builder<AvailabilityException>  $query
     * @return Builder<AvailabilityException>
     */
    public function scopeTouching(Builder $query, Carbon|string $from, Carbon|string $to): Builder
    {
        $first = $from instanceof Carbon ? $from->toDateString() : substr($from, 0, 10);
        $last = $to instanceof Carbon ? $to->toDateString() : substr($to, 0, 10);

        return $query->whereDate('starts_on', '<=', $last)->whereDate('ends_on', '>=', $first);
    }
}
