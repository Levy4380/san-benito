<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Weekly schedule of a professional (d63): on each ISO weekday of `weekdays`, the professional attends in
 * every range of `ranges`. Repeats every week; exceptions override it.
 *
 * @property int $id
 * @property int $professional_id
 * @property list<int> $weekdays
 * @property list<array{start: string, end: string}> $ranges
 */
class AvailabilityRule extends Model
{
    protected $fillable = [
        'professional_id',
        'weekdays',
        'ranges',
    ];

    protected function casts(): array
    {
        return [
            'weekdays' => 'array',
            'ranges' => 'array',
        ];
    }

    /**
     * @return BelongsTo<Professional, $this>
     */
    public function professional(): BelongsTo
    {
        return $this->belongsTo(Professional::class);
    }
}
