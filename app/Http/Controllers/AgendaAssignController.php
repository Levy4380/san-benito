<?php

namespace App\Http\Controllers;

use App\Services\AgendaService;
use App\Services\ProfessionalService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AgendaAssignController extends Controller
{
    public function options(Request $request, ProfessionalService $professionals, AgendaService $agenda): JsonResponse
    {
        $validated = $request->validate([
            'date' => ['nullable', 'date_format:Y-m-d'],
            'month' => ['nullable', 'date_format:Y-m-d'],
        ]);

        return response()->json($agenda->assignOptions(
            $professionals->forUser($request->user()),
            $validated['date'] ?? null,
            $validated['month'] ?? null,
        ));
    }
}
