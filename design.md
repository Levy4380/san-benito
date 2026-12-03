# Design — San Benito

A locked visual design system for the Clínico skin. Product rules live in `new-design.md`. Every page redesign reads this file before emitting UI. Do not regenerate per page — amend this file when the system needs to grow.

Skin: **Clínico only** (light). No theme picker. No other skins.

## Genre
modern-minimal

## Tone
austere · clinical white · blue signal CTAs

## Macrostructure family
- Auth: austere single-column card on a paper band (logo + establishment + form)
- App home: centered hero (watermark + greeting + stacked CTAs + this-week preview)
- App pages: Index-First — `page-header` then one content stage (calendar / results recuadro / list)

There is no marketing / institutional site.

## Theme · Clínico (light)

Vibe: `clinical white, blue CTAs, austere`
Axes: light / geometric-sans / cool

### Color tokens

Hue 255 throughout except danger (hue 25) and calendar “full” (hue ~55).

| Token | Value | Use |
| --- | --- | --- |
| `--color-paper` | `oklch(99% 0.006 255)` | Main canvas, cards, inputs, filled outline buttons |
| `--color-paper-2` | `oklch(96.5% 0.01 255)` | Page frame behind the app, nested panels, filter/auth wells |
| `--color-paper-3` | `oklch(93.5% 0.014 255)` | Idle step-pill tracks |
| `--color-ink` | `oklch(22% 0.02 255)` | Body text, outline-button text, toasts (info) |
| `--color-ink-2` | `oklch(48% 0.016 255)` | Subtitles, hints, idle nav, labels |
| `--color-rule` | `oklch(88% 0.012 255)` | Hairline borders (`--rule-hair`) |
| `--color-accent` | `oklch(47% 0.16 255)` | Primary fill, active nav, selected day, step “on”, success toast |
| `--color-accent-ink` | `oklch(99% 0.004 255)` | Text/icon on accent (and on ink toasts) |
| `--color-accent-soft` | `oklch(92% 0.045 255)` | Selected cards, done step track, picker hover |
| `--color-focus` | `oklch(52% 0.18 255)` | Focus ring only |
| `--color-danger` | `oklch(52% 0.18 25)` | Destructive buttons, error text, warn toasts |

Accent occupies ≤ ~5% of the viewport (CTAs, active nav, selected calendar day, step “on”). Never wash a page in accent.

Hardcoded calendar tones (not tokens — keep these hex/oklch pairs):

| Day | Background | Ink |
| --- | --- | --- |
| Default / empty | `oklch(90–92% 0.005–0.008 260)` | `oklch(40% 0.02 260)` (≥4.5:1) |
| Has bookings (`tone-has`) | `oklch(88% 0.06 250)` | `oklch(32% 0.08 250)` |
| Full (`tone-full`) | `oklch(88% 0.12 55)` | `oklch(35% 0.1 45)` |
| Selected | `--color-accent` | `--color-accent-ink` + inset white ring |

Muted days (other month): opacity 0.35, not clickable, hidden from assistive tech. Past days of the month: opacity 0.7 (still readable). Today: underlined number + `aria-current="date"`.

Every day button is named with the full date, “hoy”, its legend state and clinic mark (e.g. “miércoles 3 de diciembre, hoy, Con turnos libres”); selection is `aria-pressed`. In paint mode (Programar) Enter / Space toggle a day, so painting is not pointer-only.

Badge / status colours are tokens (`--color-status-{scheduled,past,attended,absent,pending,requested}` + `-ink`), not inline oklch.

### Type tokens

- Display: Inter Tight, weight 600 (headings) / 700 (wordmark “San Benito”). Never italic.
- Body: IBM Plex Sans 400 / 500 / 600
- Mono: IBM Plex Mono 400 / 500 — times, dates, member numbers only
- Display tracking: `-0.02em` on headings; wordmark last line `-0.03em`
- Scale: `--text-xs` 0.75rem · `--text-sm` 0.875rem · `--text-md` 1rem · `--text-lg` 1.25rem · `--text-xl` 1.5rem · `--text-display` `clamp(2rem, 3.5vw, 3rem)` (1.45rem on ≤767px)
- Body size: `--text-md`, line-height 1.45
- Page title: `--text-xl` (≈1.35–1.4rem on tablet/phone)

