<?php

namespace App\Models;

use App\Models\Concerns\SerializesInstitutionalDates;
use Database\Factories\PatientFactory;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Patient extends Model
{
    /** @use HasFactory<PatientFactory> */
    use HasFactory, SerializesInstitutionalDates;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'user_id',
        'name',
        'email',
        'phone',
        'dni',
        'birth_date',
        'address',
        'health_insurance_id',
        'affiliate_number',
    ];

    /**
     * @var list<string>
     */
    protected $appends = [
        'health_insurance',
    ];

    /**
     * @var list<string>
     */
    protected $hidden = [
        'insurance',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            /* d86: a birth date is a calendar day; it never serializes with hours. */
            'birth_date' => 'date:Y-m-d',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function appointments(): HasMany
    {
        return $this->hasMany(Appointment::class);
    }

    public function surgeries(): HasMany
    {
        return $this->hasMany(Surgery::class);
    }

    public function professionals(): BelongsToMany
    {
        return $this->belongsToMany(Professional::class, 'professional_patient')->withTimestamps();
    }

    /**
     * The patient's single obra social (d86); null = Particular. Named `insurance` because the JSON keeps
     * `health_insurance` as the obra's name (d40).
     *
     * @return BelongsTo<HealthInsurance, $this>
     */
    public function insurance(): BelongsTo
    {
        return $this->belongsTo(HealthInsurance::class, 'health_insurance_id');
    }

    /**
     * @return Attribute<?string, never>
     */
    protected function healthInsurance(): Attribute
    {
        return Attribute::get(fn (): ?string => $this->health_insurance_id === null ? null : $this->insurance?->name);
    }
}
