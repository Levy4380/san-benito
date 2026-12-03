<?php

namespace App\Http\Controllers;

use App\Models\Professional;
use App\Services\SlotOptionsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SlotOptionsController extends Controller
{
    /** `GET /professionals/{professional}/slot-options?date=&month=` (JSON) for every booking flow. */
    public function show(Request $request, Professional $professional, SlotOptionsService $options): JsonResponse
    {
        $validated = $request->validate([
            'date' => ['nullable', 'date_format:Y-m-d'],
            'month' => ['nullable', 'date_format:Y-m-d'],
        ]);

        return response()->json($options->forViewer($request->user(), $professional, $validated['date'] ?? null, $validated['month'] ?? null));
    }
}