### Space

4-point named scale: `--space-3xs` 0.25rem · `2xs` 0.5rem · `xs` 0.75rem · `sm` 1rem · `md` 1.5rem · `lg` 2rem · `xl` 3rem.

### Radius

| Token | Value | Applies to |
| --- | --- | --- |
| `--radius-input` | **6px** | Buttons, inputs, selects, nav items, back-link hit, day cells, text-row hover |
| `--radius-card` | **8px** | Surfaces, result recuadros, calendar/panel, toasts, confirm dialog, booking/doctor cards, demo panel |
| `--app-radius` | **0.85rem** | Outer app shell + mobile topbar + bottom tab bar |
| Pill / logo | `999px` / `50%` | Logo disc, user avatar, mock-picker trigger |
| Step node / swatch | 2px | Step-pill bar, calendar legend swatch |

On phones (≤767px) calendar/panel/results may use `calc(var(--radius-card) + 2px)` — do not invent a third token.

### Control size

Shared height for inputs, selects, and adjacent primary buttons:

**Mobile-first (refactor 2026-12):** controls never shrink on phones — touch targets stay ≥44px.

- `--control-h`: **2.75rem** at every width
- `--control-h-sm`: **2.5rem** on phone, **2.25rem** from 768px
- `--control-text`: **1rem** on phone (no iOS zoom on focus), 0.875rem from 768px — inputs, selects, comboboxes
- `--btn-pad-x`: 0.85rem (0.7rem ≤767px); `--btn-pad-y` unused — height is locked, padding-x only
- Button text never drops below `--text-sm` on phone (`btn-sm` is `text-sm` on phone, `text-xs` from md); `btn-xs` is 2.25rem tall on phone
- Input borders use `--color-rule-strong` (≥3:1 on paper, WCAG 1.4.11); `--color-rule` stays for hairlines and surfaces
- Filter “Buscar” and header actions match `--control-h`

### Shadow

`--shadow-color`: `oklch(22% 0.02 255 / 0.14)`
- `--shadow-sm`: `0 1px 2px` — default primary buttons
- `--shadow-md`: `0 6px 18px`
- `--shadow-lg`: `0 10px 28px` — toasts, confirm dialog

Outline / small / in-row buttons: **no shadow**. Programar / Mi agenda sticky footers (Continuar, day CTAs): **no shadow** — hairline top only.

### Motion

- `--ease-out`: `cubic-bezier(0.16, 1, 0.3, 1)`
- `--dur-short`: 180ms
- Page enter: opacity 0.55 → 1 in `--dur-short` (none on reduced-motion: opacity-only ≤150ms)
- App pages: no entrance reveals besides that fade
- Buttons: color / border / shadow in `--dur-short`; **active = `translateY(1px)`**; never bounce, never scale
- Hover on filled buttons: `filter: brightness(1.05)` (not a color rewrite)

### Focus

`--focus-ring`: `2px solid var(--color-focus)`, offset 2px (1px on nested search fields). Same ring on `.btn`, `.nav-btn`, `.day`, `.list-row`, `.booking-card`, `.home-card`, `.home-upcoming-item`, inputs, selects.

---

## Buttons — variants and logic

Default class `.btn` is **primary**. Combine with modifiers; do not invent new fills.

### Geometry (all `.btn*`)

- Radius: `--radius-input` (6px)
- Inline-flex, center, gap 0.35rem
- Font: body, weight **500**, size `--text-sm` (xs on phone)
- Border: 1px solid transparent (outline paints the rule)
- Disabled: opacity 0.45, `cursor: not-allowed`, no hover filter

### Primary — `.btn`

Fill `--color-accent`, text `--color-accent-ink`, `--shadow-sm`.
Hover: brightness 1.05. Active: 1px down.

