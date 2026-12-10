# Cirugías

Gestor de staff y portal del profesional, aparte de las reservas de turnos. Este archivo reúne las decisiones d47/d52 (constitución) y el detalle operativo (ex `cirugias.md`). Historial de packs de feature: [../../docs/professional-surgeries/](../../docs/professional-surgeries/).

## Decisiones

- **d108 — Modal «Solicitar cirugía» rediseñado** (dueño, 2026-12-10). Paciente y profesional son inputs con buscador y lista flotante (una vez elegido, la elección queda dentro del input). **Cobertura** = 2 botones, «Particular» u «Obra social · <la del paciente>», deshabilitados hasta elegir paciente; sin obra social registrada queda solo Particular (el backend rechaza una obra social distinta de la del paciente, 422 en `health_insurance_id`). Campos nuevos: `process` (string 255, **obligatorio**, lo ve el paciente) y `codes` (JSON, lista de textos libres, hasta 20 de 60 caracteres, sin duplicados; **internos**). `note` pasa a **opcional** (columna nullable) e interna. `codes` y `note` los cargan y ven solo admin/super_admin y profesional: `Surgery::toArray()` los quita para el paciente. Filas anteriores quedan con `process` y `codes` nulos.
- **d82 — Programar por duración** (dueño, 2026-12-06: «en vez de manualmente colocar hora de inicio o de fin, colocar la duración en horas de la cirugía»). Al programar o reprogramar se elige **Hora de inicio** (Time24) y **Duración** (select de 30 min a 12 h, de a 30 min; al reprogramar arranca en la duración actual, y si no cae en la grilla se agrega como opción; una nueva arranca en 1 h). El fin se calcula (`inicio + duración`) y se muestra «Termina a las HH:MM»; no hay campo de fin. Si el fin pasa de medianoche → error «tiene que terminar el mismo día». La duración se conserva al cambiar de día o al elegir una celda libre de la semana (d68: la celda fija solo el inicio). Los chips **Huecos libres** muestran solo los huecos donde entra la duración elegida y fijan el inicio. El POST sigue mandando `starts_at`/`ends_at` (sin cambios de backend ni de reglas de d47).
- **d52 — Atendida / Ausente en cirugías** (espejo de D7). Columna `surgeries.attendance` (nullable; mismo enum `App\Enums\AppointmentAttendance`: `attended` \| `absent`). El `status` del workflow **sigue** `scheduled` (la fila sigue ocupando el quirófano en el solape de d47 y en el calendario); la marca solo cambia lo visible: badge **Atendida** (verde) / **Ausente** (rojo) en lugar de **Programada**; sin marca, una `scheduled` muestra **Pasada** (gris) desde `starts_at + 24 h` (mismo margen que D7, `AppointmentStatus::PAST_GRACE_HOURS`) (`SurgeryStatusBadge`, `Surgery::statusLabel()`). La marca gana sobre Pasada; quitarla vuelve al estado calculado. Solo se marca una cirugía `scheduled` cuyo `starts_at <= now` (`Surgery::acceptsAttendance()`); se puede pasar de una marca a otra o quitarla (`null`). Marcan staff (`surgeries.attendance`, cualquiera) y el professional que la solicita (`own.surgeries.attendance`, `professional_id` propio; `SurgeryPolicy::markAttendance`). `PATCH /surgeries/{surgery}/attendance` (`attendance`: `attended` \| `absent` \| `null`), `back()` + toast «La cirugía quedó como {estado}.». UI en `SurgeryDetailDialog`: botones **Atendida** / **Ausente** en el pie y **Quitar marca** (`xs`) junto al badge **Estado**, mismos componentes y tonos que el turno (`AttendanceControls`, `ClearAttendanceBtn`). Programar/Reprogramar deja `attendance` en `null`. Permisos nuevos: `permissions:sync` al desplegar.
- **d47 — Cirugías aparte de reservas (staff + portal own)**: tabla `surgeries`. Flujo de estados: Particular (`health_insurance_id` null, no es fila del catálogo) queda `to_schedule` y no pasa por `pending` ni `requested`. Obra social (`health_insurance_id`) nace `pending` y solo avanza `pending` → `requested` → `to_schedule` → `scheduled`. No hay rechazo, cancelación, baja ni edición de nota; sí reprogramación de una cirugía `scheduled` que no empezó (d51). Programar exige `starts_at`/`ends_at` (mínimo 30 minutos, inicio futuro, fin posterior, mismo día); el solape es de toda la institución (`a.starts_at < b.ends_at` y `b.starts_at < a.ends_at`; tocar el extremo no es solape) y no mira `availability_windows`; **sí** rechaza si el profesional de la cirugía tiene reservas que la solapan (d61). El alta (staff o portal) **no** escribe `patient_health_insurance` ni `professional_patient`. Sin `surgeries.manage`. **Staff** (`surgeries.catalog.view|create|request|approve|schedule` en `$staff`): admin y super_admin. Páginas `/admin/cirugias` (lista `section` = pending/requested/approved, calendario, programar; **sin** hijo Buscador en el grupo Cirugías). Alta modal: admin elige `professional_id` (quien «solicita»); `requested_by_user_id` = quien crea la fila; `GET /admin/cirugias/crear` JSON (`professionals`, `healthInsurances`). CTAs Marcar como solicitada / Aprobar / Programar intactos. **Portal professional** (`own.surgeries.view|create|schedule` solo; sin `own.surgeries.request|approve`; sin `surgeries.catalog.view`): páginas `/profesional/cirugias` (parity nav/UI de workflow con staff; grupo label **«Mis Cirugías»**; default `section=pending`; **3 hijos** pending/requested/approved + calendario — **sin** hijo Buscador bajo ese grupo). Alta propia = `SurgeryService::request` (CTA «Solicitar cirugía»): `professional_id` = Professional del actor (ignorar body); `requested_by_user_id` = actor; 403 sin ficha; pacientes solo `professional_patient` (sin vínculo → 422). Pending/requested RO; approved con Programar propio. **Sin calendario de cirugías** (d93): sus cirugías se ven en Mi agenda; solo el staff tiene `/admin/cirugias/calendario` (`/profesional/cirugias/calendario` da 404); mutaciones bajo `/profesional/cirugias/…` (espejo admin). Redirect post-alta: Particular → `approved`, obra → `pending`. El Buscador (turnos y cirugías, pasado y futuro) vive en el grupo nav **Buscador**: `GET /profesional/buscar/mis-turnos` (`own.agenda.view`) y `GET /profesional/buscar/mis-cirugias` (`own.surgeries.view`; ex `?section=history`). Staff: workflow `/admin/cirugias` igual **sin** hijo Buscador; búsqueda en `GET /admin/buscar/cirugias` y `GET /admin/buscar/turnos`. El post-login del admin es `/admin`, la home staff (d14/d53).

