# Páginas, navegación y vistas por rol

Qué página existe, qué muestra y cómo se compone. Las reglas visuales genéricas (tokens, botones, layout) están en [../frontend/](../frontend/).

## Decisiones

- **d14 — Redirección post-login (reemplaza el d14 de DESIGN.md)**: quien tiene `portal.home` y rol `patient` → `#page-home` (`GET /paciente`); quien tiene `portal.home` y rol `professional` → `#page-home` (`GET /profesional`); quien no (`admin`, `super_admin`) → `GET /admin`, que renderiza la **home staff** (`Admin/Home`, d53; antes redirigía a `/admin/cirugias/calendario`). `GET /` y `GET /home` autenticados redirigen a esa home de rol. **No** redirigir a `/paciente/profesionales` ni a `/profesional/agenda`. No inventar un permiso inverso tipo `staff.skip-home`. `/admin/reservas` es solo redirect de compat → `/admin/buscar/turnos` (no lista viva). Nav staff (orden): Cirugías → Profesionales → Pacientes → Buscador; abajo, separados con título **Administración**: Administradores + Configuración.
- **d15 — Vista calendario**: **Mi agenda** (professional), **Mis turnos** en modo Mensual (paciente; **reemplazado por d65**) y **horarios de un professional** muestran calendario mensual a la izquierda y detalle del día en el **panel derecho** (sin modal). En **Mis turnos** modo Mensual el panel del día es una timeline de las reservas de ese día (profesional y especialidad; sin franjas ni huecos); si no hay día elegido porque no hay reservas futuras, el texto es «No tenés turnos próximos.». En la agenda professional, si no hay día elegido: “Turnos de hoy”. En **Mis turnos**, los días anteriores a hoy (zona institucional) están **deshabilitados** (d33). Tonos del cal professional: sin franja / hay huecos libres / todos los huecos de ese día están reservados.
- **d19 — Turnos próximos (ajustado por la demo)**: en el **home** de portal se listan hasta **3** **reservas** de la semana en curso, no los 5 de DESIGN.md. En `#page-slots`, sin día elegido, el panel lista los **5 días** próximos con al menos un hueco calculado libre (no es una lista de horarios; no hay toggle Lista/Calendario ahí). En el wizard paso Horario **lista** (GET `/paciente/reserva` **sin** `date`), hasta **12 días** con **un** hueco ofertado por día civil (d39). Con `date` (calendario), el panel de ese día muestra ese único hueco. Lista y cal **no divergen** en qué hueco existe. En **Mis turnos** ya no hay modo Lista: las reservas futuras se ven en Semanal y en Mensual (d28). Las pasadas van a **Historial de turnos** (d33).
- **d23 — Entrada de producto**: pantalla de login Fortify → `#page-home` del rol (paciente o professional). El login demo (tres botones de rol) **no** se copia. No hay atajo “entrar como admin”; admin entra con email + password si tiene el rol.
- **d28 — Semanal / Mensual y Lista / Calendario**: ~~**Mis turnos** arranca en Semanal; toggle a Mensual (estado local de ViewSwitch; no manda `mode`).~~ (Mis turnos: **reemplazado por d65**.) El wizard Horario arranca en Lista; toggle a Calendario.
- **d29 — Feedback**: toasts flotantes + modal de página para confirmar (cancelar reserva / borrar franja). **No** “silent success” de `design.md`. **Todo modal** (`ConfirmDialog`) cierra con **Cerrar** (`CloseBtn`, ícono X) **siempre arriba a la derecha**; no existe **Volver** en modales. Escape y click afuera también cierran. El pie (`DialogActions`) lleva solo acciones (la principal/peligrosa al final) y se omite si no hay ninguna. Confirmación destructiva: foco inicial en **Cerrar**.
- **d30 — Controles de hora**: `time24Html` (hora 0–23 + minutos, **step 5 min**), no `input type=time` nativo.
- **d41 — Toolbar + modal de filtros**: en listados con `Filters`/`Catalog` (Profesionales portal/admin, Pacientes, Administradores, Mis pacientes; y **resultados** del Buscador d49) la StageCard no apila todos los filtros en la banda. **Lista:** si el listado cambia de vista, **Cambiar vista** va antes del campo primario; después un solo campo primario (texto o fecha) con la lupa adentro (d54); si hay filtros avanzados, botón **Filtros**. **Filtros** abre un modal de página (chrome d29) con el formulario avanzado; la lista sigue detrás. **Aplicar** busca (primario actual + avanzados) y cierra el modal. **Cerrar** / Escape / click afuera cierran sin aplicar y descartan ediciones del modal. Sin avanzados: solo el primario (con su lupa). En el Buscador con criterio fijo (d49): el primario es **solo lectura**, no hay **Buscar**; orden = primario + **Filtros** + **Limpiar búsqueda** (danger). En las cards del catálogo, los botones de acción de una misma card comparten el ancho del más ancho.
- **d54 — Toolbar compacta y card de persona** (dueño, 2026-12-03; ajusta d22, d27, d36, d41 y §7). **Buscar**: todo campo de búsqueda usa `SearchInput` (`Components/Form/SearchInput.tsx`): lupa **dentro** del campo, a la derecha, sin rótulo visible (el nombre va en `aria-label`; el placeholder dice qué se busca). En un formulario la lupa es el botón submit y **Enter** busca; en los que filtran mientras se escribe (wizard Reservar, buscador interno de `Combobox`) la lupa es decorativa. No hay botón **Buscar** aparte en las toolbars (`Filters`). **Filtros** es un botón cuadrado de ícono al lado del campo, con un punto de acento si algún filtro aplicado no es «Todas» (`''`/`all`). Toolbar en una sola fila también en teléfono; en el Buscador con criterio fijo (d49) sigue el primario de solo lectura + Filtros + **Limpiar búsqueda** (solo ícono en teléfono). El paso de valor del hub del Buscador (fecha, doctor, etc. + **Buscar**) no es un campo de texto y conserva su CTA. **Card de persona** (`CatalogCard` estructurada: `title`, `chip`, `meta`, `actions`), dos filas: [nombre · chip] / [identificador · acciones]. Chip (`Components/Common/Chip.tsx`, pill `accent-soft` / `accent`): professional = primera especialidad + «+N» (sin chip si tiene 0); paciente = obra social o **Particular**; administrador = rol (Admin / Super admin). Identificador: professional staff = matrícula; paciente = `DNI …`; administrador = correo; portal paciente no muestra identificador. El correo del paciente sale de la card (queda en la ficha). **Más información** pasa a **Abrir ficha** (en teléfono, botón de solo ícono con `aria-label` «Abrir ficha de {nombre}»; **Asignar turno** se lee «Asignar»); los botones de una card comparten ancho desde md. Las cards del paso Profesional del wizard (d24) usan el mismo [nombre · chip] y debajo «Turno más cercano».
- **d65 — Mis turnos con el componente Agenda** (dueño, 2026-12-05: «revisar la pantalla de mis turnos del paciente. Implementemos el mismo componente agenda»). `#page-my` usa `Agenda` (d64) a todo ancho, con hoy seleccionado; reemplaza Semanal / Mensual (d28) y el panel mensual de d15 en esa pantalla. Se borra `WeekTimeline`.
- **d67 — Listados de personas: vistas Lista y Tabla** (dueño, 2026-12-06; ajusta d54). Los listados de personas (Pacientes staff, Mis pacientes, Profesionales staff y portal, Administradores) cambian de vista entre **Lista** (cards d54, por defecto) y **Tabla**; la Tabla reemplaza a **Cuadrícula** ahí (los demás catálogos siguen Cuadrícula / Lista). Tabla = `DataTable` con columnas por listado. Primera columna (si hay ficha): **Ver ficha** arriba y **Ver agenda** abajo; si quien mira no puede ver la agenda de esa persona (p. ej. professional en Mis pacientes), **Ver ficha** queda solo, de doble alto, ícono arriba y texto abajo. Columnas: Pacientes staff = ficha/agenda · Nombre · DNI · Obra social · Acciones (**Asignar turno** con `appointments.assign`: primero se elige el profesional y después `BookingDialog` en su agenda; **Solicitar cirugía** con `surgeries.create` → `RequestSurgeryModal` con el paciente fijo); las cards de Lista no cambian; Mis pacientes = ficha · Nombre · DNI · Obra social · Acciones (**Asignar turno**, **Solicitar cirugía** con `own.surgeries.create`; los candidatos a vincular, sin ficha y con **Vincular**); Profesionales staff = ficha/agenda · Nombre · Matrícula · Especialidades; Profesionales portal = ficha · Nombre · Especialidades · Acciones (**Ver turnos**); Administradores = Nombre · Correo · Rol. En teléfono no hay selector de vista (queda Lista).
- **d58 — Breadcrumbs en lugar de título + subtítulo** (dueño, 2026-12-03: «el heading de la page es demasiado repetitivo… implementar un sistema de breadcrumbs, donde el inicio sea la home. En mobile lo podríamos tener en el header, en lugar del logo y el nombre»; ajusta §9 punto 2 y d57). `PageHeader` ya no muestra título grande + subtítulo fijo: muestra la ruta **Inicio › … › Página** (`Breadcrumbs`). **Inicio** va a `/` (que redirige a la home del rol, d14). La página actual es el último paso y es el único `<h1>`. Los pasos intermedios siguen la jerarquía de la nav: links si tienen pantalla («Configuración», «Profesionales», «Mi perfil», «Cirugías» → calendario), texto plano si son un grupo sin pantalla («Buscador»). Los «‹ Volver a …» jerárquicos (Configuración, Mi perfil, Profesionales, Mis turnos) se reemplazan por la ruta; **Atrás** de los wizards (Reservar, Programar) sigue porque vuelve un paso, no un nivel. Sin subtítulos fijos («Alta de pacientes. Solo super admin.», etc.); `description` queda solo para contexto que cambia con la página (qué cirugía se programa, la especialidad elegida en Turnos disponibles). Desktop (≥ 1200px): la ruta a la izquierda, acciones a la derecha, una sola fila. Mobile (< 1200px): la ruta va en la **topbar** en lugar del logo + «San Benito» (Inicio como ícono de casa, solo el paso padre más cercano y la página, que se trunca); el h1 queda en `main` solo para lectores de pantalla y el header de página conserva solo lo visible (Atrás, steps, contexto, acciones). Las homes (sin `PageHeader`) mantienen la marca en la topbar. En teléfono (≤ 767px) el padding lateral de `main` y de `Results` baja a `--space-xs`.

