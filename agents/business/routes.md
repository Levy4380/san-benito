# Rutas

Páginas GET en español; el prefijo de staff queda `admin`, corto. Acciones en inglés, en la raíz (D9). No es un diff de nombres de ruta. Guest `/` = login.

Book **ya no** es un POST sobre un id de turno previo (no hay fila `available`).

### Auth (guest / Fortify)

| Método | Ruta | Notas |
|---|---|---|
| GET | `/` | Redirect a `/login` |
| GET/POST | `/login` | Email + password. Link a registro. **Sin** botones de rol. |
| GET/POST | `/register` | Solo paciente (d13) |
| GET | `/crear-contrasena/{token}?email=` | Invitación de staff (d88): crear la contraseña; guest |
| POST | `/crear-contrasena` | Guarda la contraseña (un solo uso, vence), inicia sesión (d88); guest |
| POST | `/logout` | → login |
| | reset / verify del kit Fortify | Se mantienen |

Post-login / post-registro: `portal.home` + rol `patient` → `GET /paciente`; `portal.home` + rol `professional` → `GET /profesional`; si no → `GET /admin` (home staff, d14/d53). Paths de cada rol viven bajo su prefijo; la autorización de zona es `permission:`, no `role:`.

### Paciente

| Método | Ruta | Controller (nombre target) | Página | Demo |
|---|---|---|---|---|
| GET | `/paciente` | `PatientHomeController@index` | `Patient/Home` | `#page-home` |
| GET | `/paciente/profesionales` | `ProfessionalSearchController@index` | `Professionals/Index` | `#page-professionals` |
| GET | `/paciente/profesionales/{professional}/horarios` | `ProfessionalSlotsController@index` | `Professionals/Slots` | `#page-slots` (huecos calculados) |
| GET | `/paciente/reserva` | `BookingWizardController@index` | `Patient/Book` | `#page-book` (paso desde `coverage` / `specialty_id` / `professional_id` / `date`; no `/paciente/reserva/specialty`; d40) |
| GET | `/paciente/reserva/listo/{appointment}` | `PatientBookingDoneController@show` | `Patient/BookDone` | `#page-book-done` (d77; solo el dueño) |
| POST | `/appointments` | `AppointmentController@store` (`professional_id`, `starts_at`, `specialty_id`, `patient_id?`) | redirect | INSERT reserva; rol por capability (d45) |
| POST | `/professionals/{professional}/appointments` | `AppointmentController@store` | redirect | alias legado de `POST /appointments` |
| GET | `/professionals/{professional}/slot-options` | `SlotOptionsController@show` (`date`, `month`) | JSON | horarios para todo picker (d45) |
| GET | `/patients/search` | `PatientSearchController@index` (`q`) | JSON | picker de paciente (d45) |
| GET | `/paciente/mis-turnos` | `MyAppointmentsController@index` | `Appointments/Index` | `#page-my` |
| GET | `/paciente/mis-turnos/historial` | redirect | → `/paciente/buscar/mis-turnos` | compat (d83) |
| GET | `/paciente/buscar/mis-turnos` | `Patient\SearchController@appointments` | `Patient/AppointmentSearch` | Buscador › Mis turnos (d83) |
| GET | `/paciente/buscar/mis-cirugias` | `Patient\SearchController@surgeries` | `Patient/SurgerySearch` | Buscador › Mis cirugías (d83) |
| GET | `/paciente/mis-turnos/{appointment}/calendario.ics` | `PatientBookingDoneController@calendar` | — (descarga `.ics`) | d77; solo el dueño |
| DELETE | `/appointments/{appointment}` | `AppointmentCancellationController@destroy` | redirect | cancelar = borrar |

`GET /` y `GET /home` autenticados (`auth`) redirigen a la home del rol. Sin `portal.home` → `/admin` (home staff, d53). Con `portal.home`: `hasRole('professional')` → `GET /profesional` (`Professional/Home`); `hasRole('patient')` → `GET /paciente` (`Patient/Home`). Sin sesión → `/login`.

### Professional

