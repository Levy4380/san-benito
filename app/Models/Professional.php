<?php

namespace App\Models;

use App\Enums\ProfessionalDegree;
use App\Enums\ProfessionalGender;
use App\Models\Concerns\SerializesInstitutionalDates;
use Database\Factories\ProfessionalFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Professional extends Model
{
    /** @use HasFactory<ProfessionalFactory> */
    use HasFactory, SerializesInstitutionalDates;

    /**
     * @var list<string>
     */
    /** d107: selectable booking horizons (days ahead offered to patients). */
    public const BOOKING_HORIZON_OPTIONS = [30, 60, 90, 120, 180, 365];

    public const DEFAULT_BOOKING_HORIZON_DAYS = 60;

    protected $fillable = [
        'user_id',
        'name',
        'email',
        'phone',
        'dni',
        'gender',
        'degree',
        'license_number',
        'slot_duration_minutes',
        'patient_visible_slots',
        'booking_horizon_days',
    ];

    /**
     * The DNI is only for staff (catalog); controllers that need it call `makeVisible('dni')`.
     *
     * @var list<string>
     */
    protected $hidden = [
        'dni',
    ];

    /**
     * `display_name` = title + name (d55), e.g. "Dra. Videla Lynch Ángeles". `has_account` tells the UI
     * whether the professional can log in.
     *
     * @var list<string>
     */
    protected $appends = [
        'title',
        'display_name',
        'has_account',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'slot_duration_minutes' => 'integer',
            'patient_visible_slots' => 'integer',
            'booking_horizon_days' => 'integer',
            'gender' => ProfessionalGender::class,
            'degree' => ProfessionalDegree::class,
        ];
    }

    /**
     * @return Attribute<string, never>
     */
    protected function title(): Attribute
    {
        return Attribute::get(fn (): string => ($this->degree ?? ProfessionalDegree::Doctor)
            ->title($this->gender ?? ProfessionalGender::Male));
    }

    /**
     * @return Attribute<string, never>
     */
    protected function displayName(): Attribute
    {
        return Attribute::get(fn (): string => trim($this->title.' '.$this->name));
    }

    /**
     * @return Attribute<bool, never>
     */
    protected function hasAccount(): Attribute
    {
        return Attribute::get(fn (): bool => $this->user_id !== null);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function specialties(): BelongsToMany
    {
        return $this->belongsToMany(Specialty::class, 'professional_specialty')
            ->withTimestamps()
            ->orderBy('specialties.name');
    }

    public function healthInsurances(): BelongsToMany
    {
        return $this->belongsToMany(HealthInsurance::class, 'professional_health_insurance')
            ->withTimestamps()
            ->orderBy('health_insurances.name');
    }

    public function availabilityWindows(): HasMany
    {
        return $this->hasMany(AvailabilityWindow::class);
    }

    public function appointments(): HasMany
    {
        return $this->hasMany(Appointment::class);
    }

    public function surgeries(): HasMany
    {
        return $this->hasMany(Surgery::class);
    }

    public function patients(): BelongsToMany
    {
        return $this->belongsToMany(Patient::class, 'professional_patient')->withTimestamps();
    }

    /**
     * @param  Builder<Professional>  $query
     */
    public function scopeForSpecialty(Builder $query, int $specialtyId): void
    {
        $query->whereHas('specialties', function (Builder $specialties) use ($specialtyId): void {
            $specialties->whereKey($specialtyId);
        });
    }

    /**
     * @param  Builder<Professional>  $query
     */
    public function scopeNameLike(Builder $query, string $name): void
    {
        /* d79: «nombre o matrícula» — the same text matches the license number too. */
        $query->where(function (Builder $inner) use ($name): void {
            $inner->where('professionals.name', 'like', '%'.$name.'%')
                ->orWhere('professionals.license_number', 'like', '%'.$name.'%');
        });
    }

    /**
     * @param  Builder<Professional>  $query
     */
    public function scopeWithSpecialties(Builder $query): void
    {
        $query->whereHas('specialties');
    }
}