## Mapa IA (páginas de portal)

Una fila por cada `#page-*` de paciente y professional. Guest y admin no usan estos ids (login Fortify; admin heredado).

La UI de la demo sigue mostrando listas de horarios; **por detrás ya no hay filas `available`**.

### Paciente

| `#page-*` | Título UI | Qué hace | Nav |
|---|---|---|---|
| `#page-home` | “Hola, {primer nombre}” / “¿Cómo podemos ayudarte hoy?” | CTAs **Reservar turno**, **Buscar profesionales**. Card **Próximos turnos** (3 reservas de la semana) + **Ver turnos** / `+`. En home el nav de ítems se oculta; el brand vuelve al home. | Brand → home |
| `#page-professionals` | Profesionales | Filtros **dentro** del recuadro (d41/d54): primario nombre con lupa; modal **Filtros** con especialidad (arranca en “Todas”). Se listan todos con ≥1 especialidad (d18). Cards: nombre, especialidades, **Abrir ficha** (perfil) y **Ver turnos**. La card **no** navega al click. | Sí |
| `#page-professional-profile` | Perfil del profesional | Modal (no página, d27). Portal paciente: `dl` de §4 + CTA **Ver turnos**. Staff: modal sobre el catálogo con **Editar**. Nav pinta **Profesionales**. | No (hijo) |
| `#page-slots` | Turnos disponibles | Cal + panel. Subtítulo “{professional} · {especialidad}. Elegí un día marcado.” (singular de la especialidad elegida, d38). Si llega `?specialty_id=` válido para ese professional, se prellena; si viene de “Todas” / perfil, hay que elegir entre `professional.specialties` antes de Reservar turno. Sin día: hasta 5 **días** con al menos un hueco (d19); no es una lista de horarios ni hay ViewSwitch. Con día: **un** hueco ofertado (el primero libre de ese día civil, d39) + **Reservar turno** → **Confirmar turno** (d45) → INSERT. Día “con turnos” si queda algún hueco calculado. Staff: agenda en su propia página `/admin/profesionales/{id}/agenda` (d62), no esta página. | No (hijo) |
| `#page-book` | Reservar turno | Una GET `/paciente/reserva`. Steps Cobertura → Especialidad → Profesional → Horario derivados de `coverage` / `specialty_id` / `professional_id` / `date` (d40). Particular = `coverage=particular`. Obra social = `coverage=health_insurance` (toggle Lista / Calendario **local**, d28; no manda `mode`). El paso Especialidad omite especialidades sin profesionales (con obra: solo las de profesionales de esa pivote). **Atrás** vuelve al paso anterior y conserva `coverage`. Paso Profesional: solo con hueco libre; marca **Turno más cercano**. Paso Horario: sin `date` = feed de hasta 12 días, **1** `SlotRow` por día (d19/d39); con `date` = panel de ese día, **1** hueco. Al volver a Lista, GET `/paciente/reserva` con `coverage` + `specialty_id` + `professional_id` **sin** `date`. Lista y cal no divergen. **Reservar turno** llama a `book` (d39) y va a `#page-my` + toast “Reservaste el turno.” extendido con la hora de pared **persistida** (d17). Chrome: siguen `SlotRow` + Reservar; hay menos filas. | Sí |
| `#page-my` | Mis turnos | Componente `Agenda` (**d65**): « [fecha ▾] », tira de 7 días (punto = día con turno) y la timeline del día (profesional y especialidad; sin franjas ni huecos). Entra con **hoy** seleccionado; días anteriores a hoy deshabilitados (los pasados están en Historial). Sin Semanal / Mensual. Click en el bloque abre un modal con fecha, hora, profesional y especialidad; **Cancelar turno** pide confirmación y hace DELETE. Header **Historial de turnos** (outline) y **Reservar turno**. | Sí |
| `#page-my-history` | Historial de turnos | Lista de reservas cuyo `starts_at` ya pasó. Sin Cancelar. Atrás → Mis turnos. Nav pinta **Mis turnos**. | No (hijo) |

