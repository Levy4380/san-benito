# Roles y permisos

Roles Spatie: `patient`, `professional`, `admin`, `super_admin`. El rol es un **paquete** de permisos. Catálogo y matriz rol→permisos: `App\Enums\Permission` (`permissions:sync` / `RoleSeeder` solo sincronizan eso). Alta v1: un rol por usuario (d37: no editor RBAC, no permisos sueltos en UI, no `model_has_permissions`). Para ocultar o abrir una zona: attach/detach en el enum (o mañana otro rol con un subset). No reescribir el rol con `hasRole` en rutas/nav/policies.

`super_admin` no aparece en el login demo; entra por Fortify si tiene el rol.

`portal.home`: el usuario usa el index de producto de su rol (`GET /paciente` o `GET /profesional`, `#page-home`). Semilla: `patient`, `professional`. No `admin`, no `super_admin`. Sin ese permiso no hay portal: post-login y `GET /` / `GET /home` van a `/admin`, la home staff (`staff.home`, d53).

Matriz v1 (acciones × rol). Los nombres de permiso están en la tabla siguiente.

| Acción | Paciente | Professional | Admin | Super admin |
|---|---|---|---|---|
| Registrarse solo (registro público) | Sí | No | No | No |
| Ver home de portal (`#page-home`) | Sí (`portal.home`) | Sí (`portal.home`) | No (va a admin) | No (va a admin) |
| Ver home staff (`#page-admin-home`, d53) | No | No | Sí (`staff.home`) | Sí (`staff.home`) |
| Buscar profesionales (especialidad y/o nombre) | Sí | No (no está en su nav) | Sí (heredado) | Sí |
| Ver perfil profesional | Sí | No | — | Sí (directorio, d37) |
| Ver huecos calculados de un professional | Sí | Propios (agenda) | Sí | Sí |
| Reservar (insertar cita en un hueco) | Sí | No | No | No |
| **Asignar** paciente a un hueco calculado | No | Sí (propios + solo vinculados) | Sí (cualquier professional, cualquier paciente; vincula si falta, d42) | Sí (ídem admin) |
| **Sobreturno** (asignar fuera de franja, d66) | No | Sí (su agenda, vinculados) | Sí (cualquier professional) | Sí |
| Cancelar reserva (borrar fila) | Propias | De su agenda | Cualquiera | Cualquiera |
| Marcar Atendido / Ausente (D7) | No | De su agenda | Cualquiera | Cualquiera |
| Marcar cirugía Atendida / Ausente (d52) | No | Propias | Cualquiera | Cualquiera |
| Cargar franja corta (classic) | No | Propias | Cualquier professional | Cualquier professional |
| Horario semanal y excepciones (d63) | No | Propias | Cualquier professional (página de agenda, d62) | Cualquier professional |
| Borrar franja | No | Propias (sin reservas futuras) | Cualquier professional (`DELETE` staff, d32) | Cualquier professional |
| Configurar duración de turno | No | Sí (propia) | No | No |
| Ver mis pacientes / vincular (manual) | No | Propios | Cualquier professional (endpoint heredado) | Cualquier professional |
| Ver perfil de paciente vinculado | No | Sí (propios) | — | — |
| Ver perfil de paciente (admin) | No | No | Sí (catálogo Pacientes, d37) | Sí (catálogo Pacientes, d37) |
| Ver todas las reservas | No | No | Sí | Sí |
| Alta de profesionales y admins | No | No | Sí (profesionales) | Sí |
| Alta de pacientes (ficha / con cuenta) | No | No | Sí (`patients.create`, d37) | Sí |
| Gestión de usuarios y roles | No | No | No | Sí (Administradores; alta, no editor RBAC; d37) |
| Gestionar especialidades | No | No | No | Sí |
| Gestionar obras sociales | No | No | No | Sí |
| Configurar horario del sanatorio | No | No | No | Sí |

Nombres: `{recurso}.{acción}` (staff, cualquier fila) vs `own.{recurso}.{acción}` (portal, sujeto implícito). Listas admin: `{recurso}.catalog.view`. CRUD de un catálogo solo super_admin: `{recurso}.manage`. No usar prefijo `staff.`.

Catálogo permiso → rutas actuales → roles v1 (`App\Enums\Permission`):

