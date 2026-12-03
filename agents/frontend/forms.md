# Formularios: inputs, búsqueda, hora, checks

Tokens de alto y texto (`--control-h`, `--control-text`, `--color-rule-strong`): [tokens.md](tokens.md) «Control size».

## Inputs and checks

- Height `--control-h`, radius 6px, hairline, paper fill, pad-x 0.75rem, `--text-sm`.
- Labels: `--text-sm`, weight 500.
- Time: IBM Plex Mono, tabular nums; `:` separator in ink-2.
- Checkbox `.cal-check`: 1rem box, `accent-color: var(--color-accent)`.
- Errors: `.error` in `--color-danger`. Hints: `.hint` in ink-2.
- Input borders use `--color-rule-strong` (≥3:1 on paper, WCAG 1.4.11).
- On phone `--control-text` is 1rem so iOS does not zoom on focus.

## Time controls

`time24Html` (hour 0–23 + minutes, **step 5 min**). Never a native `input type=time`.

## Search field — `SearchInput`

Every search field uses `SearchInput` (`Components/Form/SearchInput.tsx`): magnifier **inside** the field, on the right, no visible label (the name goes in `aria-label`; the placeholder says what is searched).

- Inside a form the magnifier is the submit button and **Enter** searches.
- In fields that filter while typing (e.g. the internal search of `Combobox`) the magnifier is decorative.
- No separate **Buscar** button in toolbars (`Filters`). Toolbar and **Filtros** button: [lists.md](lists.md).

## Errors and validation feedback

Validation errors show inline next to their field and are **not** repeated in the toast; the toast just says “Revisá los campos marcados.” ([dialogs.md](dialogs.md) «Feedback»).
