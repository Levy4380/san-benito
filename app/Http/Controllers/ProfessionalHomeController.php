<?php

namespace App\Http\Controllers;

use App\Enums\SurgeryStatus;
use App\Models\Surgery;
use App\Services\AdminSurgeryService;
use App\Services\AppointmentService;
use App\Services\ProfessionalService;
use App\Services\WeeklyScheduleService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class ProfessionalHomeController extends Controller
{
    public function index(Request $request, ProfessionalService $professionals, AppointmentService $appointments, WeeklyScheduleService $schedule, AdminSurgeryService $surgeries): Response
    {
        abort_unless($request->user()?->hasRole('professional'), 403);

        $professional = $professionals->forUser($request->user());

        return Inertia::render('Professional/Home', [
            // Agenda semanal del inicio: todos los turnos y las cirugías programadas de la semana (lunes a domingo).
            'appointments' => $appointments->thisWeekForProfessional($professional),
            'surgeries' => $surgeries->scheduledBetween(
                now()->startOfWeek(Carbon::MONDAY)->toDateString(),
                now()->endOfWeek(Carbon::SUNDAY)->toDateString(),
                $professional->id,
            ),
            // Banner «N turnos a reprogramar» (mismo conteo que la agenda).
            'appointmentsToReschedule' => $schedule->pendingAppointments($professional)->count(),
            // Banner «N cirugías para programar»: approved (`to_schedule`) and not scheduled yet.
            'surgeriesToSchedule' => Surgery::query()
                ->where('professional_id', $professional->id)
                ->where('status', SurgeryStatus::ToSchedule)
                ->count(),
        ]);
    }
}