| Método | Ruta | Controller | Página | Demo |
|---|---|---|---|---|
| GET | `/profesional` | `ProfessionalHomeController@index` | `Professional/Home` | `#page-home` |
| GET | `/profesional/agenda` | `AgendaController@index` | `Professional/Agenda` | `#page-agenda` (`date`, `month` opcional, `panel=day\|load`) |
| POST | `/agenda/windows` | `AvailabilityWindowController@store` | redirect | classic (franja corta) |
| DELETE | `/agenda/windows/{window}` | `AvailabilityWindowController@destroy` | redirect | borrar franja |
| POST | `/agenda/appointments` | `AppointmentController@store` | redirect `back()` | alias legado de `POST /appointments` (d45) |
| POST | `/agenda/rules` | `WeeklyScheduleController@storeRule` | redirect | horario semanal (d63) |
| PUT, DELETE | `/agenda/rules/{rule}` | `WeeklyScheduleController@updateRule` / `destroyRule` | redirect | d63 |
| POST | `/agenda/exceptions` | `WeeklyScheduleController@storeException` | redirect | excepción (d63) |
| PUT, DELETE | `/agenda/exceptions/{exception}` | `WeeklyScheduleController@updateException` / `destroyException` | redirect | d63 |
| GET | `/profesional/mis-pacientes` | `MyPatientsController@index` | `Professional/MyPatients` | `#page-patients` |
| POST | `/my-patients` | `MyPatientsController@store` | redirect | vincular |
| GET | `/profesional/configuracion/agenda` | redirect → `profile.edit` (`/settings/profile`, d20) | compat |
| GET | `/settings/profile` | `Settings\ProfileController@edit` (props `account`, `patient`, `professional`, `canEditBasic`, `canEditSensitive`, d87; si `own.agenda.settings.update` + ficha professional: `slot_duration_minutes`) | `Settings/Profile` | Mi perfil (+ agenda) |
| PATCH | `/agenda/settings` | `Settings\ProfessionalAgendaSettingsController@update` | redirect a perfil | duración |
| GET | `/profesional/buscar/mis-turnos` | buscador de turnos propios (named `professional.search.my-appointments`; pasados y futuros del Professional del actor; `own.agenda.view`; 403 sin ficha) | Buscar turnos |
| GET | `/profesional/historial/mis-turnos` | redirect → `/profesional/buscar/mis-turnos` (misma query) | compat |
| GET | `/profesional/buscar/mis-cirugias` | buscador de cirugías propias (named `professional.search.my-surgeries`; todos los estados; ex `?section=history` portal; `own.surgeries.view`; scoped) | Buscar cirugías |
| GET | `/profesional/historial/mis-cirugias` | redirect → `/profesional/buscar/mis-cirugias` (misma query) | compat |
| GET | `/profesional/cirugias?section=history` | redirect → `/profesional/buscar/mis-cirugias` | compat |

Cancelar un turno, en los tres portales: `DELETE /appointments/{appointment}` (policy).

### Admin — franjas para cualquier professional (d32)