### Professional

| `#page-*` | Título UI | Qué hace | Nav |
|---|---|---|---|
| `#page-home` | “Hola, {Dr./Dra. apellido}” / “Gestioná tu agenda y tus pacientes.” | CTAs agenda / Configurar horarios (`/profesional/agenda?seccion=horarios`, d63) / Mis pacientes. Próximos = 3 **reservas** de la semana. | Brand → home |
| `#page-agenda` | Mi agenda | Cal + panel en la misma `GET /profesional/agenda`. Query `panel=day\|load` (omitir = day), `date=` y `month=` (Y-m-d, opcional). El panel sigue en `date`. Cambiar de mes pide los tonos de ese mes (`month`) sin cambiar el día del panel. Panel del día: `DayTimeline` (d43, mismo componente que d42; franjas que solapan el día + reservas, contra la prop `now` del servidor; reemplaza la lista de reservas) + CTA **Cargar sobreturno**, que abre un modal sin reemplazar el panel (d44). `?panel=load` abre el modal de carga al entrar; **Cerrar** lo cierra y deja el panel en `day` sin perder `date` ni `month`. Asignar = click en un hueco de la timeline → **Confirmar turno** con día y horario fijos (d45, d46). **Cancelar turno** en una reserva (DELETE). **Cargar sobreturno** = franja corta (d16). No **Eliminar** en el hueco vacío (d12). Header **Programar horarios**. **Vigente: d59 + d62 + d63** (semana en columnas desde `lg`, día con tira de 7 días en teléfono, cirugías propias en la agenda); lo de arriba es historia. | Sí |
| `#page-patients` | Mis pacientes | Lista, vincular ≥ 2 caracteres, **Filtros** (obra social que acepta y especialidad propia, d22), tres acciones por card (d66): **Ficha** (perfil), **Asignar** → `BookingDialog` con el paciente fijo (d45; en franja «+ Asignar turno», fuera de franja «+ Asignar sobreturno») y **Solicitar** → `RequestSurgeryModal` con el paciente fijo (`own.surgeries.create`), sin salir de la página hasta confirmar. La card no navega al click. | Sí |
| `#page-patient-profile` | Perfil del paciente | Modal `PatientInfoModal` (no página, d27): `dl` de §4. **Asignar turno** sigue como acción de la card en Mis pacientes (d45). | No (hijo) |
| `#page-settings` | (embebido en Mi perfil) | Duración para **partir** franjas al calcular huecos. No modifica franjas ni reservas. Sin ítem propio en la nav. | No (hijo de Mi perfil) |

