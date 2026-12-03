<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\AdminSurgeryService;
use App\Services\AppointmentService;
use Inertia\Inertia;
use Inertia\Response;

/** Staff home (`#page-admin-home`, d53): greeting, shortcuts and what is left of today. */
class HomeController extends Controller
{
    public function index(AppointmentService $appointments, AdminSurgeryService $surgeries): Response
    {
        return Inertia::render('Admin/Home', [
            'appointments' => $appointments->upcomingTodayForStaff(),
            'surgeries' => $surgeries->scheduledToday(),
        ]);
    }
}
