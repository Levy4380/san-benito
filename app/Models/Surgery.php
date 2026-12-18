<?php

namespace App\Models;

use App\Enums\AppointmentAttendance;
use App\Enums\AppointmentStatus;
use App\Enums\SurgeryStatus;
use App\Models\Concerns\SerializesInstitutionalDates;
use Database\Factories\SurgeryFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

class Surgery extends Model
{
    /** @use HasFactory<SurgeryFactory> */
    use HasFactory, SerializesInstitutionalDates;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'patient_id',
        'professional_id',
        'health_insurance_id',
        'requested_by_user_id',
        'status',
        'process',
        'codes',
        'note',
        'starts_at',
        'ends_at',
        'attendance',
    ];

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
            'status' => SurgeryStatus::class,
            'codes' => 'array',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'reminder_sent_at' => 'datetime',
            'attendance' => AppointmentAttendance::class,
        ];
    }

    /**
     * d108: `codes` and `note` are internal: the patient never receives them, wherever the model is serialized.
     *
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        $array = parent::toArray();
        $viewer = auth()->user();

        if ($viewer !== null && ! $viewer->hasAnyRole(['super_admin', 'admin', 'professional'])) {
            unset($array['codes'], $array['note']);
        }

        return $array;
    }

    /** Programar (`to_schedule`) or reprogramar (`scheduled` that has not started, d51). */
    public function isSchedulable(): bool
    {
        return $this->status === SurgeryStatus::ToSchedule
            || ($this->status === SurgeryStatus::Scheduled && $this->starts_at !== null && $this->starts_at->gt(now()));
    }

    /** A scheduled surgery that already started can be marked attended / absent (D7 mirror, d52). */
    public function acceptsAttendance(): bool
    {
        return $this->status === SurgeryStatus::Scheduled
            && $this->starts_at !== null
            && $this->starts_at->lte(now());
    }

    /**
     * Displayed label (d52): the attendance mark wins; an unmarked scheduled surgery shows «Pasada»
     * from `starts_at + PAST_GRACE_HOURS` (same grace as appointments, D7); otherwise the workflow status.
     */
    public function statusLabel(): string
    {
        return match (true) {
            $this->attendance === AppointmentAttendance::Attended => 'Atendida',
            $this->attendance === AppointmentAttendance::Absent => 'Ausente',
            $this->isPast() => 'Pasada',
            default => $this->status->label(),
        };
    }

    private function isPast(): bool
    {
        return $this->status === SurgeryStatus::Scheduled
            && $this->starts_at !== null
            && now()->gte($this->starts_at->copy()->addHours(AppointmentStatus::PAST_GRACE_HOURS));
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function professional(): BelongsTo
    {
        return $this->belongsTo(Professional::class);
    }

    public function healthInsurance(): BelongsTo
    {
        return $this->belongsTo(HealthInsurance::class);
    }

    public function requestedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by_user_id');
    }

    /**
     * @param  Builder<Surgery>  $query
     * @return Builder<Surgery>
     */
    public function scopeInSection(Builder $query, string $section): Builder
    {
        return match ($section) {
            'requested' => $query->where('status', SurgeryStatus::Requested)->orderByDesc('id'),
            'approved' => $query
                ->where(function (Builder $approved): void {
                    $approved->where('status', SurgeryStatus::ToSchedule)
                        ->orWhere(function (Builder $scheduled): void {
                            $scheduled->where('status', SurgeryStatus::Scheduled)
                                ->where('ends_at', '>', now());
                        });
                })
                ->orderByRaw("case when status = 'to_schedule' then 0 else 1 end")
                ->orderByRaw("case when status = 'scheduled' then starts_at end")
                ->orderBy('id'),
            // Buscador: every status, past and future. Newest first (unscheduled rows by creation).
            'search' => $query->orderByRaw('coalesce(starts_at, created_at) desc')->orderByDesc('id'),
            default => $query->where('status', SurgeryStatus::Pending)->orderByDesc('id'),
        };
    }

    /**
     * @param  Builder<Surgery>  $query
     * @return Builder<Surgery>
     */
    public function scopeScheduledOnDate(Builder $query, string $date): Builder
    {
        return $query
            ->where('status', SurgeryStatus::Scheduled)
            ->whereDate('starts_at', $date)
            ->orderBy('starts_at');
    }

    /**
     * Scheduled surgeries of one professional that overlap [start, end) (touching an edge is not an overlap, d61).
     *
     * @param  Builder<Surgery>  $query
     * @return Builder<Surgery>
     */
    public function scopeScheduledForProfessionalOverlapping(Builder $query, int $professionalId, Carbon|string $start, Carbon|string $end): Builder
    {
        return $query
            ->where('status', SurgeryStatus::Scheduled)
            ->where('professional_id', $professionalId)
            ->where('starts_at', '<', $end)
            ->where('ends_at', '>', $start);
    }

    /**
     * Scheduled rows whose interval touches the civil day, including those that start the day before.
     *
     * @param  Builder<Surgery>  $query
     * @return Builder<Surgery>
     */
    public function scopeScheduledTouchingDay(Builder $query, Carbon $dayStart, Carbon $dayEnd): Builder
    {
        return $query
            ->where('status', SurgeryStatus::Scheduled)
            ->where('starts_at', '<', $dayEnd)
            ->where('ends_at', '>', $dayStart)
            ->orderBy('id');
    }
}
