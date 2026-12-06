<?php

namespace App\Http\Controllers;

use App\Models\Appointment;
use App\Services\PatientService;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

/**
 * d75: the end of the patient's booking. «Listo» shows the reservation the server persisted
 * (overflow d39 can move it later the same day) and «Agregar al calendario» downloads it as .ics.
 */
class PatientBookingDoneController extends Controller
{
    public function show(Request $request, Appointment $appointment, PatientService $patients): Response
    {
        $this->ownAppointment($request, $appointment, $patients);

        return Inertia::render('Patient/BookDone', [
            'appointment' => $appointment->load(['professional.specialties', 'specialty']),
        ]);
    }

    public function calendar(Request $request, Appointment $appointment, PatientService $patients): HttpResponse
    {
        $this->ownAppointment($request, $appointment, $patients);
        $appointment->loadMissing(['professional', 'specialty']);

        $escape = fn (string $text): string => str_replace(['\\', ';', ',', "\n"], ['\\\\', '\;', '\\,', '\\n'], $text);
        $summary = $escape('Turno '.$appointment->specialty->name.' · '.$appointment->professional->display_name);
        $location = $escape((string) config('app.name'));

        $ics = implode("\r\n", [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//San Benito//Turnos//ES',
            'CALSCALE:GREGORIAN',
            'BEGIN:VEVENT',
            'UID:appointment-'.$appointment->id.'@'.($request->getHost() ?: 'san-benito'),
            'DTSTAMP:'.now()->utc()->format('Ymd\THis\Z'),
            // Wall time of the clinic (d17): floating local time, no TZ conversion.
            'DTSTART:'.$appointment->starts_at->format('Ymd\THis'),
            'DTEND:'.$appointment->ends_at->format('Ymd\THis'),
            'SUMMARY:'.$summary,
            'LOCATION:'.$location,
            'END:VEVENT',
            'END:VCALENDAR',
            '',
        ]);

        return response($ics, 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => 'attachment; filename="turno-'.$appointment->starts_at->format('Y-m-d').'.ics"',
        ]);
    }

    private function ownAppointment(Request $request, Appointment $appointment, PatientService $patients): void
    {
        abort_unless((int) $appointment->patient_id === (int) $patients->forUser($request->user())->id, 404);
    }
}
