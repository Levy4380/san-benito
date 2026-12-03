<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\SettingsService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    public function index(Request $request, SettingsService $settings): Response
    {
        return Inertia::render('Admin/Settings', [
            'overview' => $settings->overview($request->user()),
        ]);
    }
}
