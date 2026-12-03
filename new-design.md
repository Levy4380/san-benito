# new-design.md — san-benito (constitución de producto v1)

Constitución de producto v1.

Este archivo es la **única fuente de verdad de producto**. `DESIGN.md` (slots `available` pre-creados) se retiró: contradecía el modelo de franjas. Quien implemente debe seguir **este** documento. Si algo no está acá, **no se inventa: se pregunta** (§12). Visual: [`design.md`](design.md).

El producto usa **Fortify** (`routes/auth.php`): email + contraseña. No hay atajo de login por rol sin password.

**Modelo de disponibilidad (dueño, 2026-09-09):** no hay fila de “turno disponible”. El professional (o el admin, para cualquier professional) persiste **franjas de trabajo**. Los huecos de 20 min (u otra duración) se **calculan** al leer. Recién al reservar o asignar se inserta `appointments`.

---

## 1. Alcance de la v1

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

---

## 2. Registro de decisiones

Decisiones ya tomadas. **No reabrir** D1, D2, D8, D10. D9 tiene la excepción de paths de abajo.

- **D1 — Single-tenant**: una sola institución. Sin teams ni scoping por tenant.
- **D2 — Patrón de datos: Services + Eloquent directo.** No hay capa Repository.
  Reglas duras: (a) los controllers **nunca** hacen queries ni contienen lógica — solo
  reciben el request validado, llaman a un service y devuelven una respuesta Inertia;
  (b) toda query reutilizable se encapsula como **scope de Eloquent** en el modelo.
- **D3 — Disponibilidad manual por franjas**: el professional carga a mano **bloques de trabajo** (fechas concretas × rangos horario). No hay agenda recurrente ni rrule. **No** se insertan turnos vacíos.
- **D4 — Especialidades catalogadas**: tabla `specialties`, relación N:N con `professionals` vía pivote `professional_specialty`. No es texto libre. El **alta** de professional exige al menos una especialidad. Después, el catálogo (d34) puede dejar a un professional en cero (borrar la especialidad o destildarlo en el edit).
- **D5 — Cancelación**: pueden cancelar el paciente (sus turnos), el professional (turnos de su agenda) y admin/super admin (cualquiera). **Sin límite horario**: se puede cancelar hasta el horario de inicio del turno.
- **D6 — Al cancelar se borra la reserva**: hard delete de la fila en `appointments`. La **franja sigue**; ese horario vuelve a ofrecerse al calcular huecos. Sin historial de **cancelaciones** en v1 (aceptado). Las reservas cuyo horario ya pasó siguen en `appointments` y se listan en **Historial de turnos** del paciente (d33) y en el **Buscador** staff/professional (d49). **Reemplaza** el D6 de `DESIGN.md` (reabrir `status = available`).
- **D7 — Estados de la reserva** (reemplaza «sin estado `completed`»). `appointments` **solo** guarda reservas: no hay enum `available` / `booked`. El estado visible (`Appointment::status`, appended; `App\Enums\AppointmentStatus`) es: **Programado** (`scheduled`) hasta `starts_at + 24 h` (margen para atrasos del mismo día), después **Pasado** (`past`); una marca explícita en `appointments.attendance` (`App\Enums\AppointmentAttendance`: `attended` → **Atendido**, `absent` → **Ausente**) gana sobre ambos. Solo se marca un turno que ya comenzó (`starts_at <= now`); se puede pasar de una marca a otra o quitarla (`null` → vuelve al estado calculado). Marcan staff (cualquiera) y el professional de esa agenda. `PATCH /appointments/{appointment}/attendance` (`attendance`: `attended` \| `absent` \| `null`), vuelve con `back()` + toast «El turno quedó como {estado}.». UI: badge **Estado** en el modal **Detalle del turno** (`AppointmentDetailDialog`, único para listas y timelines, d50); con permiso y turno comenzado, botones **Atendido** / **Ausente** en el pie (`DialogActions`, junto a **Ver paciente**), Atendido con tono verde suave y Ausente rojo suave (más intenso al hover); **Quitar marca** chico (`xs`) junto al badge **Estado**, solo si hay marca. El paciente solo ve el badge. Cancelar (D5/D6) no cambia. El historial del paciente (d33) sigue cortando por `starts_at <= now` (un turno de hoy ya comenzado aparece ahí como Programado hasta cumplir las 24 h).
- **D8 — Sin mails** en v1. El contenedor `queue` existe por paridad de stack pero no hay jobs; no crear Mailables ni Notifications.
- **D9 — Idioma**: código, tablas, nombres de ruta, nombres de archivo y paths de acción en **inglés**; textos visibles de UI en **español**. Excepción: el path de un GET que renderiza Inertia va en **español**. El prefijo de staff queda **`admin`**, corto, nunca `administracion`. Las acciones (`POST` / `PATCH` / `PUT` / `DELETE` y los GET que responden JSON) viven en la raíz, en inglés, sin prefijo `/paciente`, `/profesional` ni `/admin`. Los **nombres** de ruta siguen el rol en inglés aunque el path esté en español: `patient.*` (`/paciente/...`), `professional.*` (`/profesional/...`), `admin.*` **solo** para paths bajo `/admin`; las acciones en la raíz no llevan prefijo de rol (`professionals.windows.program`, `appointments.store`). Toda ruta tiene nombre único (las redirecciones legadas también, para que `route:cache` funcione). La autorización nunca depende del nombre ni del path de la ruta: se decide por capability (D10); en las requests staff-o-propio, una ruta con `{professional}` acepta el permiso staff o el propio si ese professional es el actor, y una sin `{professional}` actúa sobre la agenda del actor (`AuthorizesStaffOrOwn`).
- **D10 — Roles y entidades separados** (modelo mixto): las entidades `Professional`/`Patient` guardan datos de dominio. Los services los mantienen consistentes (crear Professional o Patient **con cuenta** ⇒ `assignRole` en ese user; una ficha Professional o Patient sin cuenta no crea `users` ni asigna rol, d55). El **rol** es un paquete de permisos asignable a un usuario (v1: un rol por alta, d37). El **permiso** define el alcance (zona + own vs any). Árbol: ¿es una capacidad/zona? → `can('permiso')` / middleware `permission:`. ¿este user es el tipo professional/patient/admin? → `hasRole` (crear entidad, chrome Patient/Home vs Professional/Home). Prohibido tratar `$user->professional` (o `patient`) como prueba de capacidad. Prohibido un user sin password o sin rol para simular una ficha sin cuenta.
- **D21 — Relación professional–paciente explícita**: tabla pivote `professional_patient` (`unique(professional_id, patient_id)`), independiente de `appointments`. Nace al **reservar** (paciente), al **asignar** (professional) y por **alta manual** (professional / admin). Idempotente: `firstOrCreate`. **No se borra en v1** (cancelar un turno no toca la pivote ni las franjas).
- **D31 — Huecos calculados, reserva persistida**: la UI puede mostrar “14:00 — 14:20” como turno. Eso es `franja ÷ slot_duration_minutes` menos reservas. Persistencia: `availability_windows` al programar; `appointments` **solo** al book/assign.

Decisiones menores (vetables por el dueño):

