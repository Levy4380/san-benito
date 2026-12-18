# Notificaciones por mail (d110)

Mails de **notificación** (se pueden apagar) y mails de **cuenta** (alta, contraseña, verificación: se envían siempre y ignoran ambos switches).

| `NotificationType` | Clase | Destinatario | Cuándo |
|---|---|---|---|
| `surgery_requested` | `SurgeryRequested` | todos los `super_admin` | un profesional solicita una cirugía (`SurgeryService::request`; la solicitud de staff no avisa) |
| `surgery_approved` | `SurgeryApproved` | el usuario del profesional de la cirugía | `SurgeryService::approve` (Solicitada → A programar) |
| `appointment_confirmed` | `AppointmentConfirmed` | el paciente | `AppointmentBookingService::store` (reserve quien reserve); sin cuenta, al `email` de la ficha si lo tiene |

- **Regla:** sale solo si está prendido globalmente y el destinatario no lo desactivó (`NotificationPreferences::allows`, aplicada en `PortalNotification::via`). Un destinatario sin cuenta solo depende del switch global.
- **Global:** `notification_settings` (`type` único, `enabled`; sin fila = prendido). Configuración › Notificaciones: `GET|PATCH /admin/configuracion/notificaciones`, permiso `notifications.manage` (super_admin), página `Admin/Notifications`.
- **Personal:** `users.notifications_enabled` (default true), switch en «Mi perfil» (`PATCH /settings/notifications`, cualquier usuario autenticado; guarda al instante, sin «Editar»).
- **Aprobada = cambio de estado:** solo `approve()` (Solicitada → A programar) avisa al profesional; una cirugía particular nace «A programar» y no manda este mail.
- **Cola:** todas implementan `ShouldQueue` + `afterCommit`; las procesa el worker `queue`. Servidor: `QUEUE_CONNECTION=database` (default; tabla `jobs` ya migrada), un worker permanente (`php artisan queue:work --tries=3`, bajo Supervisor/systemd, reiniciar con `queue:restart` en cada deploy) y `MAIL_*` reales (`MAIL_MAILER=log` solo escribe en el log).
- Los mails no llevan `codes` ni `note` de la cirugía (internos, d108).

## Recordatorios (d111)

| `NotificationType` | Clase | Destinatario | Cuándo |
|---|---|---|---|
| `appointment_reminder` | `AppointmentReminder` | el paciente (cuenta, o `email` de la ficha) | turno futuro que empieza dentro de las próximas 24 h |
| `surgery_reminder` | `SurgeryReminder` | el paciente (igual) | cirugía `scheduled` que empieza dentro de las próximas 24 h (sin `codes` ni `note`) |

- **Ciclo:** `routes/console.php` agenda `reminders:send` **cada hora** (`hourly`, `withoutOverlapping`, `onOneServer`); el comando llama a `ReminderService::queueDue()`, que solo actúa si la hora actual (Buenos Aires) está entre las **horas configuradas** (Configuración › Notificaciones › «Horarios de los recordatorios»; `notification_settings.send_hours`, mismo valor en ambas filas; default 9; `PATCH /admin/configuracion/notificaciones/horarios`, `notifications.manage`). `--force` ignora las horas. Encola las notificaciones y el worker `queue` las envía al momento; si una falla, se reintenta (`tries` 3, `backoff` 1 y 5 min, en `PortalNotification`). Cada hora corre además `queue:work --stop-when-empty` como red de seguridad para vaciar lo que haya quedado en cola.
- **Sin duplicados:** `appointments.reminder_sent_at` / `surgeries.reminder_sent_at`; la fila se reclama con un `UPDATE … WHERE reminder_sent_at IS NULL` antes de encolar. Cambiar `starts_at` lo vuelve a null (nuevo recordatorio). Sin cuenta ni correo no se marca.
- **Switches:** igual que d110. Con el switch global apagado no se reclama nada (si se prende y la fecha sigue dentro de la ventana, sale). Un turno reservado con menos de 24 h de anticipación también recibe recordatorio en el siguiente ciclo.
- **Servidor:** además del worker, el scheduler necesita `php artisan schedule:run` cada minuto (cron, o Scheduler de Laravel Cloud). Probar a mano: `php artisan reminders:send`.