Use for the **one** forward action in a region: Logear (paciente), Reservar, Buscar, Continuar, Crear turno, Guardar, Confirmar, Vincular, Ir a mi agenda, header “Programar horarios” / “Reservar turno”.

Verb first, Spanish: “Ver agenda”, “Reservar”, “Crear horario”, “Continuar”, “Buscar”.

### Secondary / outline — `.btn.btn-outline`

Fill `--color-paper`, text `--color-ink`, border `--color-rule`, no extra shadow beyond the hairline.
Hover: **fills accent** (same as primary) — not a grey wash.
Use for: alternate roles on login, Cerrar sesión, mes ‹ ›, Quitar / Cancelar (non-destructive), Reset, Agregar franja, home secondary CTAs.

### Destructive — `.btn.btn-danger`

Fill `--color-danger`, text `#fff` (not accent-ink).
Use only for patient “Cancelar” a booked appointment, and confirm-dialog OK when `danger: true`. Doctor “Eliminar” / “Cancelar turno” in the demo still uses outline — prefer danger when the action deletes a booking.

### Small — `.btn-sm`

Height `--control-h-sm`, pad-x 0.65rem, `--text-xs`, **no shadow**.
Use inside list/slot rows, header secondary actions, calendar month chevrons (also square — see icon).

### View switcher — Lista / Calendario

One control, not two buttons. Label **Cambiar vista:** (same as a field label) above a hairline track (`border-rule`, paper, radius `--radius-input`, height `--control-h` to match an adjacent header CTA). Two segments (Lucide + label). Active: accent fill + accent-ink. Idle: ink-2, no own border. Header actions align to the control baseline (`items-end`). Wizard Horario and Mis turnos.

### Icon / chevron — `.btn-icon` or `.cal-head .btn-sm`

Square: width = height = `--control-h` (or `-sm`). Pad 0. Glyph size ~1.35–1.45rem. Calendar month buttons are outline `size="icon"` with Lucide `ChevronLeft` / `ChevronRight` (`currentColor`, ~1.35rem, `shrink-0`). BackLink uses Lucide `ChevronLeft` at `1.05em` (`shrink-0`), not a two-border CSS chevron.

Home “+” (`home-upcoming-add`): outline, 2×2rem, weight 600.

### Text link button — `.btn-text`

No border, no fill, accent ink, weight 600, pad 0.35rem 0. Rare; keep for inline “text actions” next to forms, not as a page CTA.

### Ghost nav — `.nav-btn`

Not a `.btn`. Transparent, ink-2, radius 6px, pad 0.55rem 0.65rem, left-aligned.
Hover: ink on `--color-paper`.
Active: **accent fill + accent-ink** (same as primary).
One active item per role nav.

### Back — `.back-link`

Not a `.btn`. No border/fill. Ink-2, weight 500. Hover → accent.
Leading glyph is Lucide `ChevronLeft` (`1.05em`, `shrink-0`) so it scales with the label and does not collapse. On `page-header--back-title`, the back link **replaces** the h1 (same size as the title).

### Home stacked CTAs — `.home-start-cta`

Full width, slightly taller than `--control-h` (+0.25rem), `--text-md`, weight 600.
First is primary; the rest outline. Secondary row (doctor) is a 2- or 3-col grid of outline buttons at weight 500.

### Login role stack

Patient = primary. Doctor and admin = outline. Full-width column. Same heights as `--control-h`.

### Confirm dialog actions

Every dialog closes with an icon-only outline **Cerrar** (X) in the **top-right corner** of the header; there is no “Volver” in dialogs. The footer holds only actions, right-aligned, primary “Confirmar” last (min width 6.5rem); no footer when there are no actions.
If destructive: OK becomes `.btn-danger` and **initial focus is Cerrar**. Cerrar / Escape / backdrop = false.

Dialog behaviour (one base, `ConfirmDialog`):

