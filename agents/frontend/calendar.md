# Calendario y timelines: CalendarMonth, CalendarDayLayout, DayTimeline

## Month calendar

Month title centered, capitalize; ‹ › outline icon buttons (Lucide `ChevronLeft` / `ChevronRight`, see [buttons.md](buttons.md)).
7×6 grid; day cells radius 6px, mono, no inner border. Weekday header: D L M X J V S.
Legend: 0.55rem swatches, 2px radius. The legend states per screen are defined in [../business/pages.md](../business/pages.md).

### Day tones (hardcoded, not tokens — keep these oklch pairs)

| Day | Background | Ink |
| --- | --- | --- |
| Default / empty | `oklch(90–92% 0.005–0.008 260)` | `oklch(40% 0.02 260)` (≥4.5:1) |
| Has items (`tone-has`) | `oklch(88% 0.06 250)` | `oklch(32% 0.08 250)` |
| Full (`tone-full`) | `oklch(88% 0.12 55)` | `oklch(35% 0.1 45)` |
| Selected | `--color-accent` | `--color-accent-ink` + inset white ring |

Muted days (other month): opacity 0.35, not clickable, hidden from assistive tech. Past days of the month: opacity 0.7 (still readable). Today: underlined number + `aria-current="date"`.

Every day button is named with the full date, “hoy”, its legend state and any extra mark (e.g. “miércoles 3 de diciembre, hoy, Con turnos libres”); selection is `aria-pressed`. In paint mode Enter / Space toggle a day, so painting is not pointer-only.

## Agenda day view — `AgendaDayView`

Mi agenda and the staff «Ver agenda» modals (via `AgendaDialog`) share `Components/Agenda/AgendaDayView`: day bar `‹ {fecha} ›` (date shown once), then only the `DayTimeline` (or the franjas editor), then up to two outline buttons side by side. Page (Mi agenda) md+: calendar | bar + timeline + buttons. Phone, and modals at every width (`compact`, see [dialogs.md](dialogs.md)): bar + timeline + buttons; the date button folds the calendar open between bar and timeline — no «‹ Calendario» step. While it is open the timeline (or editor) is hidden; picking a date or closing it brings the day back, and tapping either bottom action closes it first, like a click outside. Only clicking a day changes the selected day: the month arrows just load that month's colors (`useMonthTones` in the modals) and never pick day 1.

## Calendar + day panel — `CalendarDayLayout`

Desktop / md+: cal | panel (2fr / 3fr), both visible, **no bottom sheet anywhere** (day detail in the right panel). Phone (≤767): calendar **or** day panel — never both. Choosing a day opens the day view and hides the calendar; **‹ Calendario** (BackLink, ≥`--control-h-sm` tall) returns to the month. Shared primitive: `CalendarDayLayout` — rendered **once** (no duplicated phone/desktop trees, so ids and state stay unique). CalendarMonth on phone uses a near-square aspect capped at `50dvh`, aligned to the top of the stage. Every phone calendar flow (pages and modals) uses it, never a sheet.

A wizard step that paints days follows the same single tree: phone = calendar → toolbar → sticky Continuar (`WizardStickyCta`); md+ = calendar | panel.

## Paint mode (multi-day selection)

`cursor: crosshair` on enabled days; selected-day swatch uses accent fill.

## WeekAgenda

`Components/Agenda/WeekAgenda`: one column per day (sticky day header with an optional pencil button; today's header in accent), an hour gutter, bands `--tl-window-bg`, free cells always visible (inside a band: dashed accent «HH:MM + Asignar turno» on `--tl-paint-bg`; outside: dashed ink-2 «HH:MM + Sobreturno»), blocks `--tl-busy-*` and surgery blocks `--tl-surgery-*` (violet), past veil `--tl-past-bg`, closed day `bg-day-closed`. Row height `--tl-week-step-h` per slot. Above the grid a centered bar «« ‹ [rango ▾] › »» Hoy, actions on the right; the range button swaps the grid for `CalendarMonth`. `DayTimeline` blocks accept `tone: 'surgery'` with the same violet tokens. `AgendaDayView` takes `weekJump` (« » around the day bar) and `strip` (a row between the bar and the timeline).

## DayTimeline

Painting: mouse / pen drag a range; on touch the timeline keeps native vertical scroll — a **tap** paints or erases one cell, ranges use the «Desde / Hasta + Agregar» form. Hour / band labels ≥0.7rem. Past hours (and past days in `WeekTimeline` / surgery calendar): a flat washed-grey veil `--tl-past-bg` over the elapsed part — **no stripes / diagonal lines**; it must read as disabled while bands, blocks and labels stay legible. Finished reservations use `--tl-done-bg`. Timelines are `role="group"` with an `aria-label`.

## Phone density

Shared `phoneInteractivePadClass` / `phoneSurfaceRadiusClass` (`calc(var(--radius-card) + 2px)` — not a third radius token).