| Método | Ruta | Controller | Página |
|---|---|---|---|
| GET | `/admin` | `Admin\HomeController@index` (named `admin.home`; `staff.home`, d53) | `Admin/Home` (`#page-admin-home`) |
| GET | `/admin/buscar/turnos` | `Admin\AppointmentController@index` (named `admin.search.appointments`; pasados y futuros; filtros d36/d41; sin Cancelar) | `Admin/Appointments` (Buscar turnos) |
| GET | `/admin/historial/turnos` | redirect → `/admin/buscar/turnos` (misma query) | compat |
| GET | `/admin/buscar/cirugias` | buscador de cirugías staff (named `admin.search.surgeries`; todos los estados; ex `?section=history`; `surgeries.catalog.view`) | sección `search` |
| GET | `/admin/historial/cirugias` | redirect → `/admin/buscar/cirugias` (misma query) | compat |
| GET | `/admin/reservas` | redirect compat → `/admin/buscar/turnos` | no lista viva |
| GET | `/admin/cirugias?section=history` | redirect → `/admin/buscar/cirugias` | compat |
| DELETE | `/appointments/{appointment}` | `AppointmentCancellationController@destroy` | redirect |
| GET | `/admin/profesionales` | `Admin\ProfessionalController@index` | `Admin/Professionals` (modales info/agenda; `?info=` / `?agenda=` reabren) |
| GET | `/admin/profesionales/{professional}/agenda` | `Admin\ProfessionalAgendaController@show` | `Professional/Agenda` en modo staff (`appointments.catalog.view`, d62; query `date`, `start`, `month`) |
| GET | `/professionals/create` | `Admin\ProfessionalController@create` | JSON (`specialties`, `healthInsurances`; sin Inertia; `professionals.create`) |
| GET | `/professionals/{professional}/agenda` | `ProfessionalSlotsController@agenda` | JSON (misma carga que horarios staff, d42; `appointments.catalog.view`) |
| POST | `/professionals` | `Admin\ProfessionalController@store` | redirect a la lista |
| POST | `/professionals/{professional}/windows` | `Admin\ProfessionalWindowController@store` | redirect (franja) |
| DELETE | `/professionals/{professional}/windows/{window}` | `Admin\ProfessionalWindowController@destroy` | redirect (borrar franja; `availability.delete`) |
| POST, PUT, DELETE | `/professionals/{professional}/rules[/{rule}]` | `WeeklyScheduleController` | redirect (horario semanal; `availability.program`, d63) |
| POST, PUT, DELETE | `/professionals/{professional}/exceptions[/{exception}]` | `WeeklyScheduleController` | redirect (excepciones; `availability.program`, d63) |
| POST | `/professionals/{professional}/appointments` | `AppointmentController@store` | redirect (alias legado; d45) |
| POST | `/professionals/{professional}/patients` | `Admin\ProfessionalPatientController@store` | redirect |
| PATCH | `/professionals/{professional}/specialties` | `Admin\ProfessionalSpecialtyController@update` | redirect al listado (d27) |
| PATCH | `/professionals/{professional}/health-insurances` | `Admin\ProfessionalHealthInsuranceController@update` | redirect al listado (`health_insurances.manage`; d40) |
| GET | `/admin/profesionales/{professional}/obras-sociales` | `ProfessionalProfileController@healthInsurances` | JSON `{ healthInsurances }` (`health_insurances.manage`) |
| GET | `/admin/administradores` | `Admin\AdminController@index` | `Admin/Admins` (`admins.manage`) |
| GET | `/admin/administradores/crear` | `Admin\AdminController@create` | `Admin/Admins` con `creating` (modal abierto, d35) |
| POST | `/admins` | `Admin\AdminController@store` | redirect a la lista; sin contraseña, envía invitación (d88) |
| POST | `/patients/{patient}/invitation`, `/professionals/{professional}/invitation`, `/admins/{user}/invitation` | `Admin\AccountInvitationController` | reenviar invitación (d88) |
| POST | `/patients/{patient}/account` | `Admin\AccountInvitationController@createPatientAccount` | crear cuenta de una ficha sin cuenta (pide correo si falta) e invitar (d89) |
| GET | `/admin/pacientes` | `Admin\PatientController@index` | `Admin/Patients` (`patients.catalog.view`) |
| GET | `/patients/create` | `Admin\PatientController@create` | JSON (`healthInsurances`; sin Inertia; `patients.create`) |
| POST | `/patients` | `Admin\PatientController@store` | redirect (`with_account` false: ficha sin user; true: `PatientService::register`, sin login) |
| GET | `/patients/{patient}` | `PatientProfileController@show` | JSON (ficha; + obras con `patients.catalog.view`; professional solo vinculados, d27) |
| GET | `/patients/{patient}/agenda` | `Admin\PatientController@agenda` | JSON (calendario + reservas del día; `patients.catalog.view`) |
| PATCH | `/patients/{patient}/health-insurance` | `Admin\PatientController@updateHealthInsurance` | redirect atrás, fallback el perfil (`health_insurances.manage`; un id o vacío; d40) |
| GET | `/admin/configuracion` | `Admin\SettingsController@index` | `Admin/Settings` (solo `super_admin`; hub d34, grupos + `overview` d57) |
| GET | `/admin/configuracion/sanatorio` | `Admin\ClinicScheduleController@edit` | `Admin/Clinic` (`clinic.manage`; d48) |
| PATCH | `/admin/configuracion/sanatorio` | `Admin\ClinicScheduleController@update` | redirect (d48) |
| POST | `/admin/configuracion/sanatorio/excepciones` | `Admin\ClinicScheduleController@storeException` | redirect (d48) |
| DELETE | `/admin/configuracion/sanatorio/excepciones/{clinicScheduleException}` | `Admin\ClinicScheduleController@destroyException` | redirect (d48) |
| GET | `/admin/configuracion/notificaciones` | `Admin\NotificationSettingsController@edit` | `Admin/Notifications` (`notifications.manage`; d109) |
| PATCH | `/admin/configuracion/notificaciones` | `Admin\NotificationSettingsController@update` | redirect atrás (`type`, `enabled`; d109) |
| PATCH | `/settings/notifications` | `Settings\NotificationPreferenceController@update` | redirect atrás (`enabled`; preferencia personal, d109) |
| GET | `/admin/configuracion/especialidades` | `Admin\SpecialtyController@index` | `Admin/Specialties` (solo `super_admin`; d34) |
| GET | `/admin/configuracion/especialidades/crear` | `Admin\SpecialtyController@create` | JSON `[]` (sin Inertia; `specialties.manage`; d35) |
| GET | `/admin/configuracion/especialidades/{specialty}/editar` | `Admin\SpecialtyController@edit` | `Admin/SpecialtyEdit` (solo `super_admin`; d34) |
| POST | `/specialties` | `Admin\SpecialtyController@store` | redirect a la lista |
| PATCH | `/specialties/{specialty}` | `Admin\SpecialtyController@update` | redirect |
| DELETE | `/specialties/{specialty}` | `Admin\SpecialtyController@destroy` | redirect |
| GET | `/admin/configuracion/obras-sociales` | `Admin\HealthInsuranceController@index` | `Admin/HealthInsurances` (solo `super_admin`; d40) |
| GET | `/admin/configuracion/obras-sociales/crear` | `Admin\HealthInsuranceController@create` | JSON `[]` (sin Inertia; `health_insurances.manage`; d35) |
| GET | `/admin/configuracion/obras-sociales/{healthInsurance}/editar` | `Admin\HealthInsuranceController@edit` | `Admin/HealthInsuranceEdit` (solo `super_admin`; d40) |
| POST | `/health-insurances` | `Admin\HealthInsuranceController@store` | redirect a la lista |
| PATCH | `/health-insurances/{healthInsurance}` | `Admin\HealthInsuranceController@update` | redirect |
| DELETE | `/health-insurances/{healthInsurance}` | `Admin\HealthInsuranceController@destroy` | redirect |

No hay picker de temas. `dashboard` y `welcome` **no** son homes de producto.

---
