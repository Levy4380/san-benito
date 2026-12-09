<?php

namespace App\Models;

use Database\Factories\HealthInsuranceFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class HealthInsurance extends Model
{
    /** @use HasFactory<HealthInsuranceFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'name',
    ];

    public function professionals(): BelongsToMany
    {
        return $this->belongsToMany(Professional::class, 'professional_health_insurance')->withTimestamps();
    }

    public function patients(): HasMany
    {
        return $this->hasMany(Patient::class);
    }

    public function surgeries(): HasMany
    {
        return $this->hasMany(Surgery::class);
    }
}
