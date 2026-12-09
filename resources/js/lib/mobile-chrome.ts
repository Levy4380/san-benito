/**
 * Shared mobile chrome / phone density classes.
 * Breakpoints (agents/frontend/layout.md): chrome <1200; calendar XOR day ≤767; filters 640.
 * Do not invent parallel tokens — use tokens.css + these class fragments.
 */

/** Phone surface radius (≤767): card + 2px, not a third radius token */
export const phoneSurfaceRadiusClass = 'max-md:rounded-[calc(var(--radius-card)+2px)]';

/** Shared list / card padding on phone */
export const phoneInteractivePadClass = 'max-md:px-[0.9rem] max-md:py-[0.85rem]';

/** Result / booking list gap on phone */
export const phoneListGapClass = 'max-md:gap-[0.75rem]';

/**
 * Main column between the mobile topbar and the bottom tab bar (<1200); the column gap separates them.
 * Phone (≤767) keeps the sides at `--space-xs` so bordered surfaces (Results, cards) get the width (d58).
 */
export const chromeMainPadClass = 'max-[1199px]:p-[var(--space-sm)] max-md:px-[var(--space-xs)] max-md:py-[var(--space-xs)]';

/**
 * Toast stack: desktop stays near the top; <1200 clears the fixed topbar + safe-area.
 */
export const toastHostClass =
    'pointer-events-none fixed top-[0.75rem] right-[0.75rem] z-[250] *:pointer-events-auto flex w-[min(22rem,calc(100vw-1.5rem))] flex-col items-end gap-[0.45rem] max-[1199px]:top-[calc(var(--app-frame)+var(--mobile-header-h)+var(--space-2xs)+env(safe-area-inset-top,0px))] max-[1199px]:right-[0.45rem] max-[1199px]:w-[min(20rem,calc(100vw-0.9rem))]';
