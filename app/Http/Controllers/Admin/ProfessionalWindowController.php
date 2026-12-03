<?php

namespace App\Http\Controllers\Admin;

use App\Enums\Permission;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreAvailabilityWindowRequest;
use App\Models\AvailabilityWindow;
use App\Models\Professional;
use App\Services\AvailabilityWindowService;
use Illuminate\Http\RedirectResponse;

class ProfessionalWindowController extends Controller
{
    public function store(
        StoreAvailabilityWindowRequest $request,
        Professional $professional,
        AvailabilityWindowService $windows,
    ): RedirectResponse {
        $windows->assertOwnedBy($request->user(), $professional, Permission::AvailabilityCreate);
        $windows->createShortWindow($professional, $request->validated('starts_at'));

        return back()->with('toast', [
            'message' => 'Cargaste el sobreturno.',
            'variant' => 'ok',
        ]);
    }

    public function destroy(
        Professional $professional,
        AvailabilityWindow $window,
        AvailabilityWindowService $windows,
    ): RedirectResponse {
        abort_unless($window->professional_id === $professional->id, 404);
        $this->authorize('delete', $window);
        $windows->delete($window);

        return back()->with('toast', [
            'message' => 'Borraste la franja.',
            'variant' => 'ok',
        ]);
    }
}