## Detalle operativo (ex cirugias.md)

Gestor de staff (`/admin/cirugias`) y portal del professional (`/profesional/cirugias`), aparte de Reservas. La demo `demo/cirugias/cirugias-diseno-v1.html` manda la UI staff, con dos deltas: el estado **Solicitada** y **Particular** que no pasa por pendiente. El portal espeja chrome/nav/headers de staff (parity); no reutiliza la demo HTML.

La entidad es `Professional` (tabla `professionals`, rol `professional`, FK `professional_id`). No existe Doctor ni el rol `doctor`.

### Cobertura (se decide en el alta)

El CTA **Solicitar cirugía** abre un modal sobre la lista. No navega. `GET /admin/cirugias/crear` responde JSON (`professionals`, `healthInsurances`), sin página Inertia. Éxito redirige a la sección que corresponda y cierra el modal. Volver / Escape / click afuera cierran. Error de validación deja el modal abierto.

Formulario: paciente, obra social, profesional, nota. Sin horario.

- Obra social = `health_insurance_id` de `health_insurances`. El select arranca en la obra actual del paciente (`patients.health_insurance_id`, d86) y se puede cambiar a otra obra o a Particular. Guardar la cirugía no escribe `patient_health_insurance`.
- Particular = `health_insurance_id` null. No es fila del catálogo.
- Particular → `to_schedule`. Redirect a `section=approved`.
- Obra social → `pending`. Redirect a `section=pending`.

### Estados (solo hacia adelante)

| UI | Código | Label |
|---|---|---|
| Pendiente | `pending` | Pendiente de aprobación |
| Solicitada | `requested` | Solicitada |
| A programar | `to_schedule` | A programar |
| Programada | `scheduled` | Programada |

