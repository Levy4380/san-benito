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

## Card (structured `CatalogCard`)

Fields `title`, `chip`, `meta`, `actions`, two rows: [title · chip] / [identifier · actions].

- Chip: `Components/Common/Chip.tsx`, pill `accent-soft` / `accent`.
- Action buttons of one card share the width of the widest, from md. On phone a long action can become icon-only with an `aria-label` naming the target.
- What goes in chip and identifier per entity: [../business/pages.md](../business/pages.md) (d54).
