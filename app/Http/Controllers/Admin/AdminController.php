<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreAdminUserRequest;
use App\Services\AdminUserService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminController extends Controller
{
    public function index(Request $request, AdminUserService $users): Response
    {
        return $this->list($request, $users, false);
    }

    /** Deep link to the «Crear administrador» modal over the list (d35), not a separate page. */
    public function create(Request $request, AdminUserService $users): Response
    {
        return $this->list($request, $users, true);
    }

    private function list(Request $request, AdminUserService $users, bool $creating): Response
    {
        $term = $request->input('q');

        return Inertia::render('Admin/Admins', [
            'users' => $users->listStaff(is_string($term) ? $term : null),
            'filters' => [
                'q' => is_string($term) ? $term : '',
            ],
            'creating' => $creating,
        ]);
    }

    public function store(StoreAdminUserRequest $request, AdminUserService $users): RedirectResponse
    {
        $users->create($request->validated());

        return redirect()
            ->route('admin.admins.index')
            ->with('toast', [
                'message' => 'Creaste el administrador. Le enviamos un correo para que cree su contraseña.',
                'variant' => 'ok',
            ]);
    }
}
