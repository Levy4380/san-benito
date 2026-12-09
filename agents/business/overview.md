# Producto — visión general

Leé este archivo solo si la tarea necesita entender qué es el producto o su alcance. Para cambios de UI o de una regla puntual, andá directo al archivo del tema (ver [../README.md](../README.md)).

**Qué es:** portal de gestión de turnos, cirugías y pacientes del Sanatorio San Benito (una sola institución). Roles: `patient`, `professional`, `admin`, `super_admin`.

`agents/business/` es la **única fuente de verdad de producto**. `DESIGN.md` (slots `available` pre-creados) se retiró: contradecía el modelo de franjas. Quien implemente debe seguir **estos** archivos. Si algo no está acá, **no se inventa: se pregunta** ([../system/workflow.md](../system/workflow.md)). Visual: [../frontend/](../frontend/).

El producto usa **Fortify** (`routes/auth.php`): email + contraseña. No hay atajo de login por rol sin password.

**Modelo de disponibilidad (dueño, 2026-09-09):** no hay fila de “turno disponible”. El professional (o el admin, para cualquier professional) persiste **franjas de trabajo**. Los huecos de 20 min (u otra duración) se **calculan** al leer. Recién al reservar o asignar se inserta `appointments`.

---

## Alcance de la v1

Incluye:

- Autenticación: login Fortify (email + password) y **registro público de paciente** (d13).
- Tras auth, **home de portal** si el rol trae `portal.home` (paciente o professional, `#page-home`). Admin / super_admin no tienen ese permiso: entran por las mismas credenciales Fortify y caen en la **home staff** (`GET /admin`, `staff.home`, d53).
- Portales paciente y professional con la IA, chrome y flujos de la demo Pruebas (secciones 7–9).
- Capacidades admin / super_admin (la demo admin es **stub**: no hay UI admin que copiar): listar/filtrar reservas, alta de profesionales, catálogo **Pacientes** y **Administradores** (`super_admin`, d37), catálogo de especialidades (`super_admin`, d34), cargar **franjas** para cualquier professional.
- Relación professional–paciente (pivote); **Mis pacientes**; alta manual del vínculo; **asignar** paciente vinculado a un hueco **calculado** (aún no persistido).

**Fuera de alcance v1** (no implementar nada de esto):

- Sitio institucional, landing de marketing, `welcome.tsx` como home de invitado.
- Selector de pieles / temas de la demo (cinco diseños). El producto usa `design.md` + chrome Pruebas (§9).
- Mails o notificaciones de cualquier tipo.
- Historial de cancelaciones / auditoría (cancelar **borra** la reserva; no queda fila).
- Agenda recurrente, rrule, jobs. `createSlotsFromRange` (una ventana → muchas filas `available`) **no es** este producto.
- Pre-materializar huecos como `appointments` con `status = available`.
- Recordatorios, multi-sede, multi-tenant, API pública, historia clínica.
- Borrado / desvinculación de `professional_patient`.
- Metadatos extra en el vínculo (obra social del vínculo, notas, etc.).
- UI admin inventada a partir del stub.
- Atajo de login “entrar como admin” / botones de rol sin password.

**Guest `/`:** login (o redirect a login). No hay landing de producto.

## Decisiones de base

Decisiones ya tomadas. **No reabrir** D1, D2, D8, D10. D9 tiene la excepción de paths (ver [../system/conventions.md](../system/conventions.md)).

- **D1 — Single-tenant**: una sola institución. Sin teams ni scoping por tenant.
- **D8 — Sin mails** en v1. El contenedor `queue` existe por paridad de stack pero no hay jobs; no crear Mailables ni Notifications.
- **D10 — Roles y entidades separados** (modelo mixto): las entidades `Professional`/`Patient` guardan datos de dominio. Los services los mantienen consistentes (crear Professional o Patient **con cuenta** ⇒ `assignRole` en ese user; una ficha Professional o Patient sin cuenta no crea `users` ni asigna rol, d55). El **rol** es un paquete de permisos asignable a un usuario (v1: un rol por alta, d37). El **permiso** define el alcance (zona + own vs any). Árbol: ¿es una capacidad/zona? → `can('permiso')` / middleware `permission:`. ¿este user es el tipo professional/patient/admin? → `hasRole` (crear entidad, chrome Patient/Home vs Professional/Home). Prohibido tratar `$user->professional` (o `patient`) como prueba de capacidad. Prohibido un user sin password o sin rol para simular una ficha sin cuenta.
- **d17 — Zona horaria**: `APP_TIMEZONE=America/Argentina/Buenos_Aires`. `starts_at`/`ends_at` son hora de pared de la institución. Serializar sin sufijo `Z`; el frontend formatea sin convertir a UTC del navegador.
- **d96 — «Hoy» en hora de Buenos Aires**: bug a las 21:39 ART el domingo 6, «Hoy» llevaba al 7 porque el servidor desplegado corría en UTC (el default de `config/app.php` era `UTC` y el entorno no definía `APP_TIMEZONE`). Ahora el default es `America/Argentina/Buenos_Aires` y `phpunit.xml` lo fija. Frontend: `todayKey()`/`clinicNow()` (`lib/datetime.ts`) usan `Intl` con esa zona, no la del navegador ni `toISOString()`. Datos guardados: `starts_at`/`ends_at`/fechas de franjas ya eran hora de pared y no cambian; solo `created_at`/`updated_at`/`email_verified_at`/`invitation_sent_at` de filas viejas quedaron en UTC (3 h de diferencia), sin impacto funcional.

## Diffs respecto al Laravel anterior (ex `DESIGN.md`)

El código y `DESIGN.md` se retiraron de esta rama. La tabla queda como memoria del modelo viejo (slots `available`).

| Tema | Antes | Este documento |
|---|---|---|
| **Disponibilidad** | Filas `appointments` `available` | **Franjas** persistidas; huecos **calculados**; reserva = INSERT |
| **D6 cancelar** | Reabre el slot (`available`, `patient_id` null) | **Borra** la reserva; la franja queda |
| **Status** | `available` \| `booked` | Sin `status`; no hay turno vacío |
| **d14 post-login** | `/paciente/profesionales` / `/profesional/agenda` | `#page-home` del rol; staff `#page-admin-home` (d53) |
| **Homes de portal** | No | `#page-home` paciente y professional |
| **Home staff** | No (admin caía en pantallas heredadas) | `#page-admin-home` en `GET /admin` (d53) |
| **Sitio / landing guest** | welcome del kit | **No forma parte del producto.** Guest `/` = login |
| **Wizard Reservar** | No | `#page-book` |
| **d16 vs Programar** | Range = slots `available` de un día | Classic = **una franja corta**. Programar = N×M **franjas**. `createSlotsFromRange` **no cubre** el flujo |
| **Professional-assign** | Reservar = solo paciente | Professional **inserta** reserva en hueco calculado (vinculados) |
| **Eliminar available** | Hard delete del slot vacío | **No aplica** (no hay esa fila). Se borra la **franja** |
| **Admin** | Crea slots de cualquier professional | Crea / programa / borra **franjas** de cualquier professional (d32) |
| **Perfiles** | No | `#page-professional-profile`, `#page-patient-profile` |
| **Mis turnos** | Cal + 5 próximos | Semanal / Mensual; home = **3 de la semana** |
| **Feedback** | silent success | Toasts + modal |
| **Temas** | tokens `design.md` | Igual; **sin** picker de 5 pieles |
