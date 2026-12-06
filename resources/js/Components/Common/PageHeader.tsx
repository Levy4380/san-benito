import BackLink from '@/Components/Common/BackLink';
import Breadcrumbs, { type Crumb } from '@/Components/Common/Breadcrumbs';
import { useIsPhone } from '@/lib/use-media-query';
import { cn } from '@/lib/utils';
import { ReactNode, useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export type { Crumb };

type Props = {
    /** Current page: last breadcrumb and the page's only `<h1>`. */
    title: string;
    /** Steps between «Inicio» and this page (d58). Omit for pages that hang straight from the home. */
    crumbs?: Crumb[];
    /** Only for context that changes with the page state (e.g. what is being scheduled). No static blurbs (d58). */
    description?: ReactNode;
    actions?: ReactNode;
    /** Wizard step back («Atrás»). Hierarchy goes in `crumbs`, not here. */
    backHref?: string;
    backLabel?: string;
    onBack?: () => void;
    steps?: ReactNode;
};

const backClass = 'min-h-[var(--control-h-sm)] -ml-[0.2rem] pl-[0.2rem] pr-[0.5rem] text-sm';

/** Server render has no DOM: fall back to `useEffect` there so React does not warn. */
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Page header (d58): breadcrumbs «Inicio › … › Página» instead of title + subtitle.
 * - ≥1200px: the trail sits on the left (current page = h1), actions on the right.
 * - <1200px: the trail is portaled into the topbar (replaces the brand) and the h1 stays here for
 *   screen readers only; the header keeps only what is visible (wizard back, steps, live context, actions).
 */
export default function PageHeader({ title, crumbs = [], description, actions, backHref, backLabel, onBack, steps }: Props) {
    const showBack = Boolean(backHref || onBack);
    const back = backLabel ?? 'Atrás';
    const [topbarSlot, setTopbarSlot] = useState<Element | null>(null);
    const [actionsSlot, setActionsSlot] = useState<Element | null>(null);
    /* Phones (d80): the actions move to the topbar, compact, next to the trail. */
    const actionsInTopbar = useIsPhone() && actionsSlot !== null && Boolean(actions);
    const mobileContent = showBack || Boolean(steps) || Boolean(description) || (Boolean(actions) && !actionsInTopbar);

    useIsomorphicLayoutEffect(() => {
        setTopbarSlot(document.querySelector('[data-topbar-crumbs]'));
        setActionsSlot(document.querySelector('[data-topbar-actions]'));
    }, []);

    return (
        <header
            className={cn(
                'mb-[0.45rem] box-border flex flex-wrap items-start gap-x-[var(--space-sm)] gap-y-[0.5rem]',
                'md:mb-[var(--space-sm)] md:gap-y-[0.55rem]',
                'min-[1200px]:mb-[var(--space-md)] min-[1200px]:min-h-[var(--control-h)] min-[1200px]:flex-nowrap min-[1200px]:items-center min-[1200px]:justify-between min-[1200px]:gap-x-[var(--space-md)]',
                !mobileContent && 'max-[1199px]:sr-only',
            )}
        >
            {topbarSlot ? createPortal(<Breadcrumbs variant="topbar" trail={crumbs} current={title} />, topbarSlot) : null}
            <div className="grid w-full min-w-0 flex-[1_1_100%] content-center [row-gap:0.3rem] md:w-auto md:flex-[1_1_10rem]">
                <div className="max-[1199px]:hidden">
                    <Breadcrumbs variant="page" trail={crumbs} current={title} heading />
                </div>
                <h1 className="sr-only min-[1200px]:hidden">{title}</h1>
                {showBack ? (
                    backHref ? (
                        <BackLink href={backHref} className={backClass}>
                            {back}
                        </BackLink>
                    ) : (
                        <BackLink className={backClass} onClick={onBack}>
                            {back}
                        </BackLink>
                    )
                ) : null}
                {steps ? (
                    <div className="w-full pt-[0.2rem]">{steps}</div>
                ) : description ? (
                    <p className="text-ink-2 m-0 flex w-full items-center text-sm leading-[1.35]">{description}</p>
                ) : null}
            </div>
            {actionsInTopbar && actionsSlot ? createPortal(actions, actionsSlot) : null}
            {actions && !actionsInTopbar ? (
                <div
                    className={cn(
                        /* Phone: full-width stack; md: wrap to the right; desktop: one row. */
                        'flex w-full flex-col items-stretch gap-[0.45rem]',
                        'md:ml-auto md:w-auto md:max-w-full md:flex-row md:flex-wrap md:items-end md:gap-[0.5rem]',
                        'min-[1200px]:shrink-0 min-[1200px]:flex-nowrap',
                    )}
                >
                    {actions}
                </div>
            ) : null}
        </header>
    );
}

/** Header action label: full text from 640px, `short` on phones where the action sits in the topbar (d80). */
export function ActionLabel({ full, short }: { full: string; short: string }) {
    return (
        <>
            <span className="max-sm:hidden">{full}</span>
            <span className="sm:hidden">{short}</span>
        </>
    );
}
