# Diálogos y feedback: modales, toasts, acciones async, paginación

## Dialog actions

Every dialog closes with an icon-only outline **Cerrar** (X) in the **top-right corner** of the header; there is no “Volver” in dialogs. The footer holds only actions, right-aligned, primary “Confirmar” last (min width 6.5rem); no footer when there are no actions.
If destructive: OK becomes `.btn-danger` and **initial focus is Cerrar**. Cerrar / Escape / backdrop = false.

Dialog behaviour (one base, `ConfirmDialog`):

- Rendered in a portal on `<body>`; the app shell and lower stacked dialogs become `inert`; Tab is trapped; focus returns to the opener on close.
- **Phone (<768px):** `confirm` / `info` rise as a **bottom sheet** (full width, rounded top, safe-area padding); `workspace` (dialogs that hold a calendar/timeline or a multi-step task) is **full screen**. Footer actions stack full width, primary on top.
- **md+:** centered and inset from the viewport (26rem / 40rem / 72rem).
- **`drawer`** (Refinar búsqueda): bottom sheet on phone like `info`; from md a full-height panel on the right edge (26rem), sliding in from the right.
- **Rule — a desktop modal mirrors its phone view** (dueño, 2026-12-03): what is a modal on desktop uses the **same layout and interaction as on phone**, just centered and narrower — no separate desktop arrangement (no side-by-side calendar | panel, no extra sections). Build the content once, phone-first, and reuse it at every width (e.g. `AgendaDayView compact` in `AgendaDialog`, ~34rem wide). Pages may still use wider md+ layouts.

## Feedback (locked — not silent)

**Not** silent-success. Product UI follows this, not flash/Inertia-only.

- **Toast**: top-right; on desktop near the top (`0.75rem`); under `<1200` clears the mobile topbar via `calc(var(--app-frame) + var(--mobile-header-h) + … + safe-area)`. Radius-card, `--text-sm` weight 500, 3400ms (warn 6000ms). `info` = ink + accent-ink; `ok` = accent; `warn` = danger + white. Slide from the right. Only action: an icon “Cerrar aviso”. The live region is always mounted and portaled to `<body>` (above dialogs). Validation errors already shown inline next to their field are **not** repeated in the toast; the toast then just says “Revisá los campos marcados.”
- **Confirm modal**: page-level, not `window.confirm`. Paper dialog, radius-card, hairline, `--shadow-lg`. Backdrop `--color-scrim` (`oklch(22% 0.02 255 / 0.42)`). Title display `--text-md`; message ink-2. See «Dialog actions» above.
- **Async actions (one rule)**: create → confirmation with a summary or a form dialog; destructive → confirm `danger` (focus starts on Cerrar); **every** async action shows pending: the triggering button is disabled, `aria-busy`, and its label switches to a gerund («Guardando…», «Vinculando…»). No double submits. Data a dialog needs is loaded with `useJsonResource`; a failed load shows «No se pudieron cargar los datos.» + **Reintentar** (`ResourceState`).
- **Pagination**: one `Pagination` (nav «Paginación»): Anterior | «Página X de Y» + total | Siguiente, outline `sm` buttons with text (never icon-only). Hidden with a single page. Phones (<640px): compact row ‹ «Página X de Y» › with 44px icon-only arrows (`aria-label`), disabled at the ends; the total and range go above the list (`ListSummary`: «N pacientes» · «1–25» mono).
- **Load more** (`LoadMoreButton`): in pickers and dialogs whose results load as JSON, one outline `sm` button «Ver más» («Cargando…» while busy) centered under the results appends the next page; hidden when there is none.
- **Route loader**: 3px top bar, accent → `oklch(62% 0.16 230)` gradient; main dims to 0.55 and ignores pointer while loading.

---

