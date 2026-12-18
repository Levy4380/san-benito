<?php

namespace App\Console\Commands;

use App\Services\ReminderService;
use Illuminate\Console\Command;

class SendRemindersCommand extends Command
{
    protected $signature = 'reminders:send {--force : Ignora las horas configuradas y encola ahora}';

    protected $description = 'Encola los mails de recordatorio de turnos y cirugías de las próximas 24 horas, solo a las horas configuradas (d111)';

    public function handle(ReminderService $reminders): int
    {
        $queued = $reminders->queueDue((bool) $this->option('force'));

        $this->info("Recordatorios encolados: {$queued['appointments']} turnos, {$queued['surgeries']} cirugías.");

        return self::SUCCESS;
    }
}
