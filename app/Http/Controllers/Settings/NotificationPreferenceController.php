<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** d109: «Mi perfil» › Notificaciones por mail. Any signed-in user; account mails ignore this switch. */
class NotificationPreferenceController extends Controller
{
    public function update(Request $request): RedirectResponse
    {
        $data = $request->validate(['enabled' => ['required', 'boolean']]);

        $request->user()->forceFill(['notifications_enabled' => (bool) $data['enabled']])->save();

        return back()->with('toast', [
            'message' => $data['enabled'] ? 'Vas a recibir las notificaciones por mail.' : 'Dejaste de recibir las notificaciones por mail.',
            'variant' => 'ok',
        ]);
    }
}