- **d11 — Validación**: una **franja** exige `ends_at > starts_at`, no solapar otra franja del mismo professional, y ser lo bastante larga como para al menos un hueco (`>= slot_duration_minutes`). Una **reserva** exige futuro, `ends_at = starts_at + slot_duration_minutes`, alineación al inicio de una franja (n × duración), caber en esa franja, no solapar otra reserva del mismo professional. Constraint `unique(professional_id, starts_at)` en `appointments`.
- **d12 — Borrado**: no existe “eliminar horario disponible” como fila. Ese CTA de la demo era del modelo viejo (borrar un `available` que nadie reservó). En v1: se **borra o no se carga la franja**. Una reserva no se “elimina” por ese camino: se **cancela** (D6). Si la franja a borrar todavía tiene reservas futuras → **no borrar** (error); primero cancelar esas reservas, o preguntar al dueño si se permite borrar franja con reservas (hoy: no).
- **d13 — Registro de paciente**: campos requeridos `name`, `email`, `password`, `dni`, `birth_date`; opcionales `phone`, `health_insurance`. `POST /register` hace `Auth::login` y dispara `Registered`. Árbol: (1) si ya existe `users.email` → 422, sin merge contra professional, admin, super_admin ni paciente que ya tiene cuenta; (2) si no hay user con ese mail y existe `patients.email` con `user_id` null → **attach**: se crea el User (`name`, `email`, `phone`, `password` del formulario), `assignRole('patient')` y se setea `patients.user_id` del **mismo** `patients.id` (no se mueven `appointments`, `professional_patient` ni `patient_health_insurance`); si `dni` o `birth_date` del formulario difieren de la ficha → 422 y cero escrituras; `name` y `phone` del formulario pisan `patients` y `users`; la obra de la ficha no se toca aunque el formulario mande otra; (3) si no hay user ni ficha con ese mail → alta actual (user + patient + rol `patient`). La llave de match es solo el email en minúsculas (no el DNI). `/register` sigue activo.
- **d14 — Redirección post-login (reemplaza el d14 de DESIGN.md)**: quien tiene `portal.home` y rol `patient` → `#page-home` (`GET /paciente`); quien tiene `portal.home` y rol `professional` → `#page-home` (`GET /profesional`); quien no (`admin`, `super_admin`) → `GET /admin`, que renderiza la **home staff** (`Admin/Home`, d53; antes redirigía a `/admin/cirugias/calendario`). `GET /` y `GET /home` autenticados redirigen a esa home de rol. **No** redirigir a `/paciente/profesionales` ni a `/profesional/agenda`. No inventar un permiso inverso tipo `staff.skip-home`. `/admin/reservas` es solo redirect de compat → `/admin/buscar/turnos` (no lista viva). Nav staff (orden): Cirugías → Profesionales → Pacientes → Buscador; abajo, separados con título **Administración**: Administradores + Configuración.
- **d15 — Vista calendario**: **Mi agenda** (professional), **Mis turnos** en modo Mensual (paciente) y **horarios de un professional** muestran calendario mensual a la izquierda y detalle del día en el **panel derecho** (sin modal). En **Mis turnos** modo Mensual el panel del día es una timeline de las reservas de ese día (profesional y especialidad; sin franjas ni huecos); si no hay día elegido porque no hay reservas futuras, el texto es «No tenés turnos próximos.». En la agenda professional, si no hay día elegido: “Turnos de hoy”. En **Mis turnos**, los días anteriores a hoy (zona institucional) están **deshabilitados** (d33). Tonos del cal professional: sin franja / hay huecos libres / todos los huecos de ese día están reservados.
- **d16 — Cargar un bloque corto (classic)**: en **Mi agenda**, CTA **Cargar sobreturno** abre un modal de página (d44; `DayTimeline` del día con bloques «+ Sobreturno» fuera de franja, sin lista de franjas: esa lista vive en el panel del día, d54). Query `panel` ∈ {`day`, `load`}; omitir `panel` (o cualquier otro valor) = `day`; omitir `date` = hoy. `panel=load` en la URL solo abre el modal al cargar la página; los CTAs abren el modal sin GET. El horario se elige en la línea (grilla `slot_duration_minutes` desde la apertura del sanatorio, solo futuro, sin solapar franjas ni reservas). El servidor persiste una **franja** de `[starts_at, starts_at + slot_duration_minutes)`. No inserta `appointments`. No hay selector de hora suelto ni botón **Cargar**. El range-en-el-día del panel de agenda de `DESIGN.md` no aplica: las franjas largas van a **Programar horarios** (d25).
- **d17 — Zona horaria**: `APP_TIMEZONE=America/Argentina/Buenos_Aires`. `starts_at`/`ends_at` son hora de pared de la institución. Serializar sin sufijo `Z`; el frontend formatea sin convertir a UTC del navegador.
- **d18 — Búsqueda de profesionales**: en `#page-professionals` se filtra por **especialidad** (incluye opción “Todas”, **predeterminada**) y/o **nombre**. Sin especialidad concreta (vacío o `all`) se listan **todos** los profesionales **con al menos una especialidad**. Un professional en cero (d34) **no** aparece ahí. Mismo default “Todas” en `/admin/profesionales` (d36), que **sí** lista los de cero. El wizard Reservar (d24) sigue pidiendo elegir especialidad en el primer paso.
- **d19 — Turnos próximos (ajustado por la demo)**: en el **home** de portal se listan hasta **3** **reservas** de la semana en curso, no los 5 de DESIGN.md. En `#page-slots`, sin día elegido, el panel lista los **5 días** próximos con al menos un hueco calculado libre (no es una lista de horarios; no hay toggle Lista/Calendario ahí). En el wizard paso Horario **lista** (GET `/paciente/reserva` **sin** `date`), hasta **12 días** con **un** hueco ofertado por día civil (d39). Con `date` (calendario), el panel de ese día muestra ese único hueco. Lista y cal **no divergen** en qué hueco existe. En **Mis turnos** ya no hay modo Lista: las reservas futuras se ven en Semanal y en Mensual (d28). Las pasadas van a **Historial de turnos** (d33).
- **d20 — Duración de turno por professional**: `slot_duration_minutes` (default **20**, rango **5–120**). Se configura en **Mi perfil** (`GET /settings/profile`, bloque agenda; `own.agenda.settings.update`). Cambiar la duración **no** muta franjas ni reservas ya guardadas. Se usa al **calcular** huecos (y al crear el bloque corto d16). Un hueco que solape una reserva existente no se ofrece. `GET /profesional/configuracion/agenda` es redirect compat → `/settings/profile`.
- **d21 — Alta manual del vínculo**: el professional solo vincula pacientes **a sí mismo**; admin/super_admin puede vincular **cualquier paciente a cualquier professional**. Búsqueda por nombre, DNI o correo (`patients.name`, `patients.dni`, `patients.email`), incluidas las fichas con `user_id` null; **mínimo 2 caracteres**. Par duplicado: idempotente.
- **d22 — Mis pacientes (UI)**: cards con **nombre, DNI y obra social** (el nombre de la obra, o **Particular** si no hay fila). Debajo de esos datos, los CTAs **Abrir ficha** (perfil) y **Asignar turno**. La card **no** navega al click. Vacío: “Todavía no tenés pacientes vinculados.” Toolbar d41/d54: primario nombre, DNI o correo (lupa adentro, Enter busca); **Filtros** con obra social y especialidad (ambas “Todas”, **predeterminadas**). La obra social lista solo las que ese professional acepta. La especialidad lista solo las suyas. Obra social deja pacientes (vinculados y candidatos) cuya obra es esa. Especialidad deja los que tienen al menos un turno con **este** professional en esa especialidad. Un id que no es de su catálogo no coincide con nadie. Sin esos filtros se listan todos los vinculados; la búsqueda de no vinculados sigue pidiendo ≥ 2 caracteres.
- **d23 — Entrada de producto**: pantalla de login Fortify → `#page-home` del rol (paciente o professional). El login demo (tres botones de rol) **no** se copia. No hay atajo “entrar como admin”; admin entra con email + password si tiene el rol.
- **d24 — Wizard Reservar turno**: tres pasos **Especialidad → Profesional → Horario**. El paso Especialidad lista solo especialidades **con al menos un professional** (una en cero por d34 no aparece). En Profesional y Horario, **Atrás** en el header vuelve al paso anterior (igual que Programar): Horario → Profesional (conserva `specialty_id`); Profesional → Especialidad. En el paso Profesional solo aparecen profesionales con **al menos un hueco calculado libre** (horizonte 60 días, mismas reglas que d11); sin hueco → no se listan. Se marca **Turno más cercano** al de primer hueco más próximo; esa card va primero. Si ninguno tiene hueco, lista vacía. El paso Horario tiene toggle Lista / Calendario **local** (d28; no manda `mode`). Oferta de horario: d39. Reservar **inserta** la cita (no hace UPDATE de un slot) con `specialty_id` = la especialidad del paso 1 (d38).
- **d25 — Programar horarios (N×M)**: wizard **Cuándo → Horario**. El professional pinta N días y carga M franjas (inicio/fin). En Horario, las M franjas también se **pintan** sobre una `DayTimeline` (misma escala `slot_duration_minutes`, sin reservas ni sombreado de pasado): arrastrar en zona libre agrega (se une con las que toca o solapa; mínimo = un turno), arrastrar desde dentro de una franja borra ese tramo (restos menores a un turno se descartan). Inicio/fin + **Agregar franja** y la lista con **Quitar** siguen como alternativa. El servidor persiste **N × M filas** en `availability_windows` (cada par día + rango), **all-or-nothing**, sin generar `appointments`. Checkbox **Bloquear fines de semana**. Un día cerrado del sanatorio (d48) tampoco se pinta, y una franja fuera del horario de apertura se rechaza. En Cuándo, un día con al menos una franja o un turno queda **bloqueado** (no se pinta); solo se eligen días sin franjas. Para cambiar un día ya cargado se usa **Editar franjas** del panel del día (d54). Cambiar de mes hace GET `/profesional/programar?month=` (día 1, `preserveState`) y trae tonos y días bloqueados de ese mes. En Cuándo, los días anteriores a hoy (zona institucional) están deshabilitados y no se navega a un mes ya entero pasado; el POST los rechaza. Hoy sigue siendo elegible. Si el POST incluye un día ocupado, el error nombra la fecha y los horarios ya cargados. Si dos franjas del mismo envío se pisan, el error nombra esos dos rangos y el día. Remanente incompleto **no** se guarda como hueco: se descarta al **calcular** (la franja se guarda entera). Si el rango es más corto que la duración → error al persistir. En la demo, `draftFranjas` + Listo no escriben; Laravel v1 **sí** escribe franjas. `createSlotsFromRange` actual **no cubre** este flujo.
- **d26 — Asignar (professional)**: en Mi agenda el turno se asigna tocando un hueco de la timeline (d46), que abre **Confirmar turno** (d45) con el día y el horario fijos. En Mis pacientes, el CTA **Asignar turno** abre `BookingDialog` (d45) en esa página, con el paciente preelegido. Elige un hueco **calculado** (cualquiera, no el “primero del día”), un paciente **ya vinculado** y una **especialidad** de su catálogo; **inserta** vía `assign` (`isBookableSlot` + unique; **sin** overflow d39) + `firstOrCreate` en `professional_patient`. Si tiene exactamente una especialidad, el campo no se muestra y ese id viaja en el POST. No busca no-vinculados en ese flujo.
- **d27 — Perfiles (solo modales)**: **no existen páginas individuales** de paciente ni de profesional (ni `GET /paciente/profesionales/{id}`, ni `GET /profesional/mis-pacientes/{id}`, ni `GET /admin/pacientes/{id}`: 404). La ficha es siempre un modal sobre el catálogo o el turno. **Profesional** (`#page-professional-profile`): en `/paciente/profesionales`, **Abrir ficha** abre el modal con los datos del listado + CTA **Ver turnos** (`…/horarios`). **Paciente** (`#page-patient-profile`): `PatientInfoModal` pide `GET /patients/{patient}` (JSON, único endpoint de ficha): con `patients.catalog.view` devuelve `{ patient, healthInsuranceId, healthInsurances }` y el modal edita la obra social (+ **Ver agenda** en `/admin/pacientes`); con `own.patients.view` solo `{ patient }` y solo de pacientes vinculados (403 si no). Campos demo sin schema → §4 (decisión abierta). Staff tampoco tiene página de asociación: en el catálogo `/admin/profesionales`, **Abrir ficha** abre un modal de página (chrome d29) con los datos; **Editar** de especialidades y de obras sociales abre un modal apilado sobre esa ficha (no navega). Quien tiene `specialties.manage` ve **Editar** especialidades (`PATCH /professionals/{professional}/specialties`, sync; puede quedar en 0). Quien tiene `health_insurances.manage` ve **Editar** obras (`GET /admin/profesionales/{id}/obras-sociales` solo JSON `{ healthInsurances }` + `PATCH /professionals/{professional}/health-insurances`). No existen `GET /admin/profesionales/{id}`, `…/especialidades` ni la visita Inertia de `…/obras-sociales`. El PATCH, si el referer es el listado (con o sin `?info=` / `?agenda=` / filtros), vuelve a ese listado; si no, al listado limpio.
- **d28 — Semanal / Mensual y Lista / Calendario**: **Mis turnos** arranca en Semanal; toggle a Mensual (estado local de ViewSwitch; no manda `mode`). El wizard Horario arranca en Lista; toggle a Calendario.
- **d29 — Feedback**: toasts flotantes + modal de página para confirmar (cancelar reserva / borrar franja). **No** “silent success” de `design.md`. **Todo modal** (`ConfirmDialog`) cierra con **Cerrar** (`CloseBtn`, ícono X) **siempre arriba a la derecha**; no existe **Volver** en modales. Escape y click afuera también cierran. El pie (`DialogActions`) lleva solo acciones (la principal/peligrosa al final) y se omite si no hay ninguna. Confirmación destructiva: foco inicial en **Cerrar**.
- **d30 — Controles de hora**: `time24Html` (hora 0–23 + minutos, **step 5 min**), no `input type=time` nativo.
- **d32 — Admin y franjas**: admin/super_admin pueden cargar, programar y borrar franjas **para cualquier professional** (mismo contrato N×M o bloque corto). UI staff = modal **Ver agenda** sobre `/admin/profesionales` (JSON `GET /professionals/{id}/agenda`, d42): CTA **Programar horarios** → `GET /admin/profesionales/{id}/programar` reutiliza `Professional/Program` y postea a `POST /professionals/{id}/windows/program`; Atrás y el POST exitoso vuelven a `/admin/profesionales?agenda={id}` (modal abierto). Cargar sobreturno en el modal Ver agenda (d42): mini-franja + paciente vía `POST /appointments` (d45) (crea `availability_windows` corta si el horario está fuera de franja). Borrar franja / franja corta suelta sin paciente: `POST|DELETE /professionals/{id}/windows…`. Editar las franjas de un día: sección **Franjas del día** del modal (d54). No existe `GET /admin/profesionales/{id}/horarios`. No inventar wizard admin aparte.
- **d33 — Historial de turnos (paciente)**: en **Mis turnos** modo Mensual, los días anteriores a **hoy** (zona institucional) están deshabilitados y no se navega a meses ya enteramente pasados. En modo Semanal la grilla arranca en **hoy** (zona institucional) y no muestra días pasados: una sola tabla, horas a la izquierda y un solo scroll, con 7 columnas en escritorio y 5, 4 o 2 al achicarse. Esas columnas son días abiertos del sanatorio (d48): un día cerrado no ocupa columna. No se navega hacia atrás de hoy. El header tiene **Historial de turnos** (hijo de `#page-my`) con las reservas cuyo `starts_at` ya pasó (`<= now()`), más recientes primero. Sin **Cancelar** ahí (D5: el horario de inicio ya ocurrió). No es historial de cancelaciones (D6 sigue: cancelar borra la fila).
- **d34 — Catálogo de especialidades (super_admin)**: pantalla **Especialidades** (`/admin/configuracion/especialidades`), hija de **Configuración** (`/admin/configuracion`). El hub de Configuración lista accesos agrupados con un resumen vivo (d57), sin el catálogo embebido. Lista de lectura: nombre, cantidad de profesionales, **Editar** y **Eliminar**. Crear (GET `/admin/configuracion/especialidades/crear`, d35). Editar abre `GET /admin/configuracion/especialidades/{specialty}/editar` (nombre + profesionales asociados vía checkboxes; **buscador por nombre** en el listado, filtra en cliente y no destilda los ocultos; `PATCH` con `name` y `professional_ids`, sync de la pivote; un professional puede quedar en 0). Desde el modal de ficha del professional en el catálogo, el mismo permiso asocia especialidades al revés (`PATCH` con `specialty_ids` sobre ese professional, d27; mismo buscador). Nombre único, no vacío. Eliminar borra la especialidad y las filas de `professional_specialty` (FK `cascadeOnDelete` en `specialty_id`); no borra profesionales. **Falla** si hay `appointments` (pasadas o futuras) con esa especialidad (`appointments.specialty_id` `restrictOnDelete`, d38). `admin` (sin super) no accede. UI heredada (mismo chrome que Pacientes).
- **d35 — Alta admin lista primero**: en `/admin/profesionales`, `/admin/administradores`, `/admin/pacientes` y `/admin/configuracion/especialidades` la vista inicial es la **lista**; el formulario de alta **no** está visible. En **Profesionales**, **Pacientes**, **Especialidades** y **Obras sociales** el CTA del header abre un modal de página (chrome d29) sobre esa lista; no navega. `GET /professionals/create`, `GET /patients/create`, `GET /admin/configuracion/especialidades/crear` y `GET /admin/configuracion/obras-sociales/crear` siguen y responden **JSON**, sin página Inertia: profesionales `{ specialties, healthInsurances }`; pacientes `{ healthInsurances }`; especialidades y obras sociales `[]`. El modal los pide al abrirse. Éxito (toast) **redirige** a la lista y cierra el modal. Error de validación (422) deja el modal abierto. **Cerrar** / Escape / click afuera cierran. En **Administradores** el CTA abre el mismo tipo de modal (**Crear administrador**: nombre, correo, contraseña, rol; errores inline por campo). `GET /admin/administradores/crear` queda como deep link: renderiza la lista (`Admin/Admins`, prop `creating = true`) con el modal abierto; **Cerrar** vuelve a `/admin/administradores` (replace). Éxito (toast) **redirige** a la lista. En Especialidades y Obras sociales, eliminar sigue en cada fila; el rename y los asociados van a `/editar`. En el alta de professional el listado de especialidades tiene **buscador por nombre** (filtra en cliente; no destilda los ocultos). En Pacientes el alta pide los campos de paciente.
- **d36 — Catálogos admin (chrome unificado)**: `/admin/buscar/turnos`, `/admin/buscar/cirugias`, `/admin/profesionales`, `/admin/administradores`, `/admin/pacientes`, `/admin/configuracion` y `/admin/configuracion/especialidades` usan el recuadro `center-stage` → `professional-results` (filtros **dentro**, como `#page-professionals`). **Patrón de filtros (d41)**: toolbar con un campo primario con lupa adentro (d54) (+ Filtros si hay avanzados; el botón abre un modal). En Profesionales el primario es nombre y el modal lleva especialidad (incluye “Todas”, **predeterminada**, d18); en Pacientes el primario es nombre, DNI o correo y el modal lleva obra social (incluye “Todas”, **predeterminada**); en Administradores solo el campo de texto (sin Filtros). **Sin filtros se lista todo** (excepto el Buscador: d49). Buscador de turnos y de cirugías: d49. `/admin/reservas` no es catálogo vivo: solo redirect → `/admin/buscar/turnos`. El alta de profesionales, de pacientes, de especialidades y de obras sociales es un modal sobre la lista (d35). El alta de administradores también es un modal sobre la lista (d35). Card de professional en `/admin/profesionales`: CTA **Abrir ficha** abre un modal de página (chrome d29) con la ficha (nombre, especialidades, matrícula). **Asociar especialidad** y **Asociar obra social** siguen yendo a su GET si hay permiso. CTA **Ver agenda** abre un modal con calendario mensual y timeline del día (mismos datos que d42). **Layout del modal** (`AgendaDialog`, profesional o paciente; dueño, 2026-12-03): la fecha aparece **una sola vez**, en una barra «‹ {fecha} ›» (día anterior / siguiente); sin subtítulo con la fecha ni título «Agenda del …» sobre el día, sin card extra alrededor. Debajo, **solo la timeline del día**. Debajo de la timeline, dos botones lado a lado: **Editar franjas** y **Programar horarios** (`availability.program`). md+: calendario a la izquierda y barra + timeline + botones a la derecha. Teléfono: barra + timeline + botones; el botón de la fecha despliega el calendario entre la barra y la timeline, y elegir un día lo pliega; sin paso «‹ Calendario» ni salto automático. En el modal del profesional todo el día se gestiona desde la timeline: las franjas se ven como bandas; con `appointments.assign`, un hueco libre dentro de franja es «+ Asignar turno» y un hueco fuera de franja (futuro, en horario del sanatorio) es «+ Sobreturno», ambos abren **Confirmar turno** (d45); click en una reserva abre su detalle (d50). No hay botón ni modal aparte de **Cargar sobreturno** ni sección «Franjas del día». **Editar franjas** reemplaza la timeline por el editor del día en el mismo lugar (`DayWindowsEditor`, sin modal): lista de franjas («HH:MM — HH:MM · n turnos · m reservados» + **Quitar**), Inicio/Fin + **Agregar franja** y **Guardar franjas** (mismo `PUT …/windows/day` y reglas de d54); el botón pasa a **Ver turnos** para volver. La barra ‹ fecha › sigue igual: cambiar de día abre ese día también en edición (los cambios sin guardar se descartan). Día pasado o cerrado: solo un aviso. Esos datos salen de `GET /professionals/{professional}/agenda` (JSON, `appointments.catalog.view`; sin `date` = hoy). Cambiar de día o de mes pide esa GET con `date` (mes nuevo = día 1) sin salir de la lista. Con `availability.program`, el pie del modal incluye **Programar horarios** → `GET /admin/profesionales/{id}/programar` (wizard N×M, d32); con `appointments.assign`, **Asignar turno**. Las páginas `GET /admin/profesionales/{id}` y `GET .../horarios` siguen. El prefijo sigue el rol: staff no sale a `/paciente`. La card no navega al click. Cards de staff en Administradores no. Cards de paciente en `/admin/pacientes`: DNI y la obra como chip (o **Particular** si no hay fila; el correo queda en la ficha, d54). CTA **Abrir ficha** abre un modal con la ficha (`GET /patients/{patient}`, JSON: nombre, DNI, nacimiento, teléfono, correo y el select de obra social). **Guardar** sigue en `PATCH /patients/{patient}/health-insurance` y vuelve a la página anterior (fallback: el perfil). CTA **Ver agenda** abre calendario + timeline de las reservas de ese paciente (`GET /patients/{patient}/agenda`, JSON, `patients.catalog.view`; sin franjas ni huecos; bloques = profesional y especialidad). `GET /admin/pacientes/{patient}` sigue.
- **d41 — Toolbar + modal de filtros**: en listados con `Filters`/`Catalog` (Profesionales portal/admin, Pacientes, Administradores, Mis pacientes; y **resultados** del Buscador d49) la StageCard no apila todos los filtros en la banda. **Lista:** si el listado cambia de vista, **Cambiar vista** va antes del campo primario; después un solo campo primario (texto o fecha) con la lupa adentro (d54); si hay filtros avanzados, botón **Filtros**. **Filtros** abre un modal de página (chrome d29) con el formulario avanzado; la lista sigue detrás. **Aplicar** busca (primario actual + avanzados) y cierra el modal. **Cerrar** / Escape / click afuera cierran sin aplicar y descartan ediciones del modal. Sin avanzados: solo el primario (con su lupa). En el Buscador con criterio fijo (d49): el primario es **solo lectura**, no hay **Buscar**; orden = primario + **Filtros** + **Limpiar búsqueda** (danger). En las cards del catálogo, los botones de acción de una misma card comparten el ancho del más ancho.
- **d49 — Buscador search-first (staff + professional; ex «Historial»)**: grupo nav **Buscador** (ex Historial) con hijos Turnos / Cirugías (staff) y Mis turnos / Mis cirugías (professional). No es un historial: busca reservas y cirugías **pasadas y futuras**. Las URLs viejas `/admin/historial/{turnos,cirugias}` y `/profesional/historial/{mis-turnos,mis-cirugias}` redirigen a `/…/buscar/…` con la misma query. `/admin/buscar/turnos`, `/admin/buscar/cirugias`, `/profesional/buscar/mis-turnos` y `/profesional/buscar/mis-cirugias` **no** listan al entrar. Vista inicial = hub «Buscar por:» con cards cuadradas (misma grilla que cobertura del wizard). **Turnos** (admin): Fecha, Doctor, Paciente, Especialidad. **Turnos** (professional): sin Doctor (solo ve lo suyo). **Cirugías** (admin): Fecha, Doctor, Paciente, Obra social. **Cirugías** (professional): sin Doctor. Elegir una card abre el form del valor (centrado) + **Buscar**; **Volver** regresa al hub. La búsqueda manda `by` = el criterio (`date`|`professional`|`patient`|`specialty` en turnos; `date`|`professional`|`patient`|`insurance` en cirugías) más su valor (`date`, `professional_id`, `patient_id`, `specialty_id`, o `q` / `health_insurance_id`). Sin `by` válido (o sin el valor del criterio) el servidor **no** pagina resultados (lista vacía / hub). Con búsqueda: listado sin corte temporal (turnos: todas las reservas, `starts_at` desc, cada una con su estado D7; cirugías: todos los estados, `coalesce(starts_at, created_at)` desc; sección interna `search`; sin Cancelar en turnos) con el criterio **fijo** en el input readonly; **Filtros** trae el resto de variables (turnos: las otras tres; cirugías: las otras del hub más especialidad). **Limpiar búsqueda** (danger) vuelve a la URL del Buscador sin query. Resultados paginados (25 por página) con el mismo paginador en turnos y cirugías: **Anterior** / «Página X de Y · N resultados» / **Siguiente**, conserva la query; con el criterio Fecha, el input fijo muestra la fecha legible («Lunes, 7 de diciembre»). Staff y professional usan el mismo componente (`AppointmentSearchPanel`; cirugías: `SurgeriesPage` con `scope` staff|own). El historial del **paciente** (d33) no cambia. Workflow pending/requested/approved de cirugías sigue listando sin hub.
- **d50 — Un solo modal de turno y fichas unificadas**: todo click en un turno (listas `BookingCard`, inicio, buscador, historial, Mis turnos, `DayTimeline`/`WeekTimeline` de Mi agenda y de los modales staff de agenda de professional/paciente) abre el mismo `AppointmentDetailDialog` «Detalle del turno». Lo que muestra depende **solo de quién mira**, no de la pantalla: bloque **Turno** (fecha, horario, especialidad, badge **Estado**, D7) siempre; bloque **Paciente** salvo rol patient; bloque **Profesional** salvo rol professional; **Atendido / Ausente / Quitar marca** según D7; **Ver paciente** (`patients.catalog.view` u `own.patients.view`) abre `PatientInfoModal` apilado (d27), no navega; **Cancelar turno** con `appointments.cancel` u `own.appointments.cancel` mientras no haya empezado, **siempre** con confirmación (d29) → `DELETE /appointments/{appointment}`. Los modales staff alimentados por JSON vuelven a pedir la agenda tras cancelar o marcar. Mismo criterio para cirugías (`SurgeryCard` + `SurgeryDetailDialog`: bloque Profesional oculto al rol professional, estado como badge) y para la ficha de paciente (`PatientProfileFields`: Nombre, DNI, Fecha de nacimiento, Teléfono, Correo, Obra social; en pantallas que editan la obra social debajo se omite esa fila). Cierre y pie de todo modal: d29 (**Cerrar** arriba a la derecha; pie solo con acciones).
- **d51 — Reprogramar turno y cirugía**: **Turno**: botón **Reprogramar** en `AppointmentDetailDialog` (d50) para un turno que no empezó, con `appointments.reschedule` (staff, cualquier turno) u `own.appointments.reschedule` (professional, solo su agenda; policy `AppointmentPolicy::reschedule`). El **patient no reprograma** (cancela y reserva de nuevo). Mismo professional y especialidad; cambia solo el horario. Abre `RescheduleAppointmentModal` (workspace: `CalendarMonth` + `DayTimeline` del professional) con datos de `GET /appointments/{appointment}/reschedule-options` (`date` default = día del turno, `month`; responde `slots`, `timeline`, `tones`, `slotMinutes`, `overbook`). Huecos ofrecidos: professional → todos los huecos libres calculados (como assign, d45); staff → huecos libres + «+ Sobreturno» fuera de franja (como d42). Click → confirmación → `PATCH /appointments/{appointment}/reschedule` (`starts_at` `Y-m-d H:i:s`): **UPDATE de la misma fila** en transacción (conserva id, paciente y especialidad; `ends_at = starts_at + slot_duration_minutes`; `attendance` vuelve a `null`); el hueco destino se valida con `isBookableSlot` ignorando el propio turno; staff fuera de franja crea la franja corta (mismo contrato que sobreturno d42). Rechaza turno ya comenzado (`appointment`), mismo horario, hueco ocupado o pasado (`starts_at`). Toast «Reprogramaste el turno de {paciente} al dd/mm a las HH:MM.» (sobreturno: «… como sobreturno el dd/mm a las HH:MM.»), `back()`. **Cirugía**: quien puede Programar (`surgeries.schedule` staff / `own.surgeries.schedule` professional propia) ve **Reprogramar** en `SurgeryDetailDialog` para una cirugía `scheduled` cuyo `starts_at` es futuro; usa la misma pantalla y endpoints de Programar (`GET|POST …/cirugias/{surgery}/programar`, `Surgery::isSchedulable()`), con la cirugía excluida de su propio solape y del día pintado; default = su día actual; sigue `scheduled`; toast «Cirugía reprogramada: …». Permisos nuevos: correr `php artisan permissions:sync` (o el seeder de roles) al desplegar.
- **d52 — Atendida / Ausente en cirugías** (espejo de D7). Columna `surgeries.attendance` (nullable; mismo enum `App\Enums\AppointmentAttendance`: `attended` \| `absent`). El `status` del workflow **sigue** `scheduled` (la fila sigue ocupando el quirófano en el solape de d47 y en el calendario); la marca solo cambia lo visible: badge **Atendida** (verde) / **Ausente** (rojo) en lugar de **Programada**; sin marca, una `scheduled` muestra **Pasada** (gris) desde `starts_at + 24 h` (mismo margen que D7, `AppointmentStatus::PAST_GRACE_HOURS`) (`SurgeryStatusBadge`, `Surgery::statusLabel()`). La marca gana sobre Pasada; quitarla vuelve al estado calculado. Solo se marca una cirugía `scheduled` cuyo `starts_at <= now` (`Surgery::acceptsAttendance()`); se puede pasar de una marca a otra o quitarla (`null`). Marcan staff (`surgeries.attendance`, cualquiera) y el professional que la solicita (`own.surgeries.attendance`, `professional_id` propio; `SurgeryPolicy::markAttendance`). `PATCH /surgeries/{surgery}/attendance` (`attendance`: `attended` \| `absent` \| `null`), `back()` + toast «La cirugía quedó como {estado}.». UI en `SurgeryDetailDialog`: botones **Atendida** / **Ausente** en el pie y **Quitar marca** (`xs`) junto al badge **Estado**, mismos componentes y tonos que el turno (`AttendanceControls`, `ClearAttendanceBtn`). Programar/Reprogramar deja `attendance` en `null`. Permisos nuevos: `permissions:sync` al desplegar.
- **d53 — Home staff (admin / super_admin)** (dueño, 2026-12-03): `GET /admin` deja de redirigir al calendario de cirugías y renderiza `Admin/Home` (`#page-admin-home`, `Admin\HomeController@index`). Permiso nuevo `staff.home` (espejo de `portal.home`, en `$staff`: admin y super_admin; no patient ni professional); paciente / professional que entran a `/admin` vuelven a su home (403 → landing). Post-login y `GET /` / `GET /home` siguen yendo a `/admin` (d14), que ahora es esta home. Mismo chrome que `#page-home` (`HomeHero`; en escritorio el nav de ítems se oculta y el brand vuelve a la home): «Hola, {primer nombre}» / «Gestioná el sanatorio.». CTA principal **Calendario de cirugías** (`surgeries.catalog.view`); secundarios **Profesionales** (`professionals.catalog.view`) y **Pacientes** (`patients.catalog.view`). Card **Próximos turnos de hoy** (`appointments.catalog.view`): hasta **3** reservas de **cualquier** professional con `starts_at` entre ahora y el fin del día (zona institucional, d17), por `starts_at` asc (`AppointmentService::upcomingTodayForStaff`); cada fila en dos líneas («HH:MM — HH:MM · paciente» / «profesional · especialidad»); vacío «No quedan turnos para hoy.»; acción **Buscar turnos** → `/admin/buscar/turnos`; click abre `AppointmentDetailDialog` (d50). Card **Cirugías de hoy** (`surgeries.catalog.view`): las primeras **3** `scheduled` de hoy por `starts_at` (`AdminSurgeryService::scheduledToday`), en dos líneas («HH:MM–HH:MM · paciente» / «Solicita: profesional»); vacío «Hoy no hay cirugías programadas.»; acción **Ver calendario**; click abre `SurgeryDetailDialog`. Barra inferior staff (teléfono/tablet): **Inicio · Cirugías · Profesionales** (Pacientes pasa a «Más»). Sin métricas ni contadores en v1. Permiso nuevo: `permissions:sync` al desplegar.
- **d54 — Toolbar compacta y card de persona** (dueño, 2026-12-03; ajusta d22, d27, d36, d41 y §7). **Buscar**: todo campo de búsqueda usa `SearchInput` (`Components/Form/SearchInput.tsx`): lupa **dentro** del campo, a la derecha, sin rótulo visible (el nombre va en `aria-label`; el placeholder dice qué se busca). En un formulario la lupa es el botón submit y **Enter** busca; en los que filtran mientras se escribe (wizard Reservar, buscador interno de `Combobox`) la lupa es decorativa. No hay botón **Buscar** aparte en las toolbars (`Filters`). **Filtros** es un botón cuadrado de ícono al lado del campo, con un punto de acento si algún filtro aplicado no es «Todas» (`''`/`all`). Toolbar en una sola fila también en teléfono; en el Buscador con criterio fijo (d49) sigue el primario de solo lectura + Filtros + **Limpiar búsqueda** (solo ícono en teléfono). El paso de valor del hub del Buscador (fecha, doctor, etc. + **Buscar**) no es un campo de texto y conserva su CTA. **Card de persona** (`CatalogCard` estructurada: `title`, `chip`, `meta`, `actions`), dos filas: [nombre · chip] / [identificador · acciones]. Chip (`Components/Common/Chip.tsx`, pill `accent-soft` / `accent`): professional = primera especialidad + «+N» (sin chip si tiene 0); paciente = obra social o **Particular**; administrador = rol (Admin / Super admin). Identificador: professional staff = matrícula; paciente = `DNI …`; administrador = correo; portal paciente no muestra identificador. El correo del paciente sale de la card (queda en la ficha). **Más información** pasa a **Abrir ficha** (en teléfono, botón de solo ícono con `aria-label` «Abrir ficha de {nombre}»; **Asignar turno** se lee «Asignar»); los botones de una card comparten ancho desde md. Las cards del paso Profesional del wizard (d24) usan el mismo [nombre · chip] y debajo «Turno más cercano».
- **d55 — Ficha de professional con identidad propia y cuenta opcional** (dueño, 2026-12-03; espejo de pacientes, D10). `professionals` guarda `name`, `email` (nullable, único), `phone`, `dni` (único), `gender` (`App\Enums\ProfessionalGender`: `female` \| `male`) y `degree` (`App\Enums\ProfessionalDegree`: `doctor` \| `licentiate`); `user_id` pasa a nullable (`nullOnDelete`). El **título visible** sale de grado + género: médico → **Dr.** / **Dra.**, licenciado → **Lic.** (`Professional::title`, appended). En toda la UI el professional se muestra con `display_name` (título + nombre, p. ej. «Dra. Videla Lynch Ángeles»); `user.name` del professional ya no se usa. Alta (`POST /professionals`, modal d35): requeridos `name`, `dni`, `gender`, `degree`, `license_number`, `specialty_ids` (D4); opcionales `phone`, `health_insurance_ids`; checkbox **Crear cuenta** (`with_account`): con cuenta, `email` y `password` son requeridos y se crea el `users` + `assignRole('professional')`; sin cuenta, `email` es opcional y no se crea `users` ni rol (la ficha tiene agenda, franjas, turnos y cirugías, pero nadie entra como ese professional). Editar el perfil (`PATCH /settings/profile`) sincroniza `name`/`email`/`phone` en la ficha. El DNI solo viaja en el catálogo staff (`/admin/profesionales`; oculto en el resto de los payloads). Las filas existentes copian `name`/`email`/`phone` de su user y quedan con `gender = male`, `degree = doctor` y `dni` null hasta que staff los cargue. Fuente de datos a pedir: `docs/datos-profesionales.md`.
- **d56 — Domicilio y número de afiliado del paciente** (dueño, 2026-12-03). Columnas `patients.address` y `patients.affiliate_number` (nullable en la tabla por las filas previas). En el alta (registro d13 y modal staff) **Domicilio** es requerido; **Número de afiliado** es requerido si se elige una obra social y se descarta si es Particular. `PATCH /patients/{patient}/health-insurance` también recibe `affiliate_number` (mismas reglas; pasar a Particular lo borra). La ficha (`PatientProfileFields`) muestra Domicilio y, si hay obra social, Número de afiliado. En el attach de d13 el domicilio del formulario pisa el de la ficha; el número de afiliado de la ficha no se toca (igual que la obra). Fuente: `docs/datos-pacientes.md`.
- **d57 — Configuración ordenada y terminada** (dueño, 2026-12-03: «optimizar categorías, corregir estilos, quitar ese sentimiento de que falta terminar»; ajusta d34 y d48). Sin rutas, permisos ni funciones nuevas. **Hub** (`GET /admin/configuracion`): la lista plana de tres filas pasa a **grupos con rótulo** (eyebrow como los grupos del sidebar): «Catálogos» (**Especialidades**, **Obras sociales**) y «Sanatorio» (**Horario y excepciones** → `/admin/configuracion/sanatorio`). Cada entrada: ícono, título, una línea de para qué sirve y un **resumen vivo** en chips (`Chip`): «N especialidades», «N obras sociales», y para el sanatorio días abiertos («Todos los días», «Lun a vie», «Lun, mié y vie») · «HH:MM–HH:MM» · «N excepciones» (solo las de hoy en adelante; «Sin excepciones» si no hay). Los números salen de `SettingsService::overview($user)` (D2; prop `overview`, claves `specialties`, `healthInsurances`, `clinic` {`openDays`, `opensAt`, `closesAt`, `upcomingExceptions`}; scope `ClinicScheduleException::upcoming`). Cada clave (y su entrada) existe solo si el usuario tiene el permiso de esa categoría; un grupo sin entradas no se muestra. «Sin métricas» de d53 sigue valiendo para la home staff. **Tres pantallas, un patrón**: mismo `PageHeader` con «‹ Configuración» (el edit vuelve a su lista), mismo `StageCard` → `Results`, bloques con `SettingsSection` (rótulo + descripción). **Especialidades / Obras sociales**: subtítulo dice para qué se usa el catálogo (sale «Solo super admin.»); cada fila [nombre / «N profesionales»] + **Editar** y **Eliminar** en `outline` (Eliminar con tinta danger; el relleno danger queda para la confirmación, design.md); en teléfono los dos son botones de solo ícono con `aria-label` (como d54). Vacío: «Todavía no hay {catálogo}. Usá «Crear …» para cargar la primera.». El edit titula con el nombre del ítem («Editar especialidad: nombre y profesionales asociados.» de subtítulo), bloques «Datos» y «Profesionales», ancho de lectura (40rem desde md). **Sanatorio**: dos bloques, «Horario semanal» (muestra el horario guardado; días como casillas-tile, 2 columnas en teléfono y 4 desde sm; Abre/Cierra) y «Excepciones» (Día + «Motivo (opcional)», «Cerrado todo el día», horario si no; lista con la hora en chip y **Quitar** outline); lado a lado desde 1200px. Botones de envío: primarios, ancho completo en teléfono y alineados a la izquierda desde md, con estado pendiente («Guardando…», «Agregando…», «Creando…»). Buscar: estas pantallas no suman un campo de búsqueda; el buscador del edit sigue siendo el del `Combobox` (d34, d54).
- **d58 — Breadcrumbs en lugar de título + subtítulo** (dueño, 2026-12-03: «el heading de la page es demasiado repetitivo… implementar un sistema de breadcrumbs, donde el inicio sea la home. En mobile lo podríamos tener en el header, en lugar del logo y el nombre»; ajusta §9 punto 2 y d57). `PageHeader` ya no muestra título grande + subtítulo fijo: muestra la ruta **Inicio › … › Página** (`Breadcrumbs`). **Inicio** va a `/` (que redirige a la home del rol, d14). La página actual es el último paso y es el único `<h1>`. Los pasos intermedios siguen la jerarquía de la nav: links si tienen pantalla («Configuración», «Profesionales», «Mi perfil», «Cirugías» → calendario), texto plano si son un grupo sin pantalla («Buscador»). Los «‹ Volver a …» jerárquicos (Configuración, Mi perfil, Profesionales, Mis turnos) se reemplazan por la ruta; **Atrás** de los wizards (Reservar, Programar) sigue porque vuelve un paso, no un nivel. Sin subtítulos fijos («Alta de pacientes. Solo super admin.», etc.); `description` queda solo para contexto que cambia con la página (qué cirugía se programa, la especialidad elegida en Turnos disponibles). Desktop (≥ 1200px): la ruta a la izquierda, acciones a la derecha, una sola fila. Mobile (< 1200px): la ruta va en la **topbar** en lugar del logo + «San Benito» (Inicio como ícono de casa, solo el paso padre más cercano y la página, que se trunca); el h1 queda en `main` solo para lectores de pantalla y el header de página conserva solo lo visible (Atrás, steps, contexto, acciones). Las homes (sin `PageHeader`) mantienen la marca en la topbar. En teléfono (≤ 767px) el padding lateral de `main` y de `Results` baja a `--space-xs`.
- **d37 — Administradores vs Pacientes**: la nav staff distingue **Profesionales** (`GET /admin/profesionales` y `POST /professionals`: catálogo de profesionales), **Pacientes** (`GET /admin/pacientes`: solo entidad Patient, con o sin cuenta; la UI y el campo primario leen `patients.name` / `patients.email` / `patients.phone`; el modal **Filtros** filtra por obra social (`health_insurance_id`, vacío o `all` = todas); `patients.catalog.view` + `patients.create` en admin y super_admin) y **Administradores** (`GET /admin/administradores` y `POST /admins`: solo staff `admin`|`super_admin`, alta de esos roles, sin entidad Professional/Patient; solo `super_admin` / `admins.manage`). `POST /patients` (`patients.create`, sin `Auth::login`): `with_account` false (default del formulario) inserta solo `patients` + obra opcional (vacío = cero filas en `patient_health_insurance`), sin `users`, sin rol y sin password; `with_account` true usa `PatientService::register` (User + rol `patient` + Patient + obra). `admin` (sin super) 403 en Administradores; Pacientes sí. Ficha de paciente: modal `PatientInfoModal` sobre el catálogo (d27), sin “Asignar turno”; no hay página `GET /admin/pacientes/{patient}`.
- **d54 — Franjas del día: ver, editar y borrar** (dueño, 2026-12-03). El wizard N×M (d25) sigue igual para días vacíos. Para días ya cargados: **Mi agenda** (panel del día) muestra una sección **Franjas del día** debajo de la timeline: una fila por franja con «HH:MM — HH:MM · {n} turnos · {m} reservados» (turnos = `floor(duración / slot_duration_minutes)`, reservados = reservas que la solapan) y **Borrar** (confirmación d29, deshabilitado si tiene reservas, regla d12). Vacío: «Este día no tiene franjas.». Botón **Editar franjas** (o **Agregar franjas** si no hay) con `own.availability.program` / `availability.program`, solo para hoy o días futuros. Abre el modal **Editar franjas** (`EditDayWindowsDialog`, `kind="workspace"`): la misma `DayTimeline` con pintado de d25, precargada con las franjas del día y con las reservas como bloques fijos; inicio/fin + **Agregar franja** y lista con **Quitar** como alternativa; si alguna reserva queda fuera, se avisa y **Guardar** se deshabilita. Guardar → `PUT /agenda/windows/day` (propio) o `PUT /professionals/{professional}/windows/day` (staff), body `date` (`Y-m-d`) + `ranges` (`[{start, end}]` `HH:mm`, puede ser vacío = el día queda sin franjas). `AvailabilityWindowService::replaceDay`: en una transacción, con `lockForUpdate` de las franjas del día (mismo lock que la reserva d39), **borra todas** las franjas de ese día civil y crea las nuevas (all-or-nothing). Valida como d25 (span ≥ un turno, dentro del horario del sanatorio, sin solapes entre sí; error en `ranges`), rechaza un día pasado (`date`) y rechaza si alguna reserva del día no cabe entera en una franja nueva («El dd/mm/aaaa estos turnos quedarían fuera de las franjas: HH:MM–HH:MM. Dejalos dentro de una franja o cancelalos primero.»). No toca `appointments`. `back()` + toast «Guardaste las franjas del dd/mm.». En el wizard, el hint de Cuándo agrega «editalos desde el día en la agenda».
- **d38 — Especialidad de la reserva**: cada fila `appointments` guarda `specialty_id` NOT NULL (FK a `specialties`, `restrictOnDelete`). Es el motivo de **ese** turno, elegido al reservar o asignar; debe existir **hoy** en `professional_specialty` de ese professional. No se infiere la “primera”. Las franjas y los huecos calculados siguen siendo solo del professional (sin `specialty_id` en `availability_windows` ni en el cálculo). Unique sigue `(professional_id, starts_at)`: un hueco admite una sola reserva. **Reemplaza** «Huecos y reservas no copian especialidad».
- **d39 — Oferta al paciente: un hueco por día civil**: el paciente (GET `/paciente/reserva` con o sin `date`; GET `/paciente/profesionales/{professional}/horarios` con `date`) solo ve y solo puede reservar el **primer** hueco futuro sin solape de cada día civil (zona institucional d17), tomado de los que `calculateSlots` ya calcula. Dos franjas el mismo día (09:00–11:00 y 14:00–16:00) = **una** oferta (09:00 si está libre); cuando 09–11 se llena, la oferta del día pasa a ser 14:00. GET `/paciente/profesionales/{professional}/horarios` **sin** `date` sigue el panel de hasta 5 **días** (d19), no una lista de horarios. El médico (GET `/profesional/agenda`, assign) sigue viendo y asignando **cualquier** hueco; puede dejar agujeros. POST paciente (`AppointmentService::book`, no `assign`): transacción con `lockForUpdate` de **todas** las `availability_windows` del professional que solapan ese día civil; se recalcula el primer hueco libre de **ese** día. Si el `starts_at` pedido es ese primero → INSERT (`specialty_id` del request, d38) + `firstOrCreate` `professional_patient`. Carrera (pidieron el que veían y ya no es el primero) → INSERT en el primer hueco libre **actual del mismo día** (más tarde en la misma franja o inicio de la siguiente); unique `(professional_id, starts_at)` reintenta el siguiente del día en la misma transacción. Skip (pedido **después** del primero libre, p.ej. 14:00 o 09:40 con 09:00 libre) o día sin más hueco → 422 «El turno ya no está disponible»; **no** salta al día siguiente ni a otro professional. `assign` no overflow y no aplica “primero del día”. Método nuevo `AvailabilityService::nextOfferableSlotPerDay` (inglés, D9); **no** mutar `calculateSlots` para recortar la agenda. Sin jobs/cola para la carrera (D8).
- **d40 — Obras sociales:** catálogo `health_insurances` (`super_admin`, permiso `health_insurances.manage`, al lado de `specialties.manage`; no se lo dan `admin`, `professional` ni `patient`). Paciente 0..1 vía `patient_health_insurance` (`unique(patient_id)` y `unique(patient_id, health_insurance_id)`); vacío en el alta o el registro guarda sin fila. Professional N:N opcional vía `professional_health_insurance` (cero filas válido; `health_insurance_ids` no copia el `min:1` de especialidades). Particular no es fila del catálogo: en el paciente es cero filas en `patient_health_insurance`; en el wizard es `GET /paciente/reserva?coverage=particular` (especialidades y profesionales como antes, sin mirar la pivote del professional). Wizard Cobertura → Especialidad → Profesional → Horario. Sin `coverage`, el paso es Cobertura. Paciente sin obra: dos cards cuadradas en la misma fila, Particular y Prepaga deshabilitada. Paciente con obra: las dos habilitadas (`coverage=health_insurance`, la única obra de ese paciente; sin fila, vuelve a Cobertura y no lista profesionales). Títulos: «Elegí qué cobertura:», «Elegí tu especialidad:», «Elegí el profesional:». Especialidad y Profesional filtran en el momento por un campo Buscar (nombre; en Profesional también las especialidades de la card). El paso Horario sigue el calendario actual. Con obra, las especialidades son las que tienen al menos un professional de esa pivote, y los profesionales son la búsqueda de la especialidad más `whereHas` de `professional_health_insurance` más el hueco a 60 días. Directorio (`GET /paciente/profesionales`) y slots no filtran por obra. **Cobertura de la reserva**: cada turno guarda `appointments.health_insurance_id` (nullable, null = **Particular**). `POST /appointments` acepta `coverage` = `particular` (default) | `health_insurance`. Particular siempre se permite. `health_insurance` usa la obra **del paciente** del turno (0..1; el paciente que reserva, o el elegido por staff/professional) y exige que el professional la acepte (`professional_health_insurance`); si no, 422 en `coverage`: «{professional} no atiende {obra}. Elegí Particular u otro profesional.»; sin obra cargada: «No tenés obra social cargada. Elegí Particular.» (paciente) / «El paciente no tiene obra social. Elegí Particular.» (staff/professional). Misma regla para book, assign y sobreturno staff. Reprogramar (d51) conserva la cobertura. En **Confirmar turno** (d45): si la cobertura vino del wizard, va en el resumen; si no y el paciente tiene obra, un grupo **Cobertura** (Particular | {obra}) con la obra preelegida cuando el professional la acepta, o deshabilitada con «{professional} no atiende {obra}: el turno queda como Particular.». Payloads: `slot-options.professional.healthInsuranceIds`, `#page-slots` `myHealthInsurance` + `acceptedHealthInsuranceIds`, wizard `my_health_insurance`, `GET /patients/search` → `health_insurance` `{id, name}` o null. Cada turno serializa `health_insurance` (`{id, name}` o null) y el **Detalle del turno** muestra «Cobertura: {obra} | Particular». Borrar una obra hace cascade de las pivotes y deja `appointments.health_insurance_id` en null (`nullOnDelete`; el turno no se borra) sin tocar profesionales ni pacientes. Reemplaza el string `patients.health_insurance` (la migración solo dropea la columna, sin backfill). El JSON del paciente sigue exponiendo `health_insurance` como el `name` o `null`. En cards, perfil y selects de alta, `null` se muestra como **Particular** (no existe el rótulo «Sin obra social»). El super_admin puede cambiar la obra de un paciente ya creado desde el modal de ficha (d27; `PATCH /patients/{patient}/health-insurance`, un id o vacío = sin fila). El paciente no puede cambiar la obra que eligió. Ajusta el primer paso de d24.
- **d42 — Línea de tiempo del professional (staff, modal)**: staff (admin / super_admin, `appointments.catalog.view`) abre la agenda desde el catálogo (`?agenda={id}` o CTA **Ver agenda**): JSON `GET /professionals/{professional}/agenda`; sin `date` elige **hoy** (zona institucional, d17); con `date` ese día (también días pasados, sin `minDate`). La respuesta suma `timeline` (`windows` = franjas del professional que solapan el día, `appointments` = reservas del professional de ese día con paciente y especialidad, `now` = hora de pared del servidor) y `bookingTones` (mes del día elegido: `has` si el día tiene ≥1 reserva, si no `empty`; leyenda «Sin reservas» / «Con reservas»). Con `appointments.assign`, `slots` son **todos** los huecos libres de `calculateSlots` de ese día desde ahora (día pasado = vacío; mismo criterio que assign del professional, d45), no el “primero del día” d39. Cambiar de mes pide JSON con `date` = día 1 del mes nuevo. El panel del día (sin `sheet`; `CalendarDayLayout`: md+ calendario | panel, teléfono calendario XOR día) lleva arriba `DayTimeline` (horario del sanatorio, d48; default 07:00–21:00, se estira si una franja o reserva cae fuera; escala = `slot_duration_minutes` del professional: cada turno ocupa el mismo alto fijo, con líneas finas por turno y etiqueta por hora, sin desplazar el scroll al abrir ni al borrar una franja (el viewport queda donde está); franjas como bandas de fondo recortadas al día, reservas como bloques clicables «HH:MM–HH:MM paciente · especialidad», sin professional (d43); con `appointments.assign`, también huecos libres punteados «+ Asignar turno» como en d46; pasado rayado y reservas terminadas en gris contra `timeline.now`, no contra el reloj del navegador) y debajo el botón **Cargar sobreturno** (no **Asignar turno**: eso sería redundante con los huecos de la timeline). El título del panel es «Agenda del {día}» (p. ej. «Agenda del martes, 6 de octubre»). Click en un hueco libre de la timeline del panel → **Confirmar turno** (d45) con profesional, día y `starts_at` ya fijos; paciente con `PatientPicker` (`GET /patients/search`: cualquier paciente, con o sin cuenta; el payload de agenda ya no trae `patients`). **Cargar sobreturno** del pie abre otro modal de página (chrome d29, título + día, una línea de ayuda) con una `DayTimeline` del día elegido (franjas, reservas y huecos). En esa timeline, un hueco libre **dentro** de franja se etiqueta «+ Asignar turno»; un bloque de `slot_duration_minutes` **fuera** de toda franja existente (grilla desde la apertura del sanatorio, sin solapar reservas ni franjas, solo futuro) se etiqueta «+ Sobreturno». Click en cualquiera abre **Confirmar turno** / **Confirmar sobreturno** (d45) y manda `POST /appointments` (`appointments.assign`; `professional_id`, `starts_at`, `patient_id`, `specialty_id`): si el horario ya es hueco calculado → mismo INSERT que assign (`isBookableSlot` + unique, sin overflow d39, especialidad d38) + `firstOrCreate` en `professional_patient`, toast «Asignaste el turno de {paciente} a las HH:MM.»; si está fuera de franja → en la misma transacción crea una **franja corta** `[starts_at, starts_at + slot_duration_minutes)` (mismo contrato que d16/staff `POST …/windows`) y luego el INSERT, toast «Cargaste el sobreturno de {paciente} a las HH:MM.»; vuelve a `/admin/profesionales?agenda={id}`; el modal de agenda se recarga. Sin paciente/especialidad el diálogo avisa inline y no postea. Las reservas **no** salen de `calculateSlots` / `nextOfferableSlotPerDay`. El POST del paciente (`appointments.book`) no cambia. `GET /paciente/profesionales/{professional}/horarios` no lleva `timeline` ni `bookingTones` (d19, d39), aunque quien entra tenga `appointments.catalog.view`.
- **d43 — Timeline en Mi agenda + bloques clicables**: el panel `day` de `#page-agenda` usa la misma `DayTimeline` que d42 en lugar de la lista de reservas (bandas = `windows` que solapan el día, bloques = `appointments` del día, escala `slot_duration_minutes`, prop `now` del servidor). Tonos y leyenda del calendario siguen d15. En `#page-agenda` y en la timeline staff del modal de agenda (d42), cada bloque de reserva es un botón que abre el modal **Detalle del turno** (d50).
- **d44 — Cargar en modal**: en `#page-agenda` el panel del día siempre muestra la timeline (d43). El pie tiene solo **Cargar sobreturno**, que abre un modal de página (chrome d29, título + día) en lugar de reemplazar el panel: `DayTimeline` del día (franjas, reservas y, fuera de toda franja, bloques punteados «+ Sobreturno»; misma grilla que el sobreturno staff de d42, sin los huecos «+ Asignar turno», que siguen en el panel, d46) y lista de franjas del día con **Borrar franja** (confirmación encima del modal). Click en «+ Sobreturno» hace POST `/agenda/windows` (d16) con ese `starts_at`. No hay botón **Asignar turno** en el pie: asignar es el click en un hueco de la timeline (d46). Al guardar con éxito el modal se cierra y queda la agenda de ese día con su toast; con error de validación sigue abierto. **Cerrar** / Escape / click afuera cierran. Con dos diálogos apilados, Escape cierra solo el de arriba.
- **d45 — Booking unificado (patient, professional, staff)**: toda reserva termina en el mismo paso **Confirmar turno** (`Components/Booking/BookingConfirmDialog`): resumen (`dl`: profesional, día, horario, especialidad si ya está fija, paciente si viene fijo), lo que falte (Combobox de especialidad si el professional tiene más de una y no vino preelegida; `PatientPicker` si no hay paciente) y la **Cobertura** si corresponde (d40), y **una** acción primaria (**Reservar turno** paciente / **Asignar turno** / **Cargar sobreturno** fuera de franja). Pending: el botón se deshabilita («Guardando…»); error de validación inline en el diálogo, que sigue abierto. Ninguna reserva se crea con un solo click sin este paso. **Un endpoint**: `POST /appointments` (`professional_id`, `starts_at` `Y-m-d H:i:s`, `specialty_id`, `patient_id?`, `coverage?` d40; `StoreAppointmentRequest`). `AppointmentBookingService` decide por capability (D10), nunca por URL ni forma del payload: `appointments.assign` → staff (cualquier paciente; si el horario está fuera de franja crea la franja corta, sobreturno d42); `own.appointments.assign` **y** el professional es el actor → assign sobre su agenda (solo vinculados, sin overflow d39); `appointments.book` sin `patient_id` → el paciente para sí mismo (d39). Cualquier otra combinación → 403 (p. ej. paciente mandando `patient_id`). Staff/professional sin paciente → error `patient_id` «Elegí un paciente.». Un professional puede omitir `professional_id` (= su agenda). Redirect: paciente → `/paciente/mis-turnos`; staff → vuelta al catálogo con el modal de agenda (`ProfessionalCatalogReturn`); professional → `back()`. Toasts sin cambios (d26, d42). Alias legados (mismo controller): `POST /professionals/{professional}/appointments` y `POST /agenda/appointments`. **Horarios**: `GET /professionals/{professional}/slot-options?date=&month=` (JSON; `professionals.browse`, `own.appointments.assign` o `appointments.assign`; `SlotOptionsService`) responde siempre la misma forma: `professional` (`id`, `name`, `slotMinutes`, `specialties`), `today`, `date` (sin `date` = primer día con huecos, o hoy), `month`, `days`, `slots`, `tones` (mes de `month`), `offerMode`, `canOverbook`, `timeline`. Staff y el professional de esa agenda: `offerMode = all` (todos los huecos libres de `calculateSlots` desde ahora; día pasado = vacío), `timeline` (`windows`, `appointments`, `now`, como d42) y tonos `empty|has|full`; `canOverbook` solo staff. Paciente (u otro professional que solo navega): `offerMode = first-per-day` (d39), `timeline = null`, tonos solo `has|empty`. Un professional pidiendo la agenda de otro sin `professionals.browse` → 403. **Pacientes**: `GET /patients/search?q=` (JSON `{patients: [{id, name, dni}]}`, máx. 20, por nombre o DNI; `own.appointments.assign` o `appointments.assign`): staff ven todos; el professional solo sus vinculados (D21). Nunca se manda la lista completa de pacientes en un payload. `PatientPicker`: búsqueda con debounce, estado en `aria-live` («N pacientes», «Sin resultados.»), resultados como botones de 44px; el elegido colapsa a una fila con **Cambiar**. **Componentes**: `BookingDialog` (workspace: `CalendarMonth` + `DayTimeline` desde `slot-options`; click en un hueco → Confirmar) para **Mis pacientes** (paciente fijo); en **Mi agenda** y en el modal de agenda staff el click en un hueco de la timeline (d46) o en un horario de **Cargar sobreturno** abre directamente Confirmar; `#page-slots` y el paso Horario de `#page-book` abren Confirmar desde **Reservar turno**.
- **d46 — Huecos libres en la timeline (Mi agenda y staff)**: en el panel del día de `#page-agenda`, la `DayTimeline` dibuja además cada hueco libre del día (`slots`, de `calculateSlots` desde ahora; no hay huecos en el pasado) como un bloque punteado «HH:MM–HH:MM + Asignar turno». Click → **Confirmar turno** (d45) con el **día y el turno preelegidos**: el resumen nombra día y horario; el professional elige paciente vinculado (`PatientPicker`) y, si tiene más de una, especialidad (si el horario ya no está libre, error inline del servidor). En la timeline staff del modal de agenda (d42, con `appointments.assign`) el mismo dibujo de huecos en el **panel** y el mismo diálogo, con cualquier paciente. El CTA del pie staff es **Cargar sobreturno** (d42): no lista `SlotRow`; abre el modal con timeline del día (huecos «+ Asignar turno» y fuera de franja «+ Sobreturno»).
- **d48 — Horario del sanatorio:** una fila `clinic_schedules` (días ISO 1–7 y hora de apertura/cierre; default todos los días 07:00–21:00). Grupo **Sanatorio** del hub Configuración, entrada «Horario y excepciones» (`super_admin`, `clinic.manage`; d57): `GET|PATCH /admin/configuracion/sanatorio`. Al menos un día; el cierre es posterior a la apertura. Un día cerrado no se puede pintar en Programar ni persistir como franja (N×M o bloque corto, propio o staff). Una franja que empieza antes de la apertura o termina después del cierre se rechaza; las ya guardadas no se borran. `DayTimeline`, `WeekTimeline` y la grilla de cirugías usan ese rango como escala (si algo cae afuera, la escala se estira). En Semanal, las columnas son días abiertos: el ancho sigue pidiendo 7, 5, 4 o 2 columnas y se saltean los cerrados. Se comparte en Inertia como `clinic`. **Excepciones** (`clinic_schedule_exceptions`, misma pantalla): un día de calendario que reemplaza el horario de ese día de la semana, también si el día de la semana estaba cerrado. Cada fila es **cerrada** o tiene otra apertura/cierre; el motivo es opcional (máx. 80). Una fecha no se repite; para cambiarla se quita y se vuelve a cargar. `POST /admin/configuracion/sanatorio/excepciones` y `DELETE …/excepciones/{id}`. Un día de excepción cerrada no se pinta en Programar, no ocupa columna en Semanal y no ofrece huecos ni sugerencia de cirugía; una franja nueva fuera del horario de esa excepción se rechaza. Los huecos calculados (`calculateSlots`, `isBookableSlot`) tienen que caer dentro del horario efectivo del día. Las franjas y reservas ya guardadas no se borran. Van en `clinic.exceptions` (`id`, `date`, `closed`, `opensAt`, `closesAt`, `label`). En `CalendarMonth` (agenda, programar, cirugías, reserva, assign) un día cerrado —de la semana o por excepción— se pinta verde a media opacidad; un día con horario distinto se pinta verde pleno. Programar sigue sin dejar pintar un día cerrado. El día elegido conserva el tono de selección. La leyenda suma «Cerrado» y «Horario distinto» cuando el mes los tiene.
- **d47 — Cirugías aparte de reservas (staff + portal own)**: tabla `surgeries`. Flujo de estados: Particular (`health_insurance_id` null, no es fila del catálogo) queda `to_schedule` y no pasa por `pending` ni `requested`. Obra social (`health_insurance_id`) nace `pending` y solo avanza `pending` → `requested` → `to_schedule` → `scheduled`. No hay rechazo, cancelación, baja ni edición de nota; sí reprogramación de una cirugía `scheduled` que no empezó (d51). Programar exige `starts_at`/`ends_at` (mínimo 30 minutos, inicio futuro, fin posterior, mismo día); el solape es de toda la institución (`a.starts_at < b.ends_at` y `b.starts_at < a.ends_at`; tocar el extremo no es solape) y no mira `availability_windows`, `appointments` ni al profesional. El alta (staff o portal) **no** escribe `patient_health_insurance` ni `professional_patient`. Sin `surgeries.manage`. **Staff** (`surgeries.catalog.view|create|request|approve|schedule` en `$staff`): admin y super_admin. Páginas `/admin/cirugias` (lista `section` = pending/requested/approved, calendario, programar; **sin** hijo Buscador en el grupo Cirugías). Alta modal: admin elige `professional_id` (quien «solicita»); `requested_by_user_id` = quien crea la fila; `GET /admin/cirugias/crear` JSON (`professionals`, `healthInsurances`). CTAs Marcar como solicitada / Aprobar / Programar intactos. **Portal professional** (`own.surgeries.view|create|schedule` solo; sin `own.surgeries.request|approve`; sin `surgeries.catalog.view`): páginas `/profesional/cirugias` (parity nav/UI de workflow con staff; grupo label **«Mis Cirugías»**; default `section=pending`; **3 hijos** pending/requested/approved + calendario — **sin** hijo Buscador bajo ese grupo). Alta propia = `SurgeryService::request` (CTA «Solicitar cirugía»): `professional_id` = Professional del actor (ignorar body); `requested_by_user_id` = actor; 403 sin ficha; pacientes solo `professional_patient` (sin vínculo → 422). Pending/requested RO; approved con Programar propio. Calendario `/profesional/cirugias/calendario` (listado visual scoped); mutaciones bajo `/profesional/cirugias/…` (espejo admin). Redirect post-alta: Particular → `approved`, obra → `pending`. El Buscador (turnos y cirugías, pasado y futuro) vive en el grupo nav **Buscador**: `GET /profesional/buscar/mis-turnos` (`own.agenda.view`) y `GET /profesional/buscar/mis-cirugias` (`own.surgeries.view`; ex `?section=history`). Staff: workflow `/admin/cirugias` igual **sin** hijo Buscador; búsqueda en `GET /admin/buscar/cirugias` y `GET /admin/buscar/turnos`. El post-login del admin es `/admin`, la home staff (d14/d53).