| Permiso | Rutas | Roles |
|---|---|---|
| `portal.home` | `GET /paciente` (patient) y `GET /profesional` (professional), render `#page-home`, + destino post-login | patient, professional |
| `staff.home` | `GET /admin`, render `Admin/Home` (d53), + destino post-login | admin, super_admin |
| `professionals.browse` | `GET /paciente/profesionales`, `GET /paciente/profesionales/{professional}/horarios` | patient, admin, super_admin |
| `appointments.book` | `GET /paciente/reserva`, `POST /appointments` (d45) | patient |
| `own.appointments.view` | `GET /paciente/mis-turnos`, `GET /paciente/buscar/mis-turnos` (d83) | patient |
| `own.patient_surgeries.view` | `GET /paciente/buscar/mis-cirugias` (d83: sus cirugías como paciente, solo lectura) | patient |
| `own.appointments.cancel` | `DELETE /appointments/{appointment}, /appointments/{appointment} o /appointments/{appointment}` (alcance propio) | patient, professional |
| `appointments.cancel` | mismo DELETE (cualquier reserva) | admin, super_admin |
| `own.appointments.attendance` | `PATCH /appointments/{appointment}/attendance` (reservas de su agenda, D7) | professional |
| `appointments.attendance` | mismo PATCH (cualquier reserva) | admin, super_admin |
| `own.appointments.reschedule` | `GET /appointments/{appointment}/reschedule-options` + `PATCH /appointments/{appointment}/reschedule` (reservas de su agenda, solo huecos libres, d51) | professional |
| `appointments.reschedule` | mismos endpoints (cualquier reserva, + sobreturno) | admin, super_admin |
| `own.appointments.overbook` | sobreturno (fuera de franja) en su agenda: `POST /appointments` y Reprogramar (d66) | professional |
| `appointments.overbook` | sobreturno en cualquier agenda: `POST /appointments` y Reprogramar (d66) | admin, super_admin |
| `own.agenda.view` | `GET /profesional/agenda` (`date`, `panel`, `patient_id`), `GET /profesional/buscar/mis-turnos` | professional |
| `own.appointments.assign` | `GET /professionals/{professional}/slot-options` (propia), `GET /patients/search` (vinculados), `POST /appointments` (d45) | professional |
| `appointments.assign` | `POST /appointments`, `GET /patients/search`, `slot-options` con `canOverbook` (d45; modal **Asignar turno** / **Cargar sobreturno** / huecos de la timeline staff del catálogo, d42/d46) | admin, super_admin |
| `own.patients.view` | `GET /profesional/mis-pacientes`, `GET /patients/{patient}` (solo vinculados) | professional |
| `own.patients.link` | `POST /profesional/mis-pacientes` | professional |
| `patients.link` | `POST /professionals/{professional}/patients` | admin, super_admin |
| `own.agenda.settings.update` | bloque agenda en `GET /settings/profile`; `PATCH /agenda/settings`; `GET /profesional/configuracion/agenda` redirect → perfil | professional |
| `own.availability.create` | `POST /agenda/windows`; con `own.appointments.assign`, sobreturno vía `POST /appointments` en su agenda (d59) | professional |
| `availability.create` | `POST /professionals/{professional}/windows` | admin, super_admin |
| `own.availability.program` | `POST\|PUT\|DELETE /agenda/rules…` y `/agenda/exceptions…` (d63) | professional |
| `availability.program` | `POST\|PUT\|DELETE /professionals/{professional}/rules…` y `…/exceptions…` (d63) | admin, super_admin |
| `own.availability.delete` | `DELETE /agenda/windows/{window}` | professional |
| `availability.delete` | `DELETE /professionals/{professional}/windows/{window}` | admin, super_admin |
| `appointments.catalog.view` | `GET /admin/buscar/turnos`, `GET /professionals/{professional}/agenda` | admin, super_admin |
| `professionals.catalog.view` | `GET /admin/profesionales` | admin, super_admin |
| `professionals.create` | `GET /professionals/create`, `POST /professionals` | admin, super_admin |
| `surgeries.catalog.view` | `GET /admin/cirugias`, `GET /admin/cirugias/calendario`, `GET /admin/cirugias/{surgery}/programar`, `GET /admin/buscar/cirugias` | admin, super_admin |
| `surgeries.create` | `GET /admin/cirugias/crear`, `POST /admin/cirugias`, `GET /admin/cirugias/pacientes` | admin, super_admin |
| `surgeries.request` | `POST /admin/cirugias/{surgery}/solicitar` | admin, super_admin |
| `surgeries.approve` | `POST /admin/cirugias/{surgery}/aprobar` | admin, super_admin |
| `surgeries.schedule` | `GET\|POST /admin/cirugias/{surgery}/programar` | admin, super_admin |
| `surgeries.attendance` | `PATCH /surgeries/{surgery}/attendance` (cualquier cirugía, d52) | admin, super_admin |
| `own.surgeries.view` | `GET /profesional/cirugias`, `GET /profesional/cirugias/{surgery}/programar`, `GET /profesional/buscar/mis-cirugias` | professional |
| `own.surgeries.create` | `GET /profesional/cirugias/crear`, `POST /profesional/cirugias`, `GET /profesional/cirugias/pacientes` | professional |
| `own.surgeries.schedule` | `GET\|POST /profesional/cirugias/{surgery}/programar` | professional |
| `own.surgeries.attendance` | mismo PATCH (solo cirugías propias, d52) | professional |
| `admins.manage` | `GET /admin/administradores`, `GET /admin/administradores/crear`, `POST /admins` | super_admin |
| `patients.catalog.view` | `GET /admin/pacientes`, `GET /patients/{patient}`, `GET /patients/{patient}/agenda` | admin, super_admin |
| `patients.create` | `GET /patients/create`, `POST /patients` | admin, super_admin |
| `specialties.manage` | `GET /admin/configuracion`, `GET /admin/configuracion/especialidades` (incluye `/crear` y `/{specialty}/editar`), `POST /specialties`, `PATCH /specialties/{specialty}`, `DELETE /specialties/{specialty}`, `PATCH /professionals/{professional}/specialties` | super_admin |
| `health_insurances.manage` | `GET /admin/configuracion/obras-sociales` (incluye `/crear` y `/{healthInsurance}/editar`), `POST /health-insurances`, `PATCH /health-insurances/{healthInsurance}`, `DELETE /health-insurances/{healthInsurance}`, `GET /admin/profesionales/{professional}/obras-sociales`, `PATCH /professionals/{professional}/health-insurances`, `PATCH /patients/{patient}/health-insurance` | super_admin |
| `clinic.manage` | `GET\|PATCH /admin/configuracion/sanatorio`, `POST /admin/configuracion/sanatorio/excepciones`, `DELETE /admin/configuracion/sanatorio/excepciones/{id}` | super_admin |
| `notifications.manage` | `GET\|PATCH /admin/configuracion/notificaciones` (d109) | super_admin |
| `own.profile.basic.update` | `PATCH /settings/profile`: datos básicos propios (d87) | patient, professional |
| `own.profile.sensitive.update` | `PATCH /settings/profile`: datos sensibles propios (d87) | — (sin rol) |
| `profile.basic.update` | `PATCH /settings/profile` y `PATCH /patients/{patient}/data`, `/professionals/{professional}/data`, `/admins/{user}/data` (este último con `admins.manage`) (d87) | admin, super_admin |
| `profile.sensitive.update` | mismos endpoints, grupo sensible (d87) | admin, super_admin |

