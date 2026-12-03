<?php

namespace App\Http\Controllers;

use App\Services\AgendaService;
use App\Services\ProfessionalService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AgendaController extends Controller
{
    public function index(Request $request, ProfessionalService $professionals, AgendaService $agenda): Response
    {
        $professional = $professionals->forUser($request->user());
        $date = $request->filled('date') ? $request->string('date')->toString() : null;
        $month = $request->filled('month') ? $request->string('month')->toString() : null;

        return Inertia::render('Professional/Agenda', $agenda->pageData($professional, $date, $request->input('panel'), $month, $request->filled('start') ? $request->string('start')->toString() : null));
    }
}
