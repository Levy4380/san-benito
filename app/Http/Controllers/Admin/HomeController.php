<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\AdminSurgeryService;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

/** Staff home (`#page-admin-home`, d53): greeting, shortcuts and the week's surgeries (no appointments, d84). */
class HomeController extends Controller
{
    public function index(AdminSurgeryService $surgeries): Response
    {
        return Inertia::render('Admin/Home', [
            // Cirugías programadas de la semana (lunes a domingo); la home elige el día.
            'surgeries' => $surgeries->scheduledBetween(
                now()->startOfWeek(Carbon::MONDAY)->toDateString(),
                now()->endOfWeek(Carbon::SUNDAY)->toDateString(),
            ),
        ]);
    }
}