---

## 3. Stack

No cambiar el stack.

| Capa | Tecnología |
|---|---|
| Backend | Laravel 12 (PHP 8.2+) |
| Base del proyecto | Starter kit oficial **React** de Laravel 12 (Inertia + React + TypeScript + Tailwind; auth con Fortify). Versiones las del starter kit. |
| Roles/permisos | `spatie/laravel-permission` |
| Base de datos | MySQL 8.0 (tests contra base `testing`) |
| Package manager JS | yarn **Classic 1.x** (`yarn.lock` v1) — prohibido `npm`, el campo `"packageManager"` en `package.json`, Corepack (`enable` / `use` / `prepare yarn@4` / `yarn@stable`) y Yarn Berry/4 |
| Calidad | PHPUnit, Laravel Pint, ESLint + Prettier |
| Entorno local | Laravel Sail (Docker). Nada corre fuera del contenedor. |

Contenedores Sail: `laravel.test`, `mysql`, `queue`, `mailpit` (sin uso de mails en v1, D8).

Comandos siempre vía Sail (`./vendor/bin/sail …`); `composer pint` en el host según `AGENTS.md`.

---

## 4. Modelo de datos

```mermaid
erDiagram
    users |o--o| professionals : "user_id"
    users |o--o| patients : "user_id"
    professionals ||--o{ professional_specialty : "professional_id"
    specialties ||--o{ professional_specialty : "specialty_id"
    professionals ||--o{ availability_windows : "professional_id"
    professionals ||--o{ appointments : "professional_id"
    patients ||--o{ appointments : "patient_id"
    specialties ||--o{ appointments : "specialty_id"
    professionals ||--o{ professional_patient : "professional_id"
    patients ||--o{ professional_patient : "patient_id"
```

