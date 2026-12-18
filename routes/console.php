<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/* d111: every 6 hours, queue the reminder mails for appointments and surgeries of the next 24 hours. */
Schedule::command('reminders:send')->everySixHours()->withoutOverlapping()->onOneServer();
