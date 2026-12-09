<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class ClinicScheduleException extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'date',
        'closed',
        'ranges',
        'opens_at',
        'closes_at',
        'label',
    ];

    /**
     * Exceptions for today or later (institutional time zone, d17).
     *
     * @param  Builder<ClinicScheduleException>  $query
     * @return Builder<ClinicScheduleException>
     */
    public function scopeUpcoming(Builder $query): Builder
    {
        return $query->whereDate('date', '>=', now()->toDateString());
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'date' => 'date:Y-m-d',
            'closed' => 'boolean',
            'ranges' => 'array',
        ];
    }
}
