# Superficies, listas, cards y toolbar de filtros

## Surfaces and lists

- `.surface` / `.doctor-results` / `.cal` / `.panel`: hairline, radius-card, paper.
- Results recuadro (`center-stage` → `professional-results`): filters or heading in a bottom-ruled band, then scrollable grid/list.
- `.slot-row` / `.list-row` / `.doctor-card` / `.booking-card`: hairline, radius-card. Clickable rows/cards hover **border → accent** (a selected card also gets accent-soft fill).
- Names in lists: Inter Tight 600. Times: mono. Meta: ink-2.
- List/slot rows: action buttons `flex-shrink: 0` on the right, `btn-sm`. Never a full `--control-h` primary inside a row.

## Toolbar + filters modal

In listings with `Filters` / `Catalog` the stage card does not stack every filter in the band.

- Order: if the listing switches view, **Cambiar vista** goes first; then one primary field (text or date) with the magnifier inside (`SearchInput`, [forms.md](forms.md)); if there are advanced filters, a **Filtros** button.
- **Filtros** is a square icon button next to the field, with an accent dot when any applied filter is not «Todas» (`''` / `all`).
- **Filtros** opens a page dialog ([dialogs.md](dialogs.md)) with the advanced form; the list stays behind. **Aplicar** searches (current primary + advanced) and closes. **Cerrar** / Escape / backdrop close without applying and discard the dialog's edits.
- No advanced filters: only the primary field (with its magnifier).
- Fixed-criterion search: the primary field is **read-only**, no **Buscar**; order = primary + **Filtros** + **Limpiar búsqueda** (danger; icon-only on phone).
- Toolbar stays on one row on phone too.

## Table (`DataTable`)

`Components/Surfaces/DataTable.tsx`: generic table, columns configured per listing (`header`, `cell`, `mono`, `fit`, `primary`, `srHeader`). Passed to `Catalog` as `table`; then the view switch offers **Lista / Tabla** instead of **Cuadrícula / Lista**.

- Surface: hairline, radius-card, paper; scrolls inside the results recuadro (sideways on phones, with tighter cells; the view switch shows on phones when there is a table); header row sticky, styled like the week calendar header: `paper`, ink, `text-sm` medium, centered, 2.6rem tall; vertical hairlines between columns in header and body.
- Rows: hairline between them, hover `--color-hover-ink`. Primary column (name): Inter Tight 600. Identifiers: mono. Button columns `fit` (shrink to content, no wrap).
- `TableRowActions`: the last column (`fit`, right edge) of every table holds exactly two `sm` outline buttons, **Ver** (eye icon) and **Acciones** (list icon). Ver opens the row's ficha / detail (modal or page; disabled with a tooltip when there is nothing to open). Acciones opens a `confirm` dialog titled «Acciones» with the row name as subtitle and one full-width outline button per action (danger actions use `danger`); picking one closes the dialog first, then runs it. Optional `extra` controls (e.g. Atendido / Ausente) sit above the list. No actions: Acciones is disabled («Sin acciones disponibles»).
- `groupLabel`: a full-width band row (`paper-2`, semibold) before a row that opens a group (e.g. «Programadas»).

## Person actions are all outline

Every action button of a person card or table row (`CatalogActionButton`, `TableRowActions`) is `outline`: white, accent fill on hover. None weighs more than another, so none is filled.

## Card (structured `CatalogCard`)

Fields `title`, `chip`, `meta`, `actions`, two rows: [title · chip] / [identifier · actions].

- Chip: `Components/Common/Chip.tsx`, pill `accent-soft` / `accent`.
- Action buttons of one card share the width of the widest, from md. On phone a long action can become icon-only with an `aria-label` naming the target.
- What goes in chip and identifier per entity: [../business/pages.md](../business/pages.md) (d54).
