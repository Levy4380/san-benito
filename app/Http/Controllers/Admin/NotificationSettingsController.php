<?php

namespace App\Http\Controllers\Admin;

use App\Enums\NotificationType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateNotificationSettingRequest;
use App\Http\Requests\Admin\UpdateReminderHoursRequest;
use App\Services\NotificationPreferences;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

/** d110: Configuración › Notificaciones: one global switch per notification mail. */
class NotificationSettingsController extends Controller
{
    public function edit(NotificationPreferences $notifications): Response
    {
        return Inertia::render('Admin/Notifications', [
            'notifications' => $notifications->overview(),
            'reminderHours' => $notifications->reminderHours(),
        ]);
    }

    public function update(UpdateNotificationSettingRequest $request, NotificationPreferences $notifications): RedirectResponse
    {
        $type = NotificationType::from($request->validated('type'));
        $enabled = $request->boolean('enabled');

        $notifications->setGlobal($type, $enabled);

        return back()->with('toast', [
            'message' => ($enabled ? 'Activaste' : 'Desactivaste')." el mail «{$type->label()}».",
            'variant' => 'ok',
        ]);
    }

    /** d111: hours of the day at which the reminder mails go out. */
    public function updateReminderHours(UpdateReminderHoursRequest $request, NotificationPreferences $notifications): RedirectResponse
    {
        $notifications->setReminderHours($request->validated('hours'));

        return back()->with('toast', [
            'message' => 'Guardaste los horarios de los recordatorios.',
            'variant' => 'ok',
        ]);
    }
}