Admin: home staff `#page-admin-home` (`GET /admin`, d53); capacidades §5 y §8 (franjas para cualquier professional en la página de agenda del profesional, d32/d62; catálogo Pacientes para admin+super, d37).

---

## Chrome de los portales

Fuente visual de tokens: [`../frontend/tokens.md`](../frontend/tokens.md) (modern-minimal, blanco clínico, CTA azul filled, Inter Tight + IBM Plex Sans / Mono para horas). **No** llevar al Laravel el selector de cinco pieles ni el chip “DEMO” ni los mock-pickers.

Patrón de chrome de **portales Pruebas**:

1. **Sidebar** (wordmark + logo, nav de rol, pie nombre + rol + **Cerrar sesión**). En `#page-home` el listado de nav se oculta; el brand vuelve al home.
2. **`page-header`**: ruta **Inicio › … › Página** (d58; la página es el h1) + **steps** o contexto vivo; `header-actions`. Variante con **Atrás** (solo wizards).
3. **Recuadro** `center-stage` → `professional-results`: filtros **dentro** con toolbar + panel (d41). Mismo recuadro en catálogos admin (d36).
4. **`agenda`**: `cal` + `panel`.
5. **`steps` / `step-pill`**: wizard paciente (3) y Programar (2).
6. **Toasts** flotantes (`ok` / `warn` / info).
7. **Confirm** de página: cancelar reserva / borrar franja (`danger`).

