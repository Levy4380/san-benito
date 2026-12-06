<?php

namespace App\Http\Controllers;

use App\Services\AdminSurgeryService;
use App\Services\AppointmentService;
use App\Services\PatientService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class MyAppointmentsController extends Controller
{
    public function index(Request $request, PatientService $patients, AppointmentService $appointments, AdminSurgeryService $surgeries): Response
    {
        $patient = $patients->forUser($request->user());

        return Inertia::render('Appointments/Index', [
            'appointments' => $appointments->upcomingForPatient($patient),
            // d85: sus cirugías programadas, en la misma agenda y con su propio tono.
            'surgeries' => $surgeries->upcomingScheduledForPatient($patient),
            'today' => now()->toDateString(),
            'now' => now()->format('Y-m-d H:i:s'),
        ]);
    }
}
