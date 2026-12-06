import { cva } from 'class-variance-authority';

export const focusVisibleClass =
    'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus';

export const controlClass = cva(
    `box-border h-[var(--control-h)] min-h-[var(--control-h)] w-full rounded-md border border-rule-strong bg-paper px-3 text-[length:var(--control-text)] text-ink placeholder:text-ink-2 ${focusVisibleClass}`,
);

/**
 * Choice tile of a «paso previo» (start step of a buscador or wizard): styled like an outline button, not a card.
 * Transparent, black icon and text; on hover it fills with the same accent as every button of the portal.
 * The icon uses `currentColor`, so it turns accent-ink with the label.
 */
export const choiceTileClass = `box-border flex w-full min-w-0 cursor-pointer items-center justify-center rounded-lg border border-rule bg-transparent text-ink no-underline transition-[background-color,border-color,color] duration-[180ms] ease-out hover:border-accent hover:bg-accent hover:text-accent-ink active:translate-y-px ${focusVisibleClass}`;
