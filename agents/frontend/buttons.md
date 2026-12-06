# Botones — variantes y lógica

Default class `.btn` is **primary**. Combine with modifiers; do not invent new fills.

## Geometry (all `.btn*`)

- Radius: `--radius-input` (6px)
- Inline-flex, center, gap 0.35rem
- Font: body, weight **500**, size `--text-sm` (xs on phone)
- Border: 1px solid transparent (outline paints the rule)
- Disabled: opacity 0.45, `cursor: not-allowed`, no hover filter

## Primary — `.btn`

Fill `--color-accent`, text `--color-accent-ink`, `--shadow-sm`.
Hover: brightness 1.05. Active: 1px down.

Use for the **one** forward action in a region (Buscar, Continuar, Guardar, Confirmar, the main header CTA). Per-page list: [../business/pages.md](../business/pages.md) «Uso de UI por página».

Verb first, Spanish: “Continuar”, “Buscar”, “Guardar”.

## Secondary / outline — `.btn.btn-outline`

Fill `--color-paper`, text `--color-ink`, border `--color-rule`, no extra shadow beyond the hairline.
Hover: **fills accent** (same as primary) — not a grey wash.
Use for: Cerrar sesión, mes ‹ ›, Quitar / Cancelar (non-destructive), Reset, add-row actions, home secondary CTAs.

## Destructive — `.btn.btn-danger`

Fill `--color-danger`, text `#fff` (not accent-ink).
Use only for actions that delete a record (per-page list in [../business/pages.md](../business/pages.md)) and confirm-dialog OK when `danger: true`.

## Small — `.btn-sm`

Height `--control-h-sm`, pad-x 0.65rem, `--text-xs`, **no shadow**.
Use inside list/slot rows, header secondary actions, calendar month chevrons (also square — see icon).

## View switcher — Lista / Calendario

One control, not two buttons. Label **Cambiar vista:** (same as a field label) above a hairline track (`border-rule`, paper, radius `--radius-input`, height `--control-h` to match an adjacent header CTA). Two segments (Lucide + label). Active: accent fill + accent-ink. Idle: ink-2, no own border. Header actions align to the control baseline (`items-end`).

## Icon / chevron — `.btn-icon` or `.cal-head .btn-sm`

Square: width = height = `--control-h` (or `-sm`). Pad 0. Glyph size ~1.35–1.45rem. Calendar month buttons are outline `size="icon"` with Lucide `ChevronLeft` / `ChevronRight` (`currentColor`, ~1.35rem, `shrink-0`). BackLink uses Lucide `ChevronLeft` at `1.05em` (`shrink-0`), not a two-border CSS chevron.

Home “+” (`home-upcoming-add`): outline, 2×2rem, weight 600.

## Text link button — `.btn-text`

No border, no fill, accent ink, weight 600, pad 0.35rem 0. Rare; keep for inline “text actions” next to forms, not as a page CTA.

## Ghost nav — `.nav-btn`

Not a `.btn`. Transparent, ink-2, radius 6px, pad 0.55rem 0.65rem, left-aligned.
Hover: ink on `--color-paper`.
Active: **accent fill + accent-ink** (same as primary).
One active item per role nav.

## Back — `.back-link`

Not a `.btn`. No border/fill. Ink-2, weight 500. Hover → accent.
Leading glyph is Lucide `ChevronLeft` (`1.05em`, `shrink-0`) so it scales with the label and does not collapse. On `page-header--back-title`, the back link **replaces** the h1 (same size as the title).

## Home stacked CTAs — `.home-start-cta`

Full width, slightly taller than `--control-h` (+0.25rem), `--text-md`, weight 600.
First is primary; the rest outline. A secondary row is a 2- or 3-col grid of outline buttons at weight 500.

## Choice tile — paso previo (`choiceTileClass`)

The option tiles of a start step («¿Cómo querés buscar?», «Elegí tu cobertura», any first choice of a buscador or wizard) are **buttons, not cards**. Use `choiceTileClass` from `@/lib/clinico-control`:

- Idle: border `--color-rule`, **no fill** (transparent), icon and label `--color-ink`. The icon is a bare Lucide glyph (`currentColor`), no tinted circle or square behind it.
- Hover: fills accent like every button (`bg-accent`, `border-accent`, text and icon `--color-accent-ink`). Active: 1px down.
- Layout (icon above label, sizes, rise-in animation) is added by the caller; do not add lift, shadow or `bg-paper`.

Result lists (rows/cards that show data) keep `CatalogCard`; only the choice of a start step uses this tile.

## Dialog actions

See [dialogs.md](dialogs.md).

## Placement rules

- **Header actions** (`.header-actions`): one primary (optional) + outline siblings; nowrap on desktop, wrap full-width under the title on ≤1199px.
- **Filters**: fields + one primary “Buscar” aligned to the control baseline (`align-items: end`).
- **Lists / slots**: action buttons `flex-shrink: 0` on the right; `btn-sm`.
- **Wizard footer**: primary “Continuar >” (`book-next-btn`) bottom-right of the recuadro; disabled until the step has a selection. On phone, a wizard whose step is a calendar uses a sticky Continuar (`WizardStickyCta`). Every phone calendar flow (pages and modals): `CalendarDayLayout` (cal XOR day), never a sheet — see [calendar.md](calendar.md).
- **In-row vs page**: never put a full `--control-h` primary inside a slot row.

---
