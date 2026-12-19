# Tokens visuales

Sistema visual cerrado (piel única, clara). Sin selector de temas ni segunda paleta. Valores canónicos en `resources/css/tokens.css` y `resources/css/app.css`: tienen que coincidir con este archivo. Si el sistema necesita crecer, se enmienda este archivo, no se inventa por página.

## Genre
modern-minimal

## Tone
austere · clean white · blue signal CTAs

## Macrostructure family
- Auth: austere single-column card on a paper band (logo + establishment + form)
- App home: top-aligned (watermark + greeting + notices + quick buttons + one activity recuadro filling the rest, d112)
- App pages: Index-First — `page-header` then one content stage (calendar / results recuadro / list)

There is no marketing / institutional site.

## Theme (light)

Vibe: `clean white, blue CTAs, austere`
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

Calendar day tones are hardcoded (not tokens): see [calendar.md](calendar.md).

Badge / status colours are tokens (`--color-status-{scheduled,past,attended,absent,pending,requested}` + `-ink`), not inline oklch.

### Type tokens

- Display: Inter Tight, weight 600 (headings) / 700 (wordmark). Never italic.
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

Outline / small / in-row buttons: **no shadow**. Wizard and calendar sticky footers (Continuar, day CTAs): **no shadow** — hairline top only.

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


## What pages MUST share

- Wordmark + circular logo
- These tokens (no second palette)
- CTA voice, 6px control radius, 8px card radius, `--control-h`
- Quiet page titles + shared header footprint
- Toasts + in-page confirm
- Inter Tight + IBM Plex Sans (+ Mono for times)

## What pages MAY differ on

- Macrostructure within family (hero vs index-first)
- List density vs calendar prominence
- Header actions set per page
