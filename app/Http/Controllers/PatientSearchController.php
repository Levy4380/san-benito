<?php

namespace App\Http\Controllers;

use App\Services\PatientService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PatientSearchController extends Controller
{
    /** `GET /patients/search?q=` (JSON) for the booking patient picker. */
    public function index(Request $request, PatientService $patients): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        return response()->json($this->pageJson(
            'patients',
            $patients->search($request->user(), $validated['q'] ?? '', (int) ($validated['page'] ?? 1)),
        ));
    }
}
