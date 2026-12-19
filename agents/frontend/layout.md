# Layout y chrome: marco, sidebar, mobile, page header, breadcrumbs

Qué destinos y grupos tiene la navegación de cada rol: [../business/pages.md](../business/pages.md). Acá solo la forma.

## Frame

`html`/`body` = paper-2. Padding `--app-frame` 0.45rem. Inner shell radius `--app-radius`.
Authed main = paper, same radius. Desktop (≥1200): margin = frame. Mobile (<1200): the body padding is the frame, so main adds no side or bottom margin — only the top gap (`--space-2xs`) that separates it from the topbar. Viewport locked; **only `.main` scrolls**.

Breakpoints: desktop chrome **1200px**; calendar/agenda two-column **768px**; filter grids **640px**. Shared constants: `resources/js/lib/mobile-chrome.ts`.

## Sidebar (desktop ≥1200)

Width `--sidebar-w` 16.75rem, transparent over paper-2. Logo disc 3.5rem (white, circular, light shadow) + two-line wordmark (eyebrow line ink-2 / name ink 700; texts in [../business/pages.md](../business/pages.md)).
Nav + foot; foot hairline + name + outline small “Cerrar sesión”.
**Home hides the rail** (grid column 0; nav/foot fade + slide). Logo stays.

Nav groups use an eyebrow label. One active item per role nav (`.nav-btn`, see [buttons.md](buttons.md)).

## Mobile chrome (<1200)

**Refactor 2026-12 (mobile-first): bottom tab bar replaces the hamburger drawer.**

Three stacked paper blocks separated by `--space-2xs` (the body padding is the frame): **topbar → main → bottom bar**. Only `main` scrolls.

- **Topbar** `--mobile-header-h` (3rem / 2.75rem): the page breadcrumbs (house icon → home, closest parent, current page truncated). Pages without a `PageHeader` (the homes) show the brand instead — small logo + brand name, links home. No hamburger, no avatar. Respects `safe-area-inset-top`. The topbar hosts no actions (d92).
- **Bottom bar** `--bottom-nav-h` 3.75rem + `safe-area-inset-bottom`: **Inicio + the role's daily destinations + “Más”**. Inicio sits at the left as an icon-only paper circle (3.625rem, `aria-label` «Inicio») raised 1.25rem above the bar, with a 5px paper-2 ring (reads as a notch) and a soft shadow; when current, its border turns accent. The other tabs are icon over label (0.75rem); the active one gets an accent-soft fill (`rounded-full`) wrapping icon and label, accent label at weight 600, `aria-current="page"`. Destinations per role: [../business/pages.md](../business/pages.md).
- **Más** opens an `info` dialog (bottom sheet on phone) with the rest of the nav map grouped as in the sidebar and the account block (name, role, Mi perfil, Cerrar sesión). It slides up on open (`animate-sheet-up`, 280ms) and back down on close (`animate-sheet-down`, 200ms), with the scrim fading; `prefers-reduced-motion` drops both. “Más” is highlighted when the current page is not one of the tabs. Navigating closes it at once.
- One nav map for both chromes: `resources/js/lib/nav.ts` (`navFor` for the sidebar and “Más”, `bottomTabsFor` for the tabs).

Main padding under the topbar: `--space-sm` on all sides (<1200); on phone (≤767) `--space-xs` on all sides so bordered surfaces get the width. `Results` also drops to `--space-xs` horizontally on phone. Shared class fragment: `chromeMainPadClass` in `resources/js/lib/mobile-chrome.ts`.

## Page header and breadcrumbs

Breadcrumbs, not title + subtitle. `PageHeader` shows the trail **Inicio › … › Página** (`Breadcrumbs`). **Inicio** goes to `/` (redirects to the role home). The current page is the last step and the only `<h1>`. Intermediate steps follow the nav hierarchy: links when they have a screen, plain text when they are a group without a screen.

Desktop: one row, `Inicio › … › Página` on the left (`--text-lg`; parents ink-2 links, current ink 600 as the `<h1>`), min height `--control-h`. Below 1200 the trail moves to the topbar; the page header keeps only visible content (wizard «Atrás», steps, live context) and the `<h1>` stays in `main` as `sr-only`. Homes (no `PageHeader`) keep the brand in the topbar.

No static subtitles. `description` is only for context that changes with the page (e.g. what is being scheduled).

Back link: only for wizard steps («Atrás»), because it goes back one step, not one level: small `‹ Atrás` row (`--text-sm`, ≥`--control-h-sm` tall) under the trail. Hierarchy («‹ Volver a …») lives in the breadcrumbs, never as a back link.

Step pills: an ordered list (`aria-current="step"`, “Paso X de Y” for screen readers); equal columns; 2px-radius bar. Idle paper-3; done accent-soft + accent label; on = accent bar + ink weight 600.

Header actions (`.header-actions`): one primary (optional) + outline siblings; nowrap on desktop, wrap full-width under the title on ≤1199px. Match `--control-h` next to ViewSwitch on desktop; on phone (≤767) they stack full-width at `--control-h`. ViewSwitch is a radiogroup with arrow-key support.

## Auth and home

- Auth card `min(100%, 26rem)`. Logo 7rem circular on white. Soft radial wash allowed **only** on auth (`ellipse` cool tint on paper).
- Home watermark: logo top-right, opacity 0.1, pointer-events none.
- Homes (d112): `HomeHero` (greeting → notices → `HomeQuick` buttons → `HomePanel`, a `Results` recuadro that fills the remaining height). `HomeAgenda` = optional Monday–Sunday strip with the count per day + the cards of the picked day. Cards = `UpcomingCard` (the «Próximos» card: day + time on a blue (turno) or green (cirugía) band, whole card clickable, opens the detail); grid `md:2 / xl:3` columns like the listings.

Page actions (d92): `PageHeader` has no `actions`. Pass them to `PageScreen actions={…}`: one row inside the shell above the content (`data-page-actions`), right-aligned from md, full width with equal buttons on phones. No actions, no row. Pages with a week bar (Calendario de cirugías, Mis turnos del paciente) put the action in that bar instead, right-aligned like «Configurar horarios» in Mi agenda: `WeekAgenda actions` in week mode, and `Agenda actions` (a full-width row above the date button) in day mode. No extra row.