- `pending` → `requested`. Solo con `health_insurance_id` no null. Botón «Marcar como solicitada». No hay llamada a la obra social.
- `requested` → `to_schedule`. Botón «Aprobar». El confirm dice que pasa a «A programar» y sigue sin horario. `starts_at` y `ends_at` siguen null.
- `to_schedule` → `scheduled`. Botón «Programar». Exige `starts_at` y `ends_at`.
- Prohibido aprobar desde `pending`. Prohibido programar desde `pending` o `requested`.
- No hay rechazo, cancelación, baja, edición de nota ni reprogramación.

### Actores

Dos brazos en `Permission::forRole`. No hay `surgeries.manage`. No hay `own.surgeries.request` ni `own.surgeries.approve`. Patient solo tiene `own.patient_surgeries.view` (d83): lee sus cirugías en `/paciente/buscar/mis-cirugias`, sin acciones de workflow; las programadas también aparecen en su agenda de Mis turnos (d85).

**Staff** (`$staff`: admin y super_admin) — catálogo institucional:

- `surgeries.catalog.view`
- `surgeries.create`
- `surgeries.request`
- `surgeries.approve`
- `surgeries.schedule`

En alta staff: `professional_id` obligatorio (el admin lo elige; es quien «solicita»); `requested_by_user_id` = user que crea la fila. No se escribe `professional_patient` ni `patient_health_insurance`.

**Professional** (portal propio) — solo `own.surgeries.*`:

- `own.surgeries.view`
- `own.surgeries.create`
- `own.surgeries.schedule`

Sin `surgeries.catalog.view` ni `surgeries.create|request|approve|schedule` en el rol professional. El professional **nunca** marca solicitada, aprueba, rechaza, cancela, edita nota ni reprograma.

En alta portal («Solicitar cirugía» = `SurgeryService::request`, no `markRequested`): `professional_id` = Professional del actor (ignorar body); `requested_by_user_id` = actor; 403 sin ficha professional. Pacientes solo del pivote `professional_patient`; sin vínculo → 422; el alta **no** escribe pivote ni `patient_health_insurance`. Pending y requested son solo lectura; approved permite Programar; historial RO.

### Calendario

Un solo recurso. Solape si `a.starts_at < b.ends_at` y `b.starts_at < a.ends_at`, en toda la institución, sin mirar el profesional. Tocar el extremo no es solape. No consulta `availability_windows`, `appointments` ni `slot_duration_minutes`. No hay `surgery_windows`.

Ayuda visual 07:00–21:00; si una programada cae afuera, la línea se estira. Duración mínima 30 minutos. Inicio en Time24, step 5; duración en horas (d82), el fin se calcula. Mismo día. Inicio futuro en hora de pared (`APP_TIMEZONE=America/Argentina/Buenos_Aires`, sin sufijo Z).

Programar abre el calendario (no un modal), día = mañana, primer hueco o 09:00–10:00, días pasados deshabilitados. Vista previa verde si libre, roja si solapa. Cancelar vuelve a la lista con el detalle abierto. Guardar en transacción con `lockForUpdate` de las `scheduled` de ese día. Choque → 422.

Pantalla: componente `Agenda` (d64): « [fecha ▾] », tira de 7 días y la línea del día; entra con hoy seleccionado. La vista calendario sin programar también muestra días pasados. Tonos: 0 sin cirugías, 1–2 con cirugías, ≥3 «3 o más».

### Lista (staff)

Padre «Cirugías» en `staffNav`, después de Reservas. Grupo: `href` → `/admin/cirugias/calendario`. Hijos, todos con `surgeries.catalog.view` y contador:

- Pendientes → `pending`. Cirugías de obra social que todavía no se solicitaron a la obra social. `id` descendente.
- Solicitadas → `requested`. Enviadas a la obra social; la respuesta se carga a mano. `id` descendente.
- Aprobadas → `to_schedule`, o `scheduled` con `ends_at > now`. Primero las a programar; separador «Programadas» solo si hay alguna; después por `starts_at`.
- Historial → `scheduled` con `ends_at <= now`, `starts_at` descendente.

`GET /admin/cirugias?section=pending|requested|approved|history`. Default `pending`. Cambiar de sección limpia filtros. `isActiveRoute` compara el path y no el query; los hijos comparan `section`.

Header lista: actions outline **Calendario** → `/admin/cirugias/calendario?from={section}` + CTA **Solicitar cirugía** (`surgeries.create`). Header calendario (sin programar): CTA **Solicitar cirugía**.