### `specialties`

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `name` | string | unique |
| timestamps | | |

Seeder v1: Clínica Médica, Pediatría, Cardiología, Dermatología, Traumatología, Ginecología. La demo agrega Oftalmología y Neurología: **gap de catálogo**, no ampliar el seeder en este documento.

### `professionals`

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `user_id` | FK `users.id` | **nullable**, **unique**, null on delete (d55) |
| `name` | string | not null |
| `email` | string | nullable, **unique** (requerido si hay cuenta) |
| `phone` | string | nullable |
| `dni` | string | nullable en la tabla (filas previas), **unique**; requerido en el alta |
| `gender` | string | `female` \| `male`, default `male` |
| `degree` | string | `doctor` \| `licentiate`, default `doctor` |
| `license_number` | string | unique |
| `slot_duration_minutes` | unsigned smallint | not null, default **20** (d20) |
| timestamps | | |

### `patients`

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `user_id` | FK `users.id` | **nullable**, **unique**, null on delete |
| `name` | string | not null |
| `email` | string | not null, **unique** |
| `phone` | string | nullable |
| `dni` | string | unique |
| `birth_date` | date | not null |
| `address` | string | nullable en la tabla; requerido en el alta (d56) |
| `affiliate_number` | string(64) | nullable; requerido si hay obra social (d56) |
| timestamps | | |

