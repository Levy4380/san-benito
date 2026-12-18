import { focusVisibleClass } from '@/lib/clinico-control';
import { phoneSurfaceRadiusClass } from '@/lib/mobile-chrome';
import { cn } from '@/lib/utils';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

type HeroProps = {
    title: ReactNode;
    subtitle: ReactNode;
    children: ReactNode;
    /** Orange notices shown above the greeting (`NoticeStack`). */
    notices?: ReactNode;
};

export default function HomeHero({ title, subtitle, children, notices }: HeroProps) {
    return (
        <div className="relative isolate flex min-h-[min(70vh,36rem)] flex-col items-center justify-center overflow-visible px-[var(--space-sm)] py-[var(--space-md)] text-center max-md:min-h-0 max-md:justify-start max-md:px-0 max-md:py-[var(--space-sm)] max-md:pt-[var(--space-md)]">
            <div
                className="pointer-events-none absolute top-0 right-0 z-0 h-[min(58vw,22rem)] w-[min(58vw,22rem)] overflow-visible min-[900px]:top-[calc(-1*var(--space-lg))] min-[900px]:right-[calc(-1*var(--space-xl))]"
                aria-hidden="true"
            >
                <img src="/images/san-benito-logo.png" alt="" className="block size-full object-contain object-right-top opacity-10 select-none" />
            </div>
            {notices}
            <h1 className="relative z-[1] mb-[0.35rem] text-[length:var(--text-display)] max-md:mb-[0.25rem] max-md:text-[1.35rem]">{title}</h1>
            <p className="text-ink-2 relative z-[1] mb-[var(--space-lg)] text-[length:var(--text-lg)] max-md:mb-[var(--space-sm)] max-md:text-[length:var(--text-sm)]">
                {subtitle}
            </p>
            <div className="relative z-[1] flex w-[min(100%,26rem)] flex-col items-stretch gap-[var(--space-md)] max-md:w-full max-md:gap-[var(--space-sm)]">
                {children}
            </div>
        </div>
    );
}

export function HomeStartPrimary({ children }: { children: ReactNode }) {
    return <div className="grid w-full gap-[0.55rem] max-md:gap-[0.45rem]">{children}</div>;
}

export function HomeStartSecondary({ children }: { children: ReactNode }) {
    return <div className="grid w-full grid-cols-2 gap-[0.5rem] max-md:gap-[0.4rem]">{children}</div>;
}

export function HomeUpcoming({ title = 'Próximos turnos', actions, children }: { title?: ReactNode; actions?: ReactNode; children: ReactNode }) {
    return (
        <div
            className={cn(
                'border-rule bg-paper flex w-full flex-col gap-[0.55rem] rounded-lg border p-[var(--space-sm)] text-left max-md:gap-[0.45rem] max-md:p-[var(--space-xs)]',
                phoneSurfaceRadiusClass,
            )}
        >
            <div className="border-rule m-0 flex items-center justify-between gap-[0.5rem] border-b pb-[0.55rem] max-md:pb-[0.45rem]">
                <strong className="text-[length:var(--text-md)] leading-[1.3] font-semibold max-md:text-[0.95rem]">{title}</strong>
                {actions}
            </div>
            {children}
        </div>
    );
}

export function HomeUpcomingList({ children }: { children: ReactNode }) {
    return <div className="grid gap-[0.35rem] text-left max-md:gap-[0.45rem]">{children}</div>;
}

type HomeUpcomingItemProps = {
    children: ReactNode;
    actions?: ReactNode;
    onClick?: ButtonHTMLAttributes<HTMLButtonElement>['onClick'];
    'aria-label'?: string;
};

export function HomeUpcomingItem({ children, actions, onClick, 'aria-label': ariaLabel }: HomeUpcomingItemProps) {
    const body = (
        <>
            <div className="min-w-0 flex-1">{children}</div>
            {actions ? <div className="shrink-0">{actions}</div> : null}
        </>
    );
    const classes = cn(
        'flex w-full items-start justify-between gap-[0.65rem] rounded-md py-[0.35rem] text-left max-md:min-h-[var(--control-h-sm)] max-md:items-center max-md:py-[0.45rem]',
        onClick ? cn('hover:bg-paper-2 cursor-pointer', focusVisibleClass) : null,
    );

    if (onClick) {
        return (
            <button type="button" className={classes} onClick={onClick} aria-label={ariaLabel}>
                {body}
            </button>
        );
    }

    return <div className={classes}>{body}</div>;
}
