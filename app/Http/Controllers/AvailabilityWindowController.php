<?php

namespace App\Http\Controllers;

use App\Enums\Permission;
use App\Http\Requests\ReplaceDayWindowsRequest;
use App\Http\Requests\StoreAvailabilityWindowRequest;
use App\Models\AvailabilityWindow;
use App\Services\AvailabilityWindowService;
use App\Services\ProfessionalService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class AvailabilityWindowController extends Controller
{
    public function store(
        StoreAvailabilityWindowRequest $request,
        ProfessionalService $professionals,
        AvailabilityWindowService $windows,
    ): RedirectResponse {
        $professional = $professionals->forUser($request->user());
        $windows->assertOwnedBy($request->user(), $professional, Permission::AvailabilityCreate);
        $startsAt = $request->validated('starts_at');
        $windows->createShortWindow($professional, $startsAt);

        return redirect()
            ->route('professional.agenda', ['date' => Carbon::parse($startsAt)->toDateString()])
            ->with('toast', [
                'message' => 'Cargaste el sobreturno.',
                'variant' => 'ok',
            ]);
    }

    public function replaceDay(
        ReplaceDayWindowsRequest $request,
        ProfessionalService $professionals,
        AvailabilityWindowService $windows,
    ): RedirectResponse {
        $professional = $professionals->forUser($request->user());
        $windows->assertOwnedBy($request->user(), $professional, Permission::AvailabilityProgram);
        $data = $request->validated();
        $windows->replaceDay($professional, $data['date'], $data['ranges']);

        return back()->with('toast', [
            'message' => 'Guardaste las franjas del '.Carbon::parse($data['date'])->format('d/m').'.',
            'variant' => 'ok',
        ]);
    }

    public function destroy(
        Request $request,
        AvailabilityWindow $window,
        AvailabilityWindowService $windows,
    ): RedirectResponse {
        $this->authorize('delete', $window);
        $windows->delete($window);

        return back()->with('toast', [
            'message' => 'Borraste la franja.',
            'variant' => 'ok',
        ]);
    }
}