Dos familias de URL (no unificar con `{professional}` en el portal del paciente):

- Portal **propio**: professional/paciente implícito (`ProfessionalService::forUser` / `PatientService::forUser`). Permiso `own.*`. Páginas bajo `/profesional`.
- Staff **cualquier professional**: catálogo `/admin/profesionales` + página de agenda (d62) con horario semanal y excepciones (d63); acciones `POST`/`PATCH`/`DELETE` en `/professionals/{professional}/…`. Permiso **sin** prefijo `own.`.

`create` ≠ `program`: `*.availability.create` = franja corta (d16); `*.availability.program` = N×M (d25). Duración de agenda: solo `own.*` (no hay any). Assign: `own.appointments.assign` (professional, solo vinculados) y `appointments.assign` (staff, cualquier paciente, d42).

El permiso autoriza **entrar a la familia** de endpoint. La policy / `assertOwnedBy` autoriza **sobre qué** professional o cita. `own.*` exige que `$user->professional` (o `patient`) coincida. El any autoriza el `{professional}` de la ruta.

Implementación: `App\Enums\Permission` + middleware `permission:` + policies. `AppointmentPolicy`: `reschedule` (`appointments.reschedule` cualquiera; `own.appointments.reschedule` solo el professional de la agenda, d51), `cancel` (`appointments.cancel` cualquiera; `own.appointments.cancel` paciente dueño o professional de esa agenda; D5 + `starts_at > now` en el service); `markAttendance` (`appointments.attendance` cualquiera; `own.appointments.attendance` professional de esa agenda; `starts_at <= now` en `AppointmentService::setAttendance`, D7). `AvailabilityWindowPolicy`: `create` / `delete`. Book: `appointments.book`. Assign: `own.appointments.assign` + dueño de la agenda + paciente en `professional_patient`; staff: `appointments.assign` sobre el `{professional}` de la ruta, cualquier paciente (`AppointmentService::assignAsStaff`). Nav de zona: cada ítem si `auth.user.permissions` incluye el permiso; shell portal vs admin puede usar `portal.home` + rol para chrome.

