<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreAppointmentRequest;
use App\Models\Professional;
use App\Services\AppointmentBookingService;
use App\Support\ProfessionalCatalogReturn;
use Illuminate\Http\RedirectResponse;

class AppointmentController extends Controller
{
    /**
     * `POST /appointments` (also the legacy `POST /professionals/{professional}/appointments` and
     * `POST /agenda/appointments`, which only differ in where the professional comes from).
     */
    public function store(StoreAppointmentRequest $request, AppointmentBookingService $booking): RedirectResponse
    {
        $professional = Professional::query()->findOrFail((int) $request->validated('professional_id'));
        $patientId = $request->validated('patient_id');

        $result = $booking->store(
            $request->user(),
            $professional,
            $request->validated('starts_at'),
            (int) $request->validated('specialty_id'),
            $patientId === null ? null : (int) $patientId,
            $request->validated('coverage') ?? AppointmentBookingService::COVERAGE_PARTICULAR,
        );

        // d75: the patient lands on «Listo» with the persisted reservation (no toast: the page says it).
        if ($result['mode'] === AppointmentBookingService::MODE_PATIENT) {
            return redirect()->route('patient.book.done', $result['appointment']);
        }

        $redirect = match ($result['mode']) {
            AppointmentBookingService::MODE_STAFF => redirect()->to(ProfessionalCatalogReturn::href($professional, 'agenda', substr((string) $request->validated('starts_at'), 0, 10))),
            default => back(),
        };

        return $redirect->with('toast', ['message' => $booking->toast($result), 'variant' => 'ok']);
    }
}
