<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Professional;
use App\Services\AgendaService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Staff agenda of one professional as a full page (d62): the same `Professional/Agenda` view as «Mi agenda»,
 * with the staff URLs. Replaces the «Ver agenda» modal of the catalog.
 */
class ProfessionalAgendaController extends Controller
{
    public function show(Request $request, Professional $professional, AgendaService $agenda): Response
    {
        $date = $request->filled('date') ? $request->string('date')->toString() : null;
        $month = $request->filled('month') ? $request->string('month')->toString() : null;
        $start = $request->filled('start') ? $request->string('start')->toString() : null;
        $professional->loadMissing('user');

        return Inertia::render('Professional/Agenda', [
            ...$agenda->pageData($professional, $date, null, $month, $start),
            'staff' => [
                'professionalId' => $professional->id,
                'name' => $professional->display_name,
                'acceptedHealthInsuranceIds' => $professional->healthInsurances()->pluck('health_insurances.id'),
            ],
        ]);
    }
}