Filtros con el modal (no el panel inline de la demo). Primario = nombre o DNI. Modal: especialidad (`whereHas` professional.specialties), profesional, obra social. Estado (A programar | Programada | Todos) solo en `approved`. Particular en el filtro = `whereNull('health_insurance_id')`.

Contadores = totales de la sección. `surgeryNavCounts` global si el user tiene `surgeries.catalog.view`.

### Portal professional (`/profesional/cirugias`)

Parity de nav/UI con staff: mismo patrón de grupo + 4 hijos + counts + headers/chrome/botones. **Única diferencia de copy del grupo:** label **«Mis Cirugías»** (no «Cirugías»). Paths bajo `/profesional/cirugias…`. `groupForPath` / active state reconocen el prefijo portal. Agenda de turnos sigue en `/profesional/agenda` (fuera de este recurso).

Grupo en `portalNav`: `label: 'Mis Cirugías'`, `permission: own.surgeries.view`, sin `href` (solo acordeón, sin link ni «Calendario» en sidebar ni en el menú mobile, d93), mismos 4 hijos (Pendientes / Solicitadas / Aprobadas / Historial) con `?section=` y counts scoped a `professional_id` del actor vía la misma prop `surgeryNavCounts` cuando tiene `own.surgeries.view` (patient sigue `null`; staff global con `catalog.view`).

`GET /profesional/cirugias?section=pending|requested|approved|history`. Default `pending`. Redirect post-alta: Particular → `approved`; obra social → `pending`.

Header lista: outline **Calendario** solo en staff (`/admin/cirugias/calendario?from={section}`; el profesional no lo tiene, d93) + CTA **Solicitar cirugía** (`own.surgeries.create`). Header calendario: **Solicitar cirugía**. Alta modal: sin selector de profesional (fijado al actor); JSON create sin listar professionals ajenos. Pacientes del create: solo vinculados.

Secciones UI: pending RO, requested RO (sin Marcar como solicitada / Aprobar), approved con **Programar** (`own.surgeries.schedule` + ownership), history RO. CTAs staff de solicitar/aprobar intactos en `/admin/cirugias`.

### Rutas

Staff:

- `GET /admin/cirugias`
- `GET /admin/cirugias/crear` JSON del modal (`surgeries.create`)
- `POST /admin/cirugias`
- `GET /admin/cirugias/pacientes?q=` JSON (`surgeries.create`)
- `POST /admin/cirugias/{surgery}/solicitar`
- `POST /admin/cirugias/{surgery}/aprobar`
- `GET /admin/cirugias/calendario`
- `GET /admin/cirugias/{surgery}/programar`
- `POST /admin/cirugias/{surgery}/programar`

Portal (GET Inertia en español; mutaciones bajo el mismo prefijo `/profesional/cirugias/…`, espejo admin — excepción D9 alineada a este recurso; no reusar POST `/admin/cirugias`):

- `GET /profesional/cirugias`
- `GET /profesional/cirugias/crear` JSON del modal (`own.surgeries.create`)
- `POST /profesional/cirugias`
- `GET /profesional/cirugias/pacientes?q=` JSON (`own.surgeries.create`)
- `GET /profesional/cirugias/{surgery}/programar`
- `POST /profesional/cirugias/{surgery}/programar`

Sin rutas portal de solicitar/aprobar. Transición inválida → 422. Sin permiso → 403. Staff endpoints siguen 403 para patient/professional. El post-login del admin sigue en `/admin/reservas`.

### Columnas `surgeries`

`patient_id` (restrict), `professional_id` (restrict, not null), `health_insurance_id` (nullable, restrict), `requested_by_user_id` (restrict, not null), `status`, `process` (string, nullable en DB, obligatorio al crear, d108), `codes` (json, nullable, d108), `note` (text, nullable desde d108), `starts_at` / `ends_at` (nullable; not null solo si `scheduled`; `ends_at` posterior a `starts_at`), timestamps, índice `(status, starts_at)`. Sin `unique(professional_id, starts_at)`.

**Sidebar admin (d93):** «Cirugías» ya no es un link al calendario: es solo un acordeón (como «Buscador») con hijos Calendario (`/admin/cirugias/calendario`), Pendientes, Solicitadas y Aprobadas.
