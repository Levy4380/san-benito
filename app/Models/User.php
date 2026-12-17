<?php

namespace App\Models;

use App\Models\Concerns\SerializesInstitutionalDates;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, HasRoles, Notifiable, SerializesInstitutionalDates;

    /**
     * d110: same default as the column, so a user just created (not yet reloaded) already has notifications on.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'notifications_enabled' => true,
    ];

    /**
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'phone',
        'notifications_enabled',
        'password',
        'invitation_sent_at',
    ];

    /**
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'invitation_sent_at' => 'datetime',
            'notifications_enabled' => 'boolean',
        ];
    }

    /**
     * d88: an account created by staff has no password until the person opens the invitation link. It exists for
     * everything else (turnos, agenda, cirugías) but cannot log in.
     */
    public function isPendingInvitation(): bool
    {
        return $this->password === null;
    }

    /**
     * @return Attribute<bool, never>
     */
    protected function invitationPending(): Attribute
    {
        return Attribute::get(fn (): bool => $this->isPendingInvitation());
    }

    public function professional(): HasOne
    {
        return $this->hasOne(Professional::class);
    }

    public function patient(): HasOne
    {
        return $this->hasOne(Patient::class);
    }

    public function surgeries(): HasMany
    {
        return $this->hasMany(Surgery::class, 'requested_by_user_id');
    }
}
