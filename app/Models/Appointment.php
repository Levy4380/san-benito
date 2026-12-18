<?php

namespace App\Models;

use App\Enums\AppointmentAttendance;
use App\Enums\AppointmentStatus;
use App\Models\Concerns\SerializesInstitutionalDates;
use Database\Factories\AppointmentFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

class Appointment extends Model
{
    /** @use HasFactory<AppointmentFactory> */
    use HasFactory, SerializesInstitutionalDates;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'professional_id',
        'patient_id',
        'specialty_id',
        'health_insurance_id',
        'starts_at',
        'ends_at',
        'attendance',
    ];

    /**
     * @var list<string>
     */
    protected $appends = ['status'];

    /**
     * Coverage travels with every appointment payload (d40): `health_insurance` = `{id, name}` or null (Particular).
     *
     * @var list<string>
     */
    protected $with = ['healthInsurance:id,name'];

    protected static function booted(): void
    {
        /* d111: a new date/time is a new reminder. */
        static::updating(function (self $model): void {
            if ($model->isDirty('starts_at') && ! $model->isDirty('reminder_sent_at')) {
                $model->reminder_sent_at = null;
            }
        });
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'reminder_sent_at' => 'datetime',
            'attendance' => AppointmentAttendance::class,
        ];
    }

    /**
     * Explicit mark wins; otherwise `scheduled` until `starts_at + PAST_GRACE_HOURS`, then `past`.
     *
     * @return Attribute<string, never>
     */
    protected function status(): Attribute
    {
        return Attribute::get(function (): string {
            if ($this->attendance instanceof AppointmentAttendance) {
                return $this->attendance->value;
            }

            $pastAt = $this->starts_at->copy()->addHours(AppointmentStatus::PAST_GRACE_HOURS);

            return now()->gte($pastAt)
                ? AppointmentStatus::Past->value
                : AppointmentStatus::Scheduled->value;
        });
    }

    public function professional(): BelongsTo
    {
        return $this->belongsTo(Professional::class);
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function specialty(): BelongsTo
    {
        return $this->belongsTo(Specialty::class);
    }

    /**
     * @return BelongsTo<HealthInsurance, $this>
     */
    public function healthInsurance(): BelongsTo
    {
        return $this->belongsTo(HealthInsurance::class);
    }

    /**
     * @param  Builder<Appointment>  $query
     * @return Builder<Appointment>
     */
    public function scopeForProfessional(Builder $query, Professional|int $professional): Builder
    {
        $professionalId = $professional instanceof Professional ? $professional->id : $professional;

        return $query->where('professional_id', $professionalId);
    }

    /**
     * @param  Builder<Appointment>  $query
     * @return Builder<Appointment>
     */
    public function scopeForPatient(Builder $query, Patient|int $patient): Builder
    {
        $patientId = $patient instanceof Patient ? $patient->id : $patient;

        return $query->where('patient_id', $patientId);
    }

    /**
     * @param  Builder<Appointment>  $query
     * @return Builder<Appointment>
     */
    public function scopeUpcoming(Builder $query): Builder
    {
        return $query->where('starts_at', '>', now())->orderBy('starts_at');
    }

    /**
     * @param  Builder<Appointment>  $query
     * @return Builder<Appointment>
     */
    public function scopePast(Builder $query): Builder
    {
        return $query->where('starts_at', '<=', now())->orderByDesc('starts_at');
    }

    /**
     * @param  Builder<Appointment>  $query
     * @return Builder<Appointment>
     */
    public function scopeOverlapping(Builder $query, Carbon|string $start, Carbon|string $end): Builder
    {
        return $query
            ->where('starts_at', '<', $end)
            ->where('ends_at', '>', $start);
    }
}