- Rendered in a portal on `<body>`; the app shell and lower stacked dialogs become `inert`; Tab is trapped; focus returns to the opener on close.
- **Phone (<768px):** `confirm` / `info` rise as a **bottom sheet** (full width, rounded top, safe-area padding); `workspace` (agenda, sobreturno, booking) is **full screen**. Footer actions stack full width, primary on top.
- **md+:** centered and inset from the viewport (26rem / 40rem / 72rem).

### Placement rules

- **Header actions** (`.header-actions`): one primary (optional) + outline siblings; nowrap on desktop, wrap full-width under the title on ≤1199px.
- **Filters**: fields + one primary “Buscar” aligned to the control baseline (`align-items: end`).
- **Lists / slots**: action buttons `flex-shrink: 0` on the right; `btn-sm`.
- **Wizard footer**: primary “Continuar >” (`book-next-btn`) bottom-right of the recuadro; disabled until the step has a selection. On **Programar** phone, sticky Continuar (`WizardStickyCta`). On phone cal flows (Agenda / Book cal / Mis turnos cal / Slots / Cirugías / agenda modals): `CalendarDayLayout` (cal XOR day), never a sheet.
- **In-row vs page**: never put a full `--control-h` primary inside a slot row.

---

## Inputs and checks

- Height `--control-h`, radius 6px, hairline, paper fill, pad-x 0.75rem, `--text-sm`.
- Labels: `--text-sm`, weight 500.
- Time: IBM Plex Mono, tabular nums; `:` separator in ink-2.
- Checkbox `.cal-check`: 1rem box, `accent-color: var(--color-accent)`.
- Errors: `.error` in `--color-danger`. Hints: `.hint` in ink-2.

---

## Chrome

### Frame

`html`/`body` = paper-2. Padding `--app-frame` 0.45rem. Inner shell radius `--app-radius`.
Authed main = paper, same radius. Desktop (≥1200): margin = frame. Mobile (<1200): the body padding is the frame, so main adds no side or bottom margin — only the top gap (`--space-2xs`) that separates it from the topbar. Viewport locked; **only `.main` scrolls**.

Breakpoints: desktop chrome **1200px**; agenda two-column **768px**; filter grids **640px**.

### Sidebar (desktop ≥1200)

Width `--sidebar-w` 16.75rem, transparent over paper-2. Logo disc 3.5rem (white, circular, light shadow) + two-line wordmark (“Sanatorio integral” ink-2 / “San Benito” ink 700).
Nav + foot; foot hairline + name + outline small “Cerrar sesión”.
**Home hides the rail** (grid column 0; nav/foot fade + slide). Logo stays.

### Mobile chrome (<1200)

**Refactor 2026-12 (mobile-first): bottom tab bar replaces the hamburger drawer.**

Three stacked paper blocks separated by `--space-2xs` (the body padding is the frame): **topbar → main → bottom bar**. Only `main` scrolls.

- **Topbar** `--mobile-header-h` (3rem / 2.75rem): the page breadcrumbs (d58: house icon → home, closest parent, current page truncated). Pages without a `PageHeader` (the homes) show the brand instead — small logo + “San Benito”, links home. No hamburger, no avatar. Respects `safe-area-inset-top`.
- **Bottom bar** `--bottom-nav-h` 3.75rem + `safe-area-inset-bottom`: **three daily destinations + “Más”**, icon over label (0.75rem). Active tab: accent label + accent-soft pill behind the icon, `aria-current="page"`.
  - Paciente: Inicio · Reservar · Mis turnos · Más
  - Profesional: Inicio · Agenda · Pacientes · Más
  - Staff: Cirugías · Profesionales · Pacientes · Más
- **Más** opens an `info` dialog (bottom sheet on phone) with the rest of the nav map grouped as in the sidebar (Cirugías children with counts, Buscador, Administración) and the account block (name, role, Mi perfil, Cerrar sesión). “Más” is highlighted when the current page is not one of the three tabs. Navigating closes it.
- One nav map for both chromes: `resources/js/lib/nav.ts` (`navFor` for the sidebar and “Más”, `bottomTabsFor` for the tabs).

