# Superficies, listas, cards y toolbar de filtros

## Surfaces and lists

- `.surface` / `.doctor-results` / `.cal` / `.panel`: hairline, radius-card, paper.
- Results recuadro (`center-stage` → `professional-results`): filters or heading in a bottom-ruled band, then scrollable grid/list.
- `.slot-row` / `.list-row` / `.doctor-card` / `.booking-card`: hairline, radius-card. Clickable rows/cards hover **border → accent** (a selected card also gets accent-soft fill).
- Names in lists: Inter Tight 600. Times: mono. Meta: ink-2.
- List/slot rows: action buttons `flex-shrink: 0` on the right, `btn-sm`. Never a full `--control-h` primary inside a row.

## Toolbar + filters drawer

In listings with `Filters` / `Catalog` the stage card does not stack every filter in the band.

- Order: one primary field (text or date) with the magnifier inside (`SearchInput`, [forms.md](forms.md)); if there are advanced filters, a **Refinar búsqueda** button.
- **Refinar búsqueda** is an outline button next to the field (filter icon + label from md; square icon-only on phone), with an accent dot when any applied filter is not «Todas» (`''` / `all`).
- **Refinar búsqueda** opens a `drawer` dialog ([dialogs.md](dialogs.md)) with the advanced form in one column; the list stays behind. **Aplicar** searches (current primary + advanced) and closes. **Cerrar** / Escape / backdrop close without applying and discard the dialog's edits.
- No advanced filters: only the primary field (with its magnifier).
- Fixed-criterion search: the primary field is **read-only** (`LockedSearchInput`) with the clear X inside, no **Buscar**; order = primary + **Refinar búsqueda**. No separate clear button anywhere.
- Toolbar stays on one row on phone too.
- Phones (<640px): `chips` (from `filterChips`) render under the field as `accent-soft` pills with an X (32px, 44px hit area); removing one re-applies without it. The filter button shows their count instead of the dot.

## Table (`DataTable`)

`Components/Surfaces/DataTable.tsx`: generic table, columns configured per listing (`header`, `cell`, `mono`, `fit`, `primary`, `srHeader`). Passed to `Catalog` as `table` (required): a listing always shows its table, there is no view switch.

- Surface: hairline, radius-card, paper; ends at the last row (no empty box below), scrolls inside the results recuadro (sideways on phones, with tighter cells); header row sticky, styled like the week calendar header: `paper`, ink, `text-sm` medium, centered, 2.6rem tall; vertical hairlines between columns in header and body.
- Rows: hairline between them, hover `--color-hover-ink`. Primary column (name): Inter Tight 600. Identifiers: mono. Button columns `fit` (shrink to content, no wrap).
- `TableRowActions`: the last column (`fit`, right edge) of every table holds exactly two `sm` outline buttons, **Info** (info icon; was «Ver») and **Acciones** (list icon). Info opens the row's ficha / detail (modal or page; disabled with a tooltip when there is nothing to open). Acciones opens a `drawer` (`ConfirmDialog kind="drawer"`: right side panel on md+, bottom sheet on phones) titled «Acciones» with the row name as subtitle and one full-width outline button per action (danger actions use `danger`); picking one closes the drawer first, then runs it. Optional `extra` controls (e.g. Atendido / Ausente) sit above the list. No actions: Acciones is disabled («Sin acciones disponibles»).
- **Phones (<640px): card list** (`useIsPhone`). Same rows inside the same hairline surface, hairline between cards, no sideways scroll. Card = `<button>` (left: avatar with initials when the title column has `card.avatar`, or the `lead` column in mono; center: title Inter Tight 600 truncated + `status` badge on the right, then 1–2 ink-2 lines `a · b` truncated; right: info icon in an `accent-soft` circle) + a 44px ⋮ `<button>` (`aria-label` «Acciones de …»). Columns choose their slot with `card` (`role` title/lead/status/hidden, `line` 1|2, `prefix`, `render`, `detail`); defaults: `primary` = title, others line 1. The `actions` column (key `actions`) is the card: `TableRowActions` reads the card context. Tapping the card opens one `drawer`: title = name, subtitle = lead + line 1, `dl` 2-column grid (xs ink-2 label, value), a «Ver ficha completa» outline button (the Info target), then «ACCIONES» and the same action list. ⋮ opens the plain Acciones drawer. `cardGroup` adds sticky day bands (`paper-2`, xs uppercase).
- `groupLabel`: a full-width band row (`paper-2`, semibold) before a row that opens a group (e.g. «Programadas»).

## Person actions are all outline

Every action button of a person card or table row (`CatalogActionButton`, `TableRowActions`) is `outline`: white, accent fill on hover. None weighs more than another, so none is filled.

## Card (structured `CatalogCard`)

Fields `title`, `chip`, `meta`, `actions`, two rows: [title · chip] / [identifier · actions].

- Chip: `Components/Common/Chip.tsx`, pill `accent-soft` / `accent`.
- Action buttons of one card share the width of the widest, from md. On phone a long action can become icon-only with an `aria-label` naming the target.
- What goes in chip and identifier per entity: [../business/pages.md](../business/pages.md) (d54).
