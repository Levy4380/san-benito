<?php

namespace App\Console\Commands;

use App\Services\ReminderService;
use Illuminate\Console\Command;

class SendRemindersCommand extends Command
{
    protected $signature = 'reminders:send';

    protected $description = 'Encola los mails de recordatorio de turnos y cirugías de las próximas 24 horas (d111)';

    public function handle(ReminderService $reminders): int
    {
        $queued = $reminders->queueDue();

        $this->info("Recordatorios encolados: {$queued['appointments']} turnos, {$queued['surgeries']} cirugías.");

        return self::SUCCESS;
    }
}