`user_id` null es una ficha sin cuenta: no hay fila en `users`. Borrar el user deja la ficha y sus turnos (`nullOnDelete`; no `cascadeOnDelete`). `professionals.user_id` sigue el mismo patrón desde d55 (nullable, `nullOnDelete`; identidad en `professionals`). La identidad de la ficha (`name`, `email`, `phone`) vive en `patients`. Cuando hay cuenta, esos tres campos se escriben también en `users` y quedan iguales. `email` es la llave del attach en el registro (d13), en minúsculas. La obra del paciente no es una columna: pivote `patient_health_insurance` 0..1 (d40). `health_insurance` en el JSON es el `name` de esa obra, o `null`. `user` en el JSON es la cuenta, o `null` si no hay; no se inventa un user sintético.

### `availability_windows`

Bloque de trabajo del professional. **No** es un turno.

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `professional_id` | FK `professionals.id` | not null, cascade on delete |
| `starts_at` | datetime | not null |
| `ends_at` | datetime | not null |
| timestamps | | |

Índice `(professional_id, starts_at)`. Solape entre franjas del mismo professional: lo valida el service (d11), no hace falta unique de pared a pared.

Programar N×M: una fila por cada (día × rango). Ejemplo: días 14 y 15, franja 09:00–12:00 → dos filas.