---

## d87 — «Mi perfil» en lectura con Editar, y permisos de edición básica / sensible

(dueño, 2026-12-06: «el orden es así: un paciente solo edita sus datos básicos, un doctor solo edita sus datos básicos, un admin edita básicos y sensibles de doctor y paciente, y los básicos propios. Un superadmin edita todo lo básico de pacientes, doctores y admins, todo lo sensible de los mismos y a su vez modifica otros superadmins»; antes aprobó el mockup «Mi perfil por tipo de usuario» y pidió los permisos «can edit sensitive information, can edit own basic info, can edit own sensitive information y can edit basic information. Un paciente y un doctor can edit own basic info. Un superadmin y un admin can edit sensitive information y can edit basic information»; y «ocultemos el eliminar cuenta».)

- **Pantalla** (`GET /settings/profile`, `Settings/Profile`): todo en **lectura** con **Editar** y **Cambiar contraseña** arriba. **Editar** convierte en inputs los campos que el usuario puede cambiar y muestra **Cancelar** + **Guardar** abajo (barra fija en el teléfono). Los que no puede cambiar quedan con candado y «Lo modifica el sanatorio.». **Cambiar contraseña** abre un diálogo (hoja inferior en el teléfono) contra `PUT /settings/password`. **Eliminar cuenta** ya no se muestra (la ruta `DELETE /settings/profile` sigue).
- **Campos por rol**: paciente → Datos personales (nombre, DNI, nacimiento, domicilio), Contacto (teléfono, correo), Cobertura (una obra social o Particular, n.º de afiliado / credencial obligatorio con obra social, d86). Professional → Datos profesionales (nombre, DNI, grado, género, matrícula, especialidad), Contacto y Agenda (duración del turno, `own.agenda.settings.update`, `PATCH /agenda/settings` al guardar). Admin / super admin → nombre, correo, teléfono y rol (nunca editable desde el perfil).
- **Básico** = nombre, correo, teléfono; paciente además nacimiento, domicilio, obra social y afiliado. **Sensible** = DNI; professional además grado, género y matrícula. Las especialidades siguen en Configuración (`specialties.manage`).
- **Permisos** (`App\Enums\Permission`): `own.profile.basic.update` (patient, professional), `own.profile.sensitive.update` (creado, sin rol), `profile.basic.update` y `profile.sensitive.update` (admin, super_admin; el permiso any cubre también el propio perfil). `PATCH /settings/profile` (`ProfileUpdateRequest`) valida solo los grupos permitidos y rechaza con `prohibited` («No tenés permiso para cambiar este dato.») un campo de un grupo sin permiso; sin ningún permiso de perfil, 403. Toast «Guardaste los cambios de tu perfil.».
- **Jerarquía** (`App\Support\ProfileEditing`): datos propios → `own.profile.*` o el any; paciente / professional ajeno → `profile.basic.update` / `profile.sensitive.update` (admin, super_admin); admin o super admin ajeno → el any **y** `admins.manage` (solo super_admin). Resultado: paciente y professional editan solo sus datos básicos; admin edita básicos y sensibles de pacientes y professionals y sus propios básicos, nunca a otro admin ni a un super admin; super admin edita todo eso más admins y otros super admins. El rol no se edita.
- **Fichas staff**: **Editar** en el encabezado de la ficha del paciente (reemplaza el «Editar» de obra social de d71), del professional y del admin (lista Administradores: **Info** + Acciones › **Editar datos**). Abre `EditPersonDataDialog`: inputs para los grupos permitidos, el resto con candado, **Cancelar** / **Guardar**. Endpoints (`PersonDataController`, middleware `profile.basic.update|profile.sensitive.update`): `PATCH /patients/{patient}/data`, `PATCH /professionals/{professional}/data`, `PATCH /admins/{user}/data` (404 si no es admin / super admin). Correo obligatorio solo con cuenta (d55, d86). Guardar copia nombre, correo y teléfono a la cuenta (correo nuevo = sin verificar). `GET /patients/{patient}` (staff) suma `canEditBasic` / `canEditSensitive`. Toast «Guardaste los datos de {nombre}.».
- Permisos nuevos: `php artisan permissions:sync` al desplegar.
- **d88 — Altas de staff sin contraseña** (dueño, 2026-12-06: «un admin le crea una cuenta, carga todos los datos pero no una contraseña; le llega un mail con un link único e irrepetible para crearla… un usuario que no cargó contraseña existe como paciente, como doctor, puede tener turnos y agendas, pero no puede acceder hasta que no cree una»). (1) **Autorregistro** del paciente (`/register`, d13) no cambia: correo + contraseña. (2) Cuando admin o super_admin crea una cuenta (paciente con **Crear cuenta**, professional con **Crear cuenta**, admin / super admin), el formulario **ya no pide contraseña** (`password` no está en las reglas) y `users.password` queda **null** («pendiente de contraseña»). La cuenta funciona para todo lo demás (turnos, agenda, cirugías, rol) pero **no puede loguearse**: `Auth::attempt` falla con el mensaje genérico. (3) Se envía `App\Notifications\AccountInvitation` («Se dio de alta tu cuenta»), **encolable** (`ShouldQueue`, `afterCommit`; worker `queue`), con el enlace `GET /crear-contrasena/{token}?email=`. Token: broker `invitations` (`config/auth.php`, tabla `account_invitation_tokens`), **un solo uso** (se borra al usarlo), vence a los `ACCOUNT_INVITATION_EXPIRE_MINUTES` (default 10080 = 7 días) y un reenvío invalida el anterior. `POST /crear-contrasena` (guest, 10/min) valida token + contraseña con confirmación (`Password::defaults()`), guarda la contraseña, marca el correo como verificado, **inicia sesión** y redirige al landing del rol. Enlace usado, vencido o de una cuenta que ya tiene contraseña → pantalla «Enlace no válido». (4) **Reenviar invitación**: en la ficha (paciente, professional, admin) aparece «Pendiente de contraseña» + botón; `POST /patients|professionals|admins/{id}/invitation` (`Admin\AccountInvitationController`), misma jerarquía que editar datos básicos (d87): admin → pacientes y professionals; solo super admin → admins. Cuenta que ya tiene contraseña → toast informativo, no envía. «Olvidé mi contraseña» en una cuenta pendiente envía una invitación nueva. (5) Servicio: `AccountInvitationService` (`invite`, `tokenIsValid`, `accept`). `AdminUserService::createWithPassword` queda solo para el comando `super-admin:create` (primera cuenta, no hay mail). (6) **Mail todavía sin servicio**: `.env.example` usa `MAIL_MAILER=log` (el correo se escribe en `storage/logs`); para enviar de verdad basta configurar el mailer y credenciales en `.env`. Migración: `users.password` nullable + `users.invitation_sent_at`.
- **d89 — Crear cuenta desde la ficha de un paciente sin cuenta** (dueño, 2026-12-06: «si se crea un paciente sin cuenta no hay forma de enviar un mail de creación de cuenta; no se debería depender de que el paciente quiera hacer una cuenta con ese DNI»; amplía d88). En la ficha de un paciente **sin cuenta** staff ve «Sin cuenta» y el botón **Crear cuenta** (`GET /patients/{patient}` suma `canCreateAccount`: sin cuenta y con `profile.basic.update`, es decir admin y super_admin, misma regla que reenviar invitación). Abre `CreatePatientAccountDialog`: si la ficha tiene correo, solo confirma; si no tiene, **pide el correo** (obligatorio, minúsculas, único contra `users.email` y `patients.email` de otras fichas). `POST /patients/{patient}/account` (`Admin\AccountInvitationController@createPatientAccount`, `CreatePatientAccountRequest`) → `PatientService::createAccountForChart`: bajo lock crea el `users` (nombre y teléfono de la ficha, **sin contraseña**), rol `patient`, setea `patients.user_id` (y `patients.email` si no tenía) y envía la invitación de d88; es la **misma ficha**, no se mueve ningún turno ni vínculo. Si ya tiene cuenta → toast informativo, no duplica. Después la ficha muestra «Pendiente de contraseña» + Reenviar invitación. El attach por correo / DNI del registro propio (d13, d86) sigue funcionando.