Calendario: D L M X J V S. Paciente: Sin turnos / Con turnos (días con hueco libre o con reserva, según la pantalla). Professional: Sin turnos / Con turnos libres / Sin turnos libres.

Mobile (&lt; 1200px): topbar con la ruta de la página (marca solo en las homes, d58) + **barra inferior** (Inicio + destinos diarios por rol + «Más» con el resto del mapa y la cuenta; ver [../frontend/layout.md](../frontend/layout.md) «Mobile chrome»). Desktop (≥ 1200px): sidebar. CTA: verbo primero.

---

## Uso de UI por página (ex design.md)

Las reglas genéricas de componentes están en [../frontend/](../frontend/). Acá, qué usa cada página del producto.

**Audiencia / uso (locked):** pacientes, profesionales, admins, super admins. Uso principal: ver agenda / turnos. Dirección: UI clínica mínima — papel blanco, botones azules filled. Piel única «Clínico».

**Marca:** wordmark de dos líneas «Sanatorio integral» (ink-2) / «San Benito» (ink 700). En la topbar mobile de las homes: logo chico + «San Benito».

**Botones:**

- Primario (`.btn`), la única acción de avance de la región: Logear (paciente), Reservar, Buscar, Continuar, Crear turno, Guardar, Confirmar, Vincular, Ir a mi agenda, header “Programar horarios” / “Reservar turno”. Verbo primero: “Ver agenda”, “Reservar”, “Crear horario”, “Continuar”, “Buscar”.
- Outline: roles alternativos en login, Cerrar sesión, mes ‹ ›, Quitar / Cancelar (no destructivo), Reset, Agregar franja, CTAs secundarios del home.
- Danger: el «Cancelar» del paciente sobre un turno reservado y el OK de un confirm `danger: true`. El «Eliminar» / «Cancelar turno» del profesional en la demo todavía usa outline: preferir danger cuando la acción borra una reserva.
- View switcher Lista / Calendario: wizard paso Horario.
- Home stacked CTAs: la fila secundaria (profesional) es una grilla de 2 o 3 columnas outline.
- Login role stack: Patient = primario. Doctor y admin = outline. Columna full-width, alto `--control-h`.
- Wizard footer: «Continuar >» (`book-next-btn`). Flujos de calendario en teléfono que usan `CalendarDayLayout`: Book cal / Slots. Agenda (teléfono), Mis turnos, Cirugías › Calendario y los modales de agenda, asignar y reprogramar usan `Agenda` (d64).

