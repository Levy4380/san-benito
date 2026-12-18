<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/* d111: every hour; it only queues at the hours set in Configuración › Notificaciones (default 9). */
Schedule::command('reminders:send')->hourly()->withoutOverlapping()->onOneServer();

/* d111: safety net: every hour send whatever is still queued (the permanent worker normally sends each mail at once). */
Schedule::command('queue:work --stop-when-empty --tries=3 --max-time=300')->hourly()->withoutOverlapping()->runInBackground();