Main padding under the topbar: `--space-sm` on all sides (<1200); on phone (≤767) `--space-xs` on all sides so bordered surfaces get the width (d58). `Results` also drops to `--space-xs` horizontally on phone. Shared class fragment: `chromeMainPadClass` in `resources/js/lib/mobile-chrome.ts`.

### Page header

Breadcrumbs, not title + subtitle (d58). Desktop: one row, `Inicio › … › Página` on the left (`--text-lg`; parents ink-2 links, current ink 600 as the `<h1>`), actions on the right, min height `--control-h`. Below 1200 the trail moves to the topbar; the page header keeps only visible content (wizard «Atrás», steps, live context, actions) and the `<h1>` stays in `main` as `sr-only`.

No static subtitles. `description` is only for context that changes with the page (e.g. what is being scheduled).

Back link: only for wizard steps («Atrás»): small `‹ Atrás` row (`--text-sm`, ≥`--control-h-sm` tall) under the trail. Hierarchy («Configuración», «Mi perfil») lives in the breadcrumbs.

Step pills: an ordered list (`aria-current="step"`, “Paso X de Y” for screen readers); equal columns; 2px-radius bar. Idle paper-3; done accent-soft + accent label; on = accent bar + ink weight 600.

Header actions: match `--control-h` next to ViewSwitch on desktop; on phone (≤767) they stack full-width at `--control-h`. ViewSwitch is a radiogroup with arrow-key support.

---

## Surfaces and lists

- `.surface` / `.doctor-results` / `.cal` / `.panel`: hairline, radius-card, paper.
- Results recuadro: filters or heading in a bottom-ruled band, then scrollable grid/list.
- `.slot-row` / `.list-row` / `.doctor-card` / `.booking-card`: hairline, radius-card. Clickable rows/cards hover **border → accent** (doctor selected also gets accent-soft fill).
- Person cards and search toolbars: see `new-design.md` d54 (two-row card with an `accent-soft` chip; magnifier inside the search field; icon-only **Filtros**).
- Names in lists: Inter Tight 600. Times: mono. Meta: ink-2.

---

## Calendar + agenda

Month title centered, capitalize; ‹ › outline icon buttons.
7×6 grid; day cells radius 6px, mono, no inner border.
Legend: 0.55rem swatches, 2px radius.
Desktop / md+: cal | panel (2fr / 3fr), both visible, **no bottom sheet anywhere** (d15: day detail in the right panel). Phone (≤767): calendar **or** day panel — never both. Choosing a day opens the day view and hides the calendar; **‹ Calendario** (BackLink, ≥`--control-h-sm` tall) returns to the month. Shared primitive: `CalendarDayLayout` — rendered **once** (no duplicated phone/desktop trees, so ids and state stay unique). CalendarMonth on phone uses a near-square aspect capped at `50dvh`, aligned to the top of the stage. Programar «Cuándo» follows the same single tree: phone = calendar → toolbar → sticky Continuar; md+ = calendar | panel.

DayTimeline painting (Programar «Horario»): mouse / pen drag a range; on touch the timeline keeps native vertical scroll — a **tap** paints or erases one cell, ranges use the «Desde / Hasta + Agregar franja» form. Hour / band labels ≥0.7rem. Timelines are `role="group"` with an `aria-label`.

Programar paint mode: `cursor: crosshair` on enabled days; selected-day swatch uses accent fill.

Phone list/card density: shared `phoneInteractivePadClass` / `phoneSurfaceRadiusClass` (`calc(var(--radius-card) + 2px)` — not a third radius token).

## Booking (one flow, every role — d45)