**Diálogos `workspace`** (pantalla completa en teléfono): agenda, sobreturno, booking.

**Calendario:** `tone-has` = días con reservas («Has bookings»). El nombre accesible de cada día suma su marca del sanatorio (día cerrado, d48). Programar «Días» es el modo pintura de días; Programar «Horario» es el pintado de la `DayTimeline` (form «Desde / Hasta + Agregar franja» en touch).

**Barra inferior mobile (Inicio + destinos diarios + «Más»)** (dueño, 2026-12-05):

- Paciente: Inicio · Reservar · Mis turnos · Más
- Profesional: Inicio · Agenda · Pacientes · Más
- Staff (admin y super admin): Inicio · Cirugías · Pacientes · Profesionales · Más

Inicio va siempre a la izquierda, sin texto: círculo blanco que sobresale de la barra. «Más» agrupa el resto como el sidebar (hijos de Cirugías con contadores, Buscador, Administración) + bloque de cuenta, y se abre deslizándose desde abajo.

**Cards de persona y toolbars:** ver d54 (toolbar compacta y card de persona) y d41 arriba.

### Booking (un flujo, todos los roles — d45)

Every reservation ends in **Confirmar turno** (`BookingConfirmDialog`, kind `info`: bottom sheet on phone, centered from md). Body: summary card (`dl`, `bg-paper-2`, label column `text-ink-2`, value `font-medium`; day capitalized), then only what is missing — Especialidad (Combobox) and/or Paciente (`PatientPicker`) — and **Cobertura** when the patient has an obra social and the wizard didn't fix it (d40): two radio cards in a 2-col grid (**Particular** | {obra}), checked card `border-accent bg-accent-soft`, focus-visible ring; the obra is preselected when the professional accepts it, otherwise disabled (`opacity-60`) with a Hint «{professional} no atiende {obra}: el turno queda como Particular.». Coverage fixed upstream shows as a summary row «Cobertura». Detalle del turno shows «Cobertura: {obra} | Particular». One primary action at the bottom, icon + verb by context: **Reservar turno** (patient), **Asignar turno**, **Cargar sobreturno** (outside a window; title «Confirmar sobreturno»). Pending = disabled + «Guardando…»; errors inline under the fields (`aria-live`), dialog stays open. Never book on a single tap.

`PatientPicker`: search input (`type=search`, «Nombre o DNI») + status line (`aria-live`: «Buscando…», «N pacientes.», «Sin resultados.») + result list (bordered, rows ≥`--control-h`, name + mono DNI, max ~15rem scroll). Picked patient collapses to one row with outline **Cambiar**.

`BookingDialog` (workspace): calendar on top, `DayTimeline` of the chosen day below; tap a dashed free slot → Confirmar stacked on top. Same component for the professional and staff; the server payload (`slot-options`) decides what is offered.
