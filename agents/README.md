# agents/ — contexto para agentes

Cargá **solo** lo que la tarea necesita. Cada archivo se lee solo; no hace falta leer todo.

## Qué leer según la tarea

| Tarea | Leé |
|---|---|
| Cualquier tarea (siempre) | [system/environment.md](system/environment.md) y [system/workflow.md](system/workflow.md) |
| Código PHP / estructura / nombres | [system/conventions.md](system/conventions.md) |
| Cambiar un input, select, búsqueda u hora | [frontend/forms.md](frontend/forms.md) (+ [frontend/tokens.md](frontend/tokens.md) si tocás colores o tamaños) |
| Botones | [frontend/buttons.md](frontend/buttons.md) |
| Modales, toasts, estados de carga, paginación | [frontend/dialogs.md](frontend/dialogs.md) |
| Sidebar, barra mobile, header de página, breadcrumbs | [frontend/layout.md](frontend/layout.md) |
| Calendario, panel del día, timeline | [frontend/calendar.md](frontend/calendar.md) |
| Listas, cards, toolbar de filtros | [frontend/lists.md](frontend/lists.md) |
| Colores, tipografía, espacios, radios, sombras | [frontend/tokens.md](frontend/tokens.md) |
| Regla de negocio de un tema | el archivo del tema en `business/` (tabla de abajo) |
| Buscar una decisión `dNN` | [business/decisions.md](business/decisions.md) |

`frontend/` no tiene reglas de negocio: describe componentes y estilo. Si la tarea además toca una regla (quién puede hacer qué, qué se guarda, qué muestra una página), sumá **solo** el archivo de `business/` de ese tema.

## business/ por tema

| Tema | Archivo |
|---|---|
| Qué es el producto, alcance v1, decisiones de base | [business/overview.md](business/overview.md) |
| Tablas, columnas, relaciones | [business/data-model.md](business/data-model.md) |
| Roles y permisos | [business/permissions.md](business/permissions.md) |
| Rutas | [business/routes.md](business/routes.md) |
| Franjas, huecos, agenda del profesional, horario del sanatorio | [business/availability.md](business/availability.md) |
| Turnos: reservar, asignar, cancelar, estados, reprogramar, buscador | [business/appointments.md](business/appointments.md) |
| Pacientes, registro, vínculo profesional–paciente | [business/patients.md](business/patients.md) |
| Profesionales, especialidades, fichas | [business/professionals.md](business/professionals.md) |
| Obras sociales | [business/health-insurances.md](business/health-insurances.md) |
| Cirugías | [business/surgeries.md](business/surgeries.md) |
| Home staff, catálogos admin, configuración | [business/staff.md](business/staff.md) |
| Páginas por rol, navegación, chrome, uso de UI por página | [business/pages.md](business/pages.md) |
| Tests mínimos requeridos | [business/tests.md](business/tests.md) |

Requisitos originales del sanatorio (datos a pedir, obras sociales, servicios y staff): [../docs/](../docs/).

## Referencias `§N` en textos viejos

Las decisiones conservan su texto original, que cita secciones de la ex `new-design.md`: §1 alcance y §10 diffs → `business/overview.md` · §2 decisiones → `business/decisions.md` · §3 stack → `system/conventions.md` · §4 → `business/data-model.md` · §5 → `business/permissions.md` · §6 reglas → la sección «Reglas de negocio» del archivo del tema · §7 y §9 → `business/pages.md` · §8 → `business/routes.md` · §11 → `business/tests.md` · §12 → `system/workflow.md`. Las menciones a `design.md` apuntan a `frontend/`; a `cirugias.md`, a `business/surgeries.md`.

## Mantener esto ordenado

- Una regla vive en **un** archivo. Si cambia, se edita ahí; no se copia.
- Decisión nueva: siguiente `dNN` libre, en el archivo del tema, y una fila en `business/decisions.md`.
- Regla visual nueva: en `frontend/`, sin nombres de páginas ni de roles. El uso por página va en `business/pages.md`.