### `appointments`

**Solo reservas** (paciente concreto, horario concreto, especialidad concreta). No hay filas `available`.

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `professional_id` | FK `professionals.id` | not null, cascade on delete |
| `patient_id` | FK `patients.id` | **not null**, restrict on delete |
| `specialty_id` | FK `specialties.id` | **not null**, restrict on delete (d38) |
| `health_insurance_id` | FK `health_insurances.id` | nullable, null on delete; null = Particular (d40) |
| `starts_at` | datetime | not null |
| `ends_at` | datetime | not null |
| `attendance` | string(16) | nullable; `attended` \| `absent` (D7) |
| timestamps | | |

Constraints: `unique(professional_id, starts_at)`; índice `patient_id`; índice `(professional_id, starts_at)`.

No hay columna `status`: el estado se calcula (D7) a partir de `starts_at` y `attendance`. Invariante: cada fila es una reserva vigente.

### `professional_specialty`

Pivote N:N professional ↔ especialidad (D4). Sin modelo Eloquent propio.

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `professional_id` | FK `professionals.id` | not null, cascade on delete |
| `specialty_id` | FK `specialties.id` | not null, cascade on delete (d34) |
| timestamps | | |

Constraint: `unique(professional_id, specialty_id)`. El alta de professional exige **mínimo una** fila. El catálogo puede dejarlo en cero (d34). Las reservas copian **una** especialidad de este catálogo en `appointments.specialty_id` (d38); los huecos **no**.

### `health_insurances`

Catálogo de obras sociales (d40). Particular **no** es una fila.

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `name` | string | unique, not null |
| timestamps | | |

### `patient_health_insurance`

Pivote paciente ↔ obra, **0..1** (d40). Sin modelo Eloquent propio.

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `patient_id` | FK `patients.id` | not null, cascade on delete, **unique** |
| `health_insurance_id` | FK `health_insurances.id` | not null, cascade on delete |
| timestamps | | |

Constraint: `unique(patient_id)` y `unique(patient_id, health_insurance_id)`. Cero filas = Particular.

### `professional_health_insurance`

Pivote N:N professional ↔ obra (d40). Cero filas es válido. Sin modelo Eloquent propio.

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `professional_id` | FK `professionals.id` | not null, cascade on delete |
| `health_insurance_id` | FK `health_insurances.id` | not null, cascade on delete |
| timestamps | | |

Constraint: `unique(professional_id, health_insurance_id)`.

### `professional_patient`

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint PK | |
| `professional_id` | FK `professionals.id` | not null, cascade on delete |
| `patient_id` | FK `patients.id` | not null, cascade on delete |
| timestamps | | |

Constraint: `unique(professional_id, patient_id)`.

### `users`

Starter kit + `phone` (string, nullable). Es solo la cuenta (login). `dni` y `birth_date` no van en users (D10). `name`, `email` y `phone` de la ficha viven en `patients`; cuando hay cuenta, se copian a `users` y quedan iguales. Editar el perfil de un user con patient sincroniza `patients.name` / `email` / `phone`.

### Modelos y relaciones

- `User`: `hasOne(Professional)`, `hasOne(Patient)`, `HasRoles`.
- `Professional`: `belongsTo(User)`, `belongsToMany(Specialty)` vía `professional_specialty`, `belongsToMany(HealthInsurance)` vía `professional_health_insurance`, `hasMany(AvailabilityWindow)`, `hasMany(Appointment)`, `belongsToMany(Patient)` vía `professional_patient`. Scopes `forSpecialty($specialtyId)` y `withSpecialties()` (whereHas sobre la pivote).
- `Patient`: `belongsTo(User)` nullable, `hasMany(Appointment)`, `belongsToMany(Professional)` vía `professional_patient`, `belongsToMany(HealthInsurance)` vía `patient_health_insurance` (0..1). Accessor `health_insurance`: `name` o `null`. La relación de obras no se serializa. `user` se serializa y es `null` si no hay cuenta.
- `Specialty`: `belongsToMany(Professional)` vía `professional_specialty`, `hasMany(Appointment)`.
- `HealthInsurance`: `belongsToMany(Professional)` vía `professional_health_insurance`, `belongsToMany(Patient)` vía `patient_health_insurance`.
- `AvailabilityWindow`: `belongsTo(Professional)`. Scopes: `forProfessional`, `overlapping($start, $end)`, `onDate($date)`.
- `Appointment`: `belongsTo(Professional)`, `belongsTo(Patient)`, `belongsTo(Specialty)`. Scopes: `forProfessional`, `forPatient`, `upcoming()` ( `starts_at` futuro ). **No** hay scope `available()` sobre esta tabla.

Huecos libres: **no** son un modelo Eloquent. Un service los deriva (franjas del professional + duración − reservas que solapan).

Sin modelo Eloquent propio para las pivotes (`professional_patient`, `professional_specialty`, `patient_health_insurance`, `professional_health_insurance`) en v1. Factories de dominio. `AppointmentFactory` solo estados de reserva (ya no `available()`).

### Campos demo sin schema

La demo **muestra** datos que **no** están en el schema. **No migrar** hasta decisión del dueño.

| Campo en la demo | Dónde se ve | Schema hoy | Mapeo propuesto | Decisión |
|---|---|---|---|---|
| Nombre / apellido por separado (professional) | `#page-professional-profile` | `users.name` (un string) | Parsear `name`, o columnas `first_name`/`last_name` | **Abierta** |
| Documento del professional | `#page-professional-profile` | no existe | ¿DNI en `professionals` o en `users`? | **Abierta** |
| Matrícula | `#page-professional-profile` | `professionals.license_number` | Usar `license_number` | Cerrado (ya existe) |
| Obras sociales del professional (lista) | `#page-professional-profile` | pivote `professional_health_insurance` | No se listan en el perfil. Las asocia `super_admin` (d40) | Cerrado (d40) |
| Nombre / apellido por separado (paciente) | `#page-patient-profile` | `users.name` | Igual que professional | **Abierta** |
| Número de socio | `#page-patient-profile`; card de vincular | no existe | `patients.member_number` nullable | **Abierta** |

Hasta que el dueño cierre: mostrar lo que sí tiene schema. No inventar persistencia para el resto.

---

## 5. Roles y permisos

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
| Cancelar reserva (borrar fila) | Propias | De su agenda | Cualquiera | Cualquiera |
| Marcar Atendido / Ausente (D7) | No | De su agenda | Cualquiera | Cualquiera |
| Marcar cirugía Atendida / Ausente (d52) | No | Propias | Cualquiera | Cualquiera |
| Cargar franja corta (classic) | No | Propias | Cualquier professional | Cualquier professional |
| Programar horarios N×M | No | Propias | Cualquier professional (modal agenda → programar, d32) | Cualquier professional |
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
| `own.appointments.view` | `GET /paciente/mis-turnos`, `GET /paciente/mis-turnos/historial` | patient |
| `own.appointments.cancel` | `DELETE /appointments/{appointment}, /appointments/{appointment} o /appointments/{appointment}` (alcance propio) | patient, professional |
| `appointments.cancel` | mismo DELETE (cualquier reserva) | admin, super_admin |
| `own.appointments.attendance` | `PATCH /appointments/{appointment}/attendance` (reservas de su agenda, D7) | professional |
| `appointments.attendance` | mismo PATCH (cualquier reserva) | admin, super_admin |
| `own.appointments.reschedule` | `GET /appointments/{appointment}/reschedule-options` + `PATCH /appointments/{appointment}/reschedule` (reservas de su agenda, solo huecos libres, d51) | professional |
| `appointments.reschedule` | mismos endpoints (cualquier reserva, + sobreturno) | admin, super_admin |
| `own.agenda.view` | `GET /profesional/agenda` (`date`, `panel`, `patient_id`), `GET /profesional/buscar/mis-turnos` | professional |
| `own.appointments.assign` | `GET /professionals/{professional}/slot-options` (propia), `GET /patients/search` (vinculados), `POST /appointments` (d45) | professional |
| `appointments.assign` | `POST /appointments`, `GET /patients/search`, `slot-options` con `canOverbook` (d45; modal **Asignar turno** / **Cargar sobreturno** / huecos de la timeline staff del catálogo, d42/d46) | admin, super_admin |
| `own.patients.view` | `GET /profesional/mis-pacientes`, `GET /patients/{patient}` (solo vinculados) | professional |
| `own.patients.link` | `POST /profesional/mis-pacientes` | professional |
| `patients.link` | `POST /professionals/{professional}/patients` | admin, super_admin |
| `own.agenda.settings.update` | bloque agenda en `GET /settings/profile`; `PATCH /agenda/settings`; `GET /profesional/configuracion/agenda` redirect → perfil | professional |
| `own.availability.create` | `POST /agenda/windows` | professional |
| `availability.create` | `POST /professionals/{professional}/windows` | admin, super_admin |
| `own.availability.program` | `GET\|POST /profesional/programar` | professional |
| `availability.program` | `GET /admin/profesionales/{professional}/programar`, `POST /professionals/{professional}/windows/program` | admin, super_admin |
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
| `own.surgeries.view` | `GET /profesional/cirugias`, `GET /profesional/cirugias/calendario`, `GET /profesional/cirugias/{surgery}/programar`, `GET /profesional/buscar/mis-cirugias` | professional |
| `own.surgeries.create` | `GET /profesional/cirugias/crear`, `POST /profesional/cirugias`, `GET /profesional/cirugias/pacientes` | professional |
| `own.surgeries.schedule` | `GET\|POST /profesional/cirugias/{surgery}/programar` | professional |
| `own.surgeries.attendance` | mismo PATCH (solo cirugías propias, d52) | professional |
| `admins.manage` | `GET /admin/administradores`, `GET /admin/administradores/crear`, `POST /admins` | super_admin |
| `patients.catalog.view` | `GET /admin/pacientes`, `GET /patients/{patient}`, `GET /patients/{patient}/agenda` | admin, super_admin |
| `patients.create` | `GET /patients/create`, `POST /patients` | admin, super_admin |
| `specialties.manage` | `GET /admin/configuracion`, `GET /admin/configuracion/especialidades` (incluye `/crear` y `/{specialty}/editar`), `POST /specialties`, `PATCH /specialties/{specialty}`, `DELETE /specialties/{specialty}`, `PATCH /professionals/{professional}/specialties` | super_admin |
| `health_insurances.manage` | `GET /admin/configuracion/obras-sociales` (incluye `/crear` y `/{healthInsurance}/editar`), `POST /health-insurances`, `PATCH /health-insurances/{healthInsurance}`, `DELETE /health-insurances/{healthInsurance}`, `GET /admin/profesionales/{professional}/obras-sociales`, `PATCH /professionals/{professional}/health-insurances`, `PATCH /patients/{patient}/health-insurance` | super_admin |
| `clinic.manage` | `GET\|PATCH /admin/configuracion/sanatorio`, `POST /admin/configuracion/sanatorio/excepciones`, `DELETE /admin/configuracion/sanatorio/excepciones/{id}` | super_admin |

