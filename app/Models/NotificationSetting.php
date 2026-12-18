<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NotificationSetting extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'type',
        'enabled',
        'send_hours',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'enabled' => 'boolean',
            'send_hours' => 'array',
        ];
    }
}
