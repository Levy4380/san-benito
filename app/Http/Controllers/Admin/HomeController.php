<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\AdminSurgeryService;
use Inertia\Inertia;
use Inertia\Response;

/** Staff home (`#page-admin-home`, d53): greeting, shortcuts and today's surgeries (no appointments, d83). */
class HomeController extends Controller
{
    public function index(AdminSurgeryService $surgeries): Response
    {
        return Inertia::render('Admin/Home', [
            'surgeries' => $surgeries->scheduledToday(),
        ]);
    }
}