Dos familias de URL (no unificar con `{professional}` en el portal del paciente):

- Portal **propio**: professional/paciente implícito (`ProfessionalService::forUser` / `PatientService::forUser`). Permiso `own.*`. Páginas bajo `/profesional`.
- Staff **cualquier professional**: catálogo `/admin/profesionales` + modal agenda/info + wizard `…/programar`; acciones `POST`/`PATCH`/`DELETE` en `/professionals/{professional}/…`. Permiso **sin** prefijo `own.`.

`create` ≠ `program`: `*.availability.create` = franja corta (d16); `*.availability.program` = N×M (d25). Duración de agenda: solo `own.*` (no hay any). Assign: `own.appointments.assign` (professional, solo vinculados) y `appointments.assign` (staff, cualquier paciente, d42).

El permiso autoriza **entrar a la familia** de endpoint. La policy / `assertOwnedBy` autoriza **sobre qué** professional o cita. `own.*` exige que `$user->professional` (o `patient`) coincida. El any autoriza el `{professional}` de la ruta.

Implementación: `App\Enums\Permission` + middleware `permission:` + policies. `AppointmentPolicy`: `reschedule` (`appointments.reschedule` cualquiera; `own.appointments.reschedule` solo el professional de la agenda, d51), `cancel` (`appointments.cancel` cualquiera; `own.appointments.cancel` paciente dueño o professional de esa agenda; D5 + `starts_at > now` en el service); `markAttendance` (`appointments.attendance` cualquiera; `own.appointments.attendance` professional de esa agenda; `starts_at <= now` en `AppointmentService::setAttendance`, D7). `AvailabilityWindowPolicy`: `create` / `delete`. Book: `appointments.book`. Assign: `own.appointments.assign` + dueño de la agenda + paciente en `professional_patient`; staff: `appointments.assign` sobre el `{professional}` de la ruta, cualquier paciente (`AppointmentService::assignAsStaff`). Nav de zona: cada ítem si `auth.user.permissions` incluye el permiso; shell portal vs admin puede usar `portal.home` + rol para chrome.

---

## 6. Reglas de negocio

- **Calcular huecos**: para cada franja del professional, partir `[starts_at, ends_at)` en trozos de `slot_duration_minutes`. Remanente incompleto al final de la franja: **descartar**. Ofrecer solo trozos futuros que **no solapen** ninguna reserva de ese professional (`AvailabilityService::calculateSlots`). Eso es lo que el **médico** ve como huecos libres (agenda / assign): todos los trozos, incluidas dos franjas el mismo día. El **paciente** no ve esa lista completa: de esos mismos huecos, `nextOfferableSlotPerDay` deja **uno por día civil** (el primero futuro sin solape, zona d17). Dos windows 09:00–11:00 y 14:00–16:00 = una fila a las 09:00 si está libre; cuando 09–11 se llena, la oferta del día pasa a 14:00. Lista y calendario del wizard usan esa misma oferta (d19/d39). Prohibido recortar `calculateSlots` para “devolver uno”: la agenda dejaría de ver el resto.
- **Reserva atómica (paciente)**: **INSERT** en `appointments` (`professional_id`, `patient_id`, `specialty_id`, `starts_at`, `ends_at`) en `AppointmentService::book` (no `assign`), dentro de una transacción. El cliente envía el `starts_at` del único hueco ofertado que vio; el `specialty_id` es una especialidad **actual** de ese professional (d38). El servidor:
  1. `lockForUpdate` de **todas** las `availability_windows` del professional que solapan ese día civil (d17). Una sola window no serializa el overflow 11:00 → 14:00.
  2. Recalcula el primer hueco libre de **ese** día (todas las franjas del día, mismas reglas d11 por trozo, `nextOfferableSlotPerDay`).
  3. Si el `starts_at` pedido **es** ese primero → INSERT (`ends_at = starts_at + slot_duration_minutes`) + `firstOrCreate` `professional_patient` (D21).
  4. Carrera: pidieron el que veían y ya no es el primero del día → INSERT en el primer hueco libre **actual del mismo día** (más tarde en la misma window o inicio de la siguiente). Unique `(professional_id, starts_at)` es red de seguridad: si choca, reintentar el siguiente del mismo día **en la misma transacción** (mismo HTTP request; sin job ni cola).
  5. Skip: el `starts_at` pedido está **después** del primer hueco libre del día (14:00 con 09:00 libre, o 09:40 con 09:00 libre) → “El turno ya no está disponible”. Da igual que 14:00 sea inicio de otra window.
  6. Día sin más hueco libre → el mismo 422. **No** saltar al día siguiente ni a otro professional.

  Prohibido “leer hueco y después insertar” sin lock + unique. Prohibido pre-materializar `appointments` `available`. El toast de éxito usa el horario **persistido** (hora de pared d17), no el `starts_at` clickeado si hubo overflow.
- **Asignar (professional)**: mismo INSERT + `firstOrCreate` vía `AppointmentService::assign`. Valida `isBookableSlot` (d11) + unique `(professional_id, starts_at)` como candado. **No** aplica “primero del día” ni overflow: el médico puede asignar 14:00 con 09:00 libre y dejar agujeros. Solo hueco calculado futuro de **su** agenda. Solo paciente **ya vinculado**. Elige una especialidad de **su** catálogo (d38). Si no está vinculado → “Solo podés asignar pacientes ya vinculados.”
- **Cancelación**: **DELETE** de la reserva (D6). Policy D5. Solo `starts_at > now()`. **No** toca `professional_patient` ni `availability_windows`. UI: modal “Cancelar turno” / “¿Cancelar este turno? El horario volverá a estar disponible.”
- **Vínculo manual**: `firstOrCreate`; professional solo a sí mismo; admin indica el professional. Candidatos ≥ 2 caracteres.
- **Franja corta (classic)**: inserta un `availability_window` de duración = `slot_duration_minutes`. Validaciones d11 de franja. Professional: solo las suyas. Admin: indica el professional.
- **Programar N×M**: el cliente envía `dates[]` (Y-m-d), `ranges[]` `{start, end}` HH:mm, `block_weekends`. Servidor:
  1. Si `block_weekends`, saca sábados y domingo.
  2. Si no queda día, error.
  3. Arma una ventana datetime por cada (día × rango).
  4. Cada rango debe admitir ≥ 1 hueco (`minutes >= slot_duration_minutes`).
  5. **All-or-nothing**: si alguna ventana es inválida o solapa otra franja (ya persistida o del mismo batch) del mismo professional, **no se inserta ninguna**.
  6. No inserta `appointments`. No es rrule ni job.

  **`AppointmentService::createSlotsFromRange` actual no cubre este flujo** (genera filas `available` de un solo día). El alta v1 escribe `availability_windows`.

- **Borrar franja**: hard delete del window si no hay reservas que solapen ese intervalo. Modal de página. No hay “Eliminar” por cada hueco de 20 min.
- **Alta de professional / admin / registro paciente**: transacción en el service (user + entidad + rol).
- **Home “próximos”**: semana lunes–domingo institucional; reservas futuras; tope 3. Paciente: las suyas. Professional: las suyas (muestra paciente). Vacío: “Esta semana no tenés ningún turno.”

---

## 7. Mapa IA (páginas de portal)

Una fila por cada `#page-*` de paciente y professional. Guest y admin no usan estos ids (login Fortify; admin heredado).

La UI de la demo sigue mostrando listas de horarios; **por detrás ya no hay filas `available`**.

### Paciente

| `#page-*` | Título UI | Qué hace | Nav |
|---|---|---|---|
| `#page-home` | “Hola, {primer nombre}” / “¿Cómo podemos ayudarte hoy?” | CTAs **Reservar turno**, **Buscar profesionales**. Card **Próximos turnos** (3 reservas de la semana) + **Ver turnos** / `+`. En home el nav de ítems se oculta; el brand vuelve al home. | Brand → home |
| `#page-professionals` | Profesionales | Filtros **dentro** del recuadro (d41/d54): primario nombre con lupa; modal **Filtros** con especialidad (arranca en “Todas”). Se listan todos con ≥1 especialidad (d18). Cards: nombre, especialidades, **Abrir ficha** (perfil) y **Ver turnos**. La card **no** navega al click. | Sí |
| `#page-professional-profile` | Perfil del profesional | Modal (no página, d27). Portal paciente: `dl` de §4 + CTA **Ver turnos**. Staff: modal sobre el catálogo con **Editar**. Nav pinta **Profesionales**. | No (hijo) |
| `#page-slots` | Turnos disponibles | Cal + panel. Subtítulo “{professional} · {especialidad}. Elegí un día marcado.” (singular de la especialidad elegida, d38). Si llega `?specialty_id=` válido para ese professional, se prellena; si viene de “Todas” / perfil, hay que elegir entre `professional.specialties` antes de Reservar turno. Sin día: hasta 5 **días** con al menos un hueco (d19); no es una lista de horarios ni hay ViewSwitch. Con día: **un** hueco ofertado (el primero libre de ese día civil, d39) + **Reservar turno** → **Confirmar turno** (d45) → INSERT. Día “con turnos” si queda algún hueco calculado. Staff: agenda en modal del catálogo (d42), no esta página. | No (hijo) |
| `#page-book` | Reservar turno | Una GET `/paciente/reserva`. Steps Cobertura → Especialidad → Profesional → Horario derivados de `coverage` / `specialty_id` / `professional_id` / `date` (d40). Particular = `coverage=particular`. Obra social = `coverage=health_insurance` (toggle Lista / Calendario **local**, d28; no manda `mode`). El paso Especialidad omite especialidades sin profesionales (con obra: solo las de profesionales de esa pivote). **Atrás** vuelve al paso anterior y conserva `coverage`. Paso Profesional: solo con hueco libre; marca **Turno más cercano**. Paso Horario: sin `date` = feed de hasta 12 días, **1** `SlotRow` por día (d19/d39); con `date` = panel de ese día, **1** hueco. Al volver a Lista, GET `/paciente/reserva` con `coverage` + `specialty_id` + `professional_id` **sin** `date`. Lista y cal no divergen. **Reservar turno** llama a `book` (d39) y va a `#page-my` + toast “Reservaste el turno.” extendido con la hora de pared **persistida** (d17). Chrome: siguen `SlotRow` + Reservar; hay menos filas. | Sí |
| `#page-my` | Mis turnos | Arranca en **Semanal**: una tabla desde hoy (sin días pasados), horas a la izquierda y scroll único; 7 días en escritorio, 5, 4 o 2 según el ancho. Navegación solo hacia días futuros. Toggle **Mensual**: mes + timeline del día elegido (días anteriores a hoy deshabilitados); sin reservas, «No tenés turnos próximos.». Click en el bloque abre un modal con fecha, hora, profesional y especialidad; **Cancelar turno** pide confirmación y hace DELETE. Header **Historial de turnos** (outline) y **Reservar turno**. | Sí |
| `#page-my-history` | Historial de turnos | Lista de reservas cuyo `starts_at` ya pasó. Sin Cancelar. Atrás → Mis turnos. Nav pinta **Mis turnos**. | No (hijo) |

### Professional

| `#page-*` | Título UI | Qué hace | Nav |
|---|---|---|---|
| `#page-home` | “Hola, {Dr./Dra. apellido}” / “Gestioná tu agenda y tus pacientes.” | CTAs agenda / Programar / Mis pacientes. Próximos = 3 **reservas** de la semana. | Brand → home |
| `#page-agenda` | Mi agenda | Cal + panel en la misma `GET /profesional/agenda`. Query `panel=day\|load` (omitir = day), `date=` y `month=` (Y-m-d, opcional). El panel sigue en `date`. Cambiar de mes pide los tonos de ese mes (`month`) sin cambiar el día del panel. Panel del día: `DayTimeline` (d43, mismo componente que d42; franjas que solapan el día + reservas, contra la prop `now` del servidor; reemplaza la lista de reservas) + CTA **Cargar sobreturno**, que abre un modal sin reemplazar el panel (d44). `?panel=load` abre el modal de carga al entrar; **Cerrar** lo cierra y deja el panel en `day` sin perder `date` ni `month`. Asignar = click en un hueco de la timeline → **Confirmar turno** con día y horario fijos (d45, d46). **Cancelar turno** en una reserva (DELETE). **Cargar sobreturno** = franja corta (d16). No **Eliminar** en el hueco vacío (d12). Header **Programar horarios**. | Sí |
| `#page-program` | Programar horarios | GET `/profesional/programar` (`month` opcional). Cuándo / Horario en state React (recargar la página = Cuándo; cambiar de mes no resetea el paso). Días con franja o turno no se pintan. Listo **persiste franjas** N×M, no turnos. | Sí |
| `#page-patients` | Mis pacientes | Lista, vincular ≥ 2 caracteres, **Filtros** (obra social que acepta y especialidad propia, d22), **Abrir ficha** (perfil) y **Asignar turno** → `BookingDialog` con el paciente fijo (d45), sin salir de la página. La card no navega al click. | Sí |
| `#page-patient-profile` | Perfil del paciente | Modal `PatientInfoModal` (no página, d27): `dl` de §4. **Asignar turno** sigue como acción de la card en Mis pacientes (d45). | No (hijo) |
| `#page-settings` | (embebido en Mi perfil) | Duración para **partir** franjas al calcular huecos. No modifica franjas ni reservas. Sin ítem propio en la nav. | No (hijo de Mi perfil) |

Admin: home staff `#page-admin-home` (`GET /admin`, d53); capacidades §5 y §8 (franjas para cualquier professional en el modal de agenda del catálogo, d32/d42; catálogo Pacientes para admin+super, d37).

---

## 8. Rutas target

Páginas GET en español; el prefijo de staff queda `admin`, corto. Acciones en inglés, en la raíz (D9). No es un diff de nombres de ruta. Guest `/` = login.

Book **ya no** es un POST sobre un id de turno previo (no hay fila `available`).

### Auth (guest / Fortify)

