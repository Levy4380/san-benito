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
