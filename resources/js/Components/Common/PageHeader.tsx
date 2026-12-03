import BackLink from '@/Components/Common/BackLink';
import { cn } from '@/lib/utils';
import { ReactNode } from 'react';

type Props = {
    title: string;
    description?: ReactNode;
    subtitle?: ReactNode;
    actions?: ReactNode;
    backHref?: string;
    backLabel?: string;
    onBack?: () => void;
    steps?: ReactNode;
};

const backClass = 'min-h-[var(--control-h-sm)] -ml-[0.2rem] pl-[0.2rem] pr-[0.5rem] text-sm';

/**
 * Mobile-first page header: optional «‹ Volver a …» link on its own row, then the page title (always
 * visible: it is the page's only h1), then subtitle or steps; actions stack full width on phones,
 * wrap at md and sit on the right from 1200px.
 */
export default function PageHeader({ title, description, subtitle, actions, backHref, backLabel, onBack, steps }: Props) {
    const showBack = Boolean(backHref || onBack);
    const sub = description ?? subtitle;
    const back = backLabel ?? 'Atrás';

    return (
        <header
            className={cn(
                'mb-[0.45rem] box-border flex flex-wrap items-start gap-x-[var(--space-sm)] gap-y-[0.5rem]',
                'md:mb-[var(--space-sm)] md:gap-y-[0.55rem]',
                'min-[1200px]:mb-[var(--space-md)] min-[1200px]:flex-nowrap min-[1200px]:items-center min-[1200px]:justify-between min-[1200px]:gap-x-[var(--space-md)]',
                !showBack && 'min-[1200px]:h-[var(--page-header-h)] min-[1200px]:max-h-[var(--page-header-h)] min-[1200px]:min-h-[var(--page-header-h)]',
            )}
        >
            <div className="grid w-full min-w-0 flex-[1_1_100%] content-center [row-gap:0.3rem] md:w-auto md:flex-[1_1_10rem]">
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
                <h1 className="m-0 text-[1.4rem] leading-[1.2] tracking-[-0.025em] md:text-[1.35rem] min-[1200px]:text-[length:var(--text-xl)] min-[1200px]:leading-[1.25] min-[1200px]:tracking-[-0.02em]">
                    {title}
                </h1>
                {steps ? (
                    <div className="w-full pt-[0.2rem]">{steps}</div>
                ) : sub ? (
                    <p className="m-0 flex w-full items-center text-sm leading-[1.35] text-ink-2 min-[1200px]:min-h-[var(--page-header-sub-h)]">{sub}</p>
                ) : null}
            </div>
            {actions ? (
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