| Método | Ruta | Notas |
|---|---|---|
| GET | `/` | Redirect a `/login` |
| GET/POST | `/login` | Email + password. Link a registro. **Sin** botones de rol. |
| GET/POST | `/register` | Solo paciente (d13) |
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
| POST | `/appointments` | `AppointmentController@store` (`professional_id`, `starts_at`, `specialty_id`, `patient_id?`) | redirect | INSERT reserva; rol por capability (d45) |
| POST | `/professionals/{professional}/appointments` | `AppointmentController@store` | redirect | alias legado de `POST /appointments` |
| GET | `/professionals/{professional}/slot-options` | `SlotOptionsController@show` (`date`, `month`) | JSON | horarios para todo picker (d45) |
| GET | `/patients/search` | `PatientSearchController@index` (`q`) | JSON | picker de paciente (d45) |
| GET | `/paciente/mis-turnos` | `MyAppointmentsController@index` | `Appointments/Index` | `#page-my` |
| GET | `/paciente/mis-turnos/historial` | `MyAppointmentsController@history` | `Appointments/History` | `#page-my-history` |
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
| GET | `/profesional/programar` | `AgendaProgramController@create` | `Professional/Program` | `#page-program` (`month` opcional, Y-m-d; paso Horario en state; no `/profesional/programar/hours`) |
| POST | `/agenda/program` | `AgendaProgramController@store` | redirect | N×M franjas |
| GET | `/profesional/mis-pacientes` | `MyPatientsController@index` | `Professional/MyPatients` | `#page-patients` |
| POST | `/my-patients` | `MyPatientsController@store` | redirect | vincular |
| GET | `/profesional/configuracion/agenda` | redirect → `profile.edit` (`/settings/profile`, d20) | compat |
| GET | `/settings/profile` | `Settings\ProfileController@edit` (si `own.agenda.settings.update` + ficha professional: prop `slot_duration_minutes`) | `Settings/Profile` | Mi perfil (+ agenda) |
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
| GET | `/admin/profesionales/{professional}/programar` | `Admin\ProfessionalWindowController@createProgram` | `Professional/Program` (`availability.program`, d32; Atrás → `?agenda=`) |
| GET | `/professionals/create` | `Admin\ProfessionalController@create` | JSON (`specialties`, `healthInsurances`; sin Inertia; `professionals.create`) |
| GET | `/professionals/{professional}/agenda` | `ProfessionalSlotsController@agenda` | JSON (misma carga que horarios staff, d42; `appointments.catalog.view`) |
| POST | `/professionals` | `Admin\ProfessionalController@store` | redirect a la lista |
| POST | `/professionals/{professional}/windows` | `Admin\ProfessionalWindowController@store` | redirect (franja) |
| POST | `/professionals/{professional}/windows/program` | `Admin\ProfessionalWindowController@program` | redirect a `/admin/profesionales?agenda={id}` (N×M) |
| DELETE | `/professionals/{professional}/windows/{window}` | `Admin\ProfessionalWindowController@destroy` | redirect (borrar franja; `availability.delete`) |
| POST | `/professionals/{professional}/appointments` | `AppointmentController@store` | redirect (alias legado; d45) |
| POST | `/professionals/{professional}/patients` | `Admin\ProfessionalPatientController@store` | redirect |
| PATCH | `/professionals/{professional}/specialties` | `Admin\ProfessionalSpecialtyController@update` | redirect al listado (d27) |
| PATCH | `/professionals/{professional}/health-insurances` | `Admin\ProfessionalHealthInsuranceController@update` | redirect al listado (`health_insurances.manage`; d40) |
| GET | `/admin/profesionales/{professional}/obras-sociales` | `ProfessionalProfileController@healthInsurances` | JSON `{ healthInsurances }` (`health_insurances.manage`) |
| GET | `/admin/administradores` | `Admin\AdminController@index` | `Admin/Admins` (`admins.manage`) |
| GET | `/admin/administradores/crear` | `Admin\AdminController@create` | `Admin/Admins` con `creating` (modal abierto, d35) |
| POST | `/admins` | `Admin\AdminController@store` | redirect a la lista |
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

## 9. Chrome

Fuente visual de tokens: [`design.md`](design.md) (modern-minimal, blanco clínico, CTA azul filled, Inter Tight + IBM Plex Sans / Mono para horas). **No** llevar al Laravel el selector de cinco pieles ni el chip “DEMO” ni los mock-pickers.

Patrón de chrome de **portales Pruebas**:

1. **Sidebar** (wordmark + logo, nav de rol, pie nombre + rol + **Cerrar sesión**). En `#page-home` el listado de nav se oculta; el brand vuelve al home.
2. **`page-header`**: ruta **Inicio › … › Página** (d58; la página es el h1) + **steps** o contexto vivo; `header-actions`. Variante con **Atrás** (solo wizards).
3. **Recuadro** `center-stage` → `professional-results`: filtros **dentro** con toolbar + panel (d41). Mismo recuadro en catálogos admin (d36).
4. **`agenda`**: `cal` + `panel`.
5. **`steps` / `step-pill`**: wizard paciente (3) y Programar (2).
6. **Toasts** flotantes (`ok` / `warn` / info).
7. **Confirm** de página: cancelar reserva / borrar franja (`danger`).

Calendario: D L M X J V S. Paciente: Sin turnos / Con turnos (días con hueco libre o con reserva, según la pantalla). Professional: Sin turnos / Con turnos libres / Sin turnos libres.

Mobile (&lt; 1200px): topbar con la ruta de la página (marca solo en las homes, d58) + **barra inferior** (3 destinos diarios por rol + «Más» con el resto del mapa y la cuenta; ver design.md «Mobile chrome»). Desktop (≥ 1200px): sidebar. CTA: verbo primero.

---

## 10. Diffs respecto al Laravel anterior (ex `DESIGN.md`)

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

---

## 11. Tests mínimos requeridos

Feature tests (PHPUnit, `RefreshDatabase`, MySQL `testing`).

1. Registro público crea user + patient + rol `patient`, o adjunta por mail una ficha con `user_id` null (mismo `patients.id`; no nace un segundo Patient). Mail de un user ya existente, o dni/fecha distintos de esa ficha → 422 y cero escrituras.
2. Paciente filtra por especialidad y/o nombre. Sin especialidad concreta (default “Todas”) se listan todos los que tienen ≥1 especialidad; un professional en cero no aparece.
3. Paciente ve **un** hueco ofertado por día civil: el primero futuro sin solape de `calculateSlots` (`nextOfferableSlotPerDay`, d39). GET `/paciente/profesionales/{id}/slots?date=` de una franja de 1 h / duración 20 → `slots.length === 1` y `starts_at` = inicio de la franja, no 3. GET `/paciente/reserva` y GET `/paciente/profesionales/{professional}/horarios?date=` el mismo día con dos windows → `has('slots', 1)` (el más temprano), nunca 2. GET `/paciente/reserva` sin `date`: a lo sumo un slot por Y-m-d, tope 12 días. No ve filas `available` porque no existen. GET `/profesional/agenda?date=&panel=assign` sigue exponiendo **todos** los huecos (3 en window de 1 h; 09:00 y 14:00 si hay dos windows).
4. Reserva exitosa: **INSERT** `appointments` con `patient_id` y `specialty_id` de catálogo de ese professional; existe `professional_patient`; **no** se crea una fila previa. Toast con horario de pared persistido.
5. Dos pacientes POSTean el mismo `starts_at` ofertado, día con ≥2 huecos (una o dos windows): el primero se queda ese; el segundo **INSERT** en el siguiente hueco libre **del mismo día** (09:20, o 14:00 si 09–11 ya no tiene); 2 filas; el segundo **no** 422.
6. Paciente no reserva pasado, ni un horario que no es hueco de una franja, ni uno que solapa otra reserva. Skip: POST 09:40 o 14:00 con 09:00 libre → 422 «El turno ya no está disponible» (aunque 14:00 sea otra window). Día agotado → 422; **no** se crea en el día siguiente.
7. Cancelación paciente / professional / admin: la fila de reserva **desaparece**; la franja **sigue**; `professional_patient` **persiste**; el hueco se vuelve a ofrecer. Post-cancel, GET `/paciente/profesionales/{professional}/horarios?date=` ve **1** hueco ofertado, no los 3 internos.
8. Paciente no cancela ajenos (403).
9. Professional ve solo su agenda; no crea franjas para otro professional.
10. Franjas: no `ends_at <= starts_at`, no más cortas que la duración, no solapadas con otra franja del mismo professional.
11. No se borra una franja que tiene reservas que solapan; una reserva no se borra con el endpoint de franjas (se cancela).
12. Admin busca turnos (`GET /admin/buscar/turnos`, pasados y futuros).
13. Rutas admin 403 para paciente y professional; `/admin/administradores`, `/admin/administradores/crear`, `/admin/configuracion` y `/admin/configuracion/especialidades` (y `/crear`, `/editar`) 403 para admin. Admin **sí** entra a `/admin/pacientes` y `/patients/create` (d37).
14. Alta de professional por admin: user + professional + rol en transacción.
15. Alta manual de vínculo: professional a sí mismo; no a otro (403); admin a cualquiera; duplicado idempotente.
16. Professional ve solo sus pacientes; búsqueda por nombre, DNI o correo (`patients.name`, `patients.dni`, `patients.email`), también fichas con `user_id` null.

**Nuevos (portales + modelo):**

17. **Post-login / post-registro:** `portal.home` → homes de portal; sin ese permiso (admin / super_admin) a `/admin`, que renderiza `Admin/Home` (d53). Professional 403 en `POST /admin/profesionales/{id}/windows/program` (aunque sea su id); admin/patient/super_admin 403 en `GET /profesional/programar`.
18. **Wizard:** el paso Especialidad omite las que no tienen profesionales; especialidad filtra profesionales **con hueco libre** (sin agenda/huecos no aparecen); Atrás en Professional vuelve a Especialidad (`GET /paciente/reserva`) y en Horario a Professional (`GET /paciente/reserva?specialty_id=`); el paso Professional marca `nearest_professional_id` (hueco libre más próximo) y lo lista primero; reservar en Horario = INSERT + pivote con `specialty_id` = la del paso 1 (aunque el professional tenga otras).
19. **Programar multi-día:** N×M **franjas** persistidas, cero `appointments`; all-or-nothing; fines de semana bloqueados no generan filas. Remanente se descarta al **calcular** huecos. **No** usar `createSlotsFromRange` como implementación.
20. **Assign:** INSERT sobre hueco calculado con `specialty_id` del catálogo del professional; no-vinculado falla; unique si dos assign/book pisan el mismo inicio (aunque manden otra especialidad). Assign **sí** inserta un hueco que no es el primero del día (09:40 o 14:00 con 09:00 libre).
21. **Perfiles:** paciente ve professional; professional ve paciente vinculado (403 si no).
22. **Admin** puede persistir, programar y borrar franjas para un professional que no es él (`GET /admin/profesionales/{id}/programar`, `DELETE /professionals/{id}/windows/{window}`, d32).
23. **Historial de turnos:** `/paciente/mis-turnos` solo futuras; `/paciente/mis-turnos/historial` solo pasadas del paciente; professional 403. Buscador (d49) — Admin: `/admin/buscar/turnos` pasados y futuros. Professional: `/profesional/buscar/mis-turnos` pasados y futuros scoped; `/profesional/buscar/mis-cirugias` = todos los estados scoped.
24. **Especialidades (super_admin):** `/admin/configuracion`, `/admin/configuracion/especialidades`, `/admin/configuracion/especialidades/crear` (JSON `[]`, sin Inertia) y `/admin/configuracion/especialidades/{id}/editar` 403 para paciente, professional y admin; super_admin ve el hub (con `overview`: conteos y horario, d57; sin `health_insurances.manage` o `clinic.manage` falta esa clave), el catálogo, el alta (JSON) y el edit; crea (unique), renombra (unique ignora el propio id), sincroniza `professional_ids` (un professional puede quedar en 0), elimina con o sin profesionales (cascade de `professional_specialty`; el professional permanece) **salvo** si hay `appointments` que la referencian (d34/d38: no borra especialidad ni reservas). El alta de professional puede usar los `specialty_ids` del id recién creado y sigue exigiendo ≥1. `PATCH /professionals/{professional}/specialties` 403 sin `specialties.manage`; super_admin sincroniza desde el modal de ficha del catálogo (puede dejar 0). El CTA **Editar** especialidades solo si ese permiso (d27).
25. **Pacientes vs staff (d37):** `GET /admin/pacientes` lista Patient y no professional/staff; `GET /admin/administradores` lista staff y no professional/patient. Administradores 403 para `admin`; Pacientes OK para `admin` y `super_admin`.
26. **Alta de paciente:** `POST /patients` con `with_account` true crea user + patient + rol; la sesión sigue siendo el staff. Con `with_account` false (default del formulario) crea solo la ficha, sin `users` ni rol. Email/DNI duplicados fallan validación. El rol `admin` puede alta y catálogo de Pacientes.
27. **Sin páginas individuales:** `GET /admin/pacientes/{id}`, `GET /paciente/profesionales/{id}` y `GET /profesional/mis-pacientes/{id}` → 404. `GET /patients/{patient}`: staff 200 con DNI y obras; professional 200 solo si vinculado (sin obras), 403 si no; patient 403.
28. **Sanatorio (d48):** `GET|PATCH /admin/configuracion/sanatorio` y `POST|DELETE …/excepciones` 403 (redirect) para paciente, professional y admin. super_admin guarda días (ISO, al menos uno) y horario (`opens_at` < `closes_at`). Con el domingo cerrado, programar ese día no inserta franjas. Con apertura 08:00 y cierre 18:00, una franja 07:00–09:00 se rechaza y una 08:00–10:00 se guarda. El bloque corto fuera de horario o en día cerrado también se rechaza. Default: los 7 días, 07:00–21:00. Una excepción cerrada en un día abierto rechaza franjas y no ofrece huecos de las franjas ya guardadas; una excepción con otro horario solo deja huecos y franjas nuevas dentro de ese rango. Una fecha duplicada falla. Quitar la excepción vuelve al horario semanal.
29. **Home staff (d53):** admin y super_admin ven `Admin/Home` en `GET /admin`; paciente y professional vuelven a su home. `appointments` = hasta 3 reservas de hoy desde ahora (cualquier professional, `starts_at` asc; ni las ya empezadas ni las de mañana); `surgeries` = hasta 3 `scheduled` de hoy.

---

## 12. Protocolo ante ambigüedad

Si durante la implementación aparece una decisión no cubierta, **no improvisar**: preguntar al dueño y registrar en §2.

Abiertos: campos de §4 “Campos demo sin schema”. Ante duda de IA: **gana este archivo**. Visual: [`design.md`](design.md).

Calidad: `sail artisan test`, Pint, `yarn build` / `lint` al tocar TS (cuando exista el app).

---

Siguiente chat: alinear Laravel a new-design.md.