Every reservation ends in **Confirmar turno** (`BookingConfirmDialog`, kind `info`: bottom sheet on phone, centered from md). Body: summary card (`dl`, `bg-paper-2`, label column `text-ink-2`, value `font-medium`; day capitalized), then only what is missing — Especialidad (Combobox) and/or Paciente (`PatientPicker`) — and **Cobertura** when the patient has an obra social and the wizard didn't fix it (d40): two radio cards in a 2-col grid (**Particular** | {obra}), checked card `border-accent bg-accent-soft`, focus-visible ring; the obra is preselected when the professional accepts it, otherwise disabled (`opacity-60`) with a Hint «{professional} no atiende {obra}: el turno queda como Particular.». Coverage fixed upstream shows as a summary row «Cobertura». Detalle del turno shows «Cobertura: {obra} | Particular». One primary action at the bottom, icon + verb by context: **Reservar turno** (patient), **Asignar turno**, **Cargar sobreturno** (outside a window; title «Confirmar sobreturno»). Pending = disabled + «Guardando…»; errors inline under the fields (`aria-live`), dialog stays open. Never book on a single tap.

`PatientPicker`: search input (`type=search`, «Nombre o DNI») + status line (`aria-live`: «Buscando…», «N pacientes.», «Sin resultados.») + result list (bordered, rows ≥`--control-h`, name + mono DNI, max ~15rem scroll). Picked patient collapses to one row with outline **Cambiar**.

`BookingDialog` (workspace): calendar on top, `DayTimeline` of the chosen day below; tap a dashed free slot → Confirmar stacked on top. Same component for the professional and staff; the server payload (`slot-options`) decides what is offered.

---

## Feedback (locked — not silent)

The demo is **not** silent-success. Product UI follows this, not flash/Inertia-only.

- **Toast**: top-right; on desktop near the top (`0.75rem`); under `<1200` clears the mobile topbar via `calc(var(--app-frame) + var(--mobile-header-h) + … + safe-area)`. Radius-card, `--text-sm` weight 500, 3400ms (warn 6000ms). `info` = ink + accent-ink; `ok` = accent; `warn` = danger + white. Slide from the right. Only action: an icon “Cerrar aviso”. The live region is always mounted and portaled to `<body>` (above dialogs). Validation errors already shown inline next to their field are **not** repeated in the toast; the toast then just says “Revisá los campos marcados.”
- **Confirm modal**: page-level, not `window.confirm`. Paper dialog, radius-card, hairline, `--shadow-lg`. Backdrop `--color-scrim` (`oklch(22% 0.02 255 / 0.42)`). Title display `--text-md`; message ink-2. See button logic above.
- **Async actions (one rule)**: create / book / assign → confirmation with a summary (d45) or a form dialog; destructive → confirm `danger` (focus starts on Cerrar, d29); **every** async action shows pending: the triggering button is disabled, `aria-busy`, and its label switches to a gerund («Guardando…», «Vinculando…»). No double submits. Data a dialog needs is loaded with `useJsonResource`; a failed load shows «No se pudieron cargar los datos.» + **Reintentar** (`ResourceState`).
- **Pagination**: one `Pagination` (nav «Paginación»): Anterior | «Página X de Y» + total | Siguiente, outline `sm` buttons with text (never icon-only). Hidden with a single page.
- **Route loader**: 3px top bar, accent → `oklch(62% 0.16 230)` gradient; main dims to 0.55 and ignores pointer while loading.

---

## Auth and home extras

- Auth card `min(100%, 26rem)`. Logo 7rem circular on white. Soft radial wash allowed **only** on auth (`ellipse` cool tint on paper).
- Home watermark: logo top-right, opacity 0.1, pointer-events none.
- Upcoming card: hairline, radius-card, left-aligned list; row hover tints the title accent.

---

## What pages MUST share

- Wordmark “San Benito” + circular logo
- Clínico tokens above (no second palette)
- CTA voice, 6px control radius, 8px card radius, `--control-h`
- Quiet page titles + shared header footprint
- Toasts + in-page confirm
- Inter Tight + IBM Plex Sans (+ Mono for times)

## What pages MAY differ on

- Macrostructure within family (hero vs index-first)
- List density vs calendar prominence
- Header actions set per page

## Audience / use (locked)

- Audience: pacientes, doctores, admins, super admins
- Primary use: ver agenda / turnos
- Direction: minimal clinical UI — white paper, blue filled buttons

## Exports

Canonical values live in `resources/css/tokens.css` and `resources/css/app.css`; they must match this file.
