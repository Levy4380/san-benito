<?php

namespace App\Http\Controllers;

use App\Services\AdminSurgeryService;
use App\Services\AppointmentService;
use App\Services\PatientService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PatientHomeController extends Controller
{
    public function index(Request $request, PatientService $patients, AppointmentService $appointments, AdminSurgeryService $surgeries): Response
    {
        abort_unless($request->user()?->hasRole('patient'), 403);

        $patient = $patients->forUser($request->user());

        return Inertia::render('Patient/Home', [
            'upcoming' => $appointments->nextForPatient($patient),
            // d101: sus cirugías programadas; la home junta ambas y muestra las 5 más próximas.
            'surgeries' => $surgeries->nextScheduledForPatient($patient),
        ]);
    }
}
