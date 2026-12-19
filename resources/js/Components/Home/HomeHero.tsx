import Results from '@/Components/Surfaces/Results';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

type HeroProps = {
    title: ReactNode;
    subtitle: ReactNode;
    /** Orange notices right under the greeting (`NoticeStack`). */
    notices?: ReactNode;
    /** Quick actions (`HomeQuick`). */
    quick?: ReactNode;
    /** The activity panel (`HomePanel`): fills what is left of the screen. */
    children: ReactNode;
};

/**
 * Home shell, same order for every role: greeting → notices → quick actions → activity panel.
 * The panel takes the remaining height, so the screen is used top to bottom on phones and desktop.
 */
export default function HomeHero({ title, subtitle, notices, quick, children }: HeroProps) {
    return (
        <div className="relative isolate flex min-h-0 w-full flex-1 flex-col gap-[var(--space-sm)] md:gap-[var(--space-md)]">
            <div
                className="pointer-events-none absolute top-0 right-0 z-0 h-[min(40vw,14rem)] w-[min(40vw,14rem)] overflow-visible"
                aria-hidden="true"
            >
                <img src="/images/san-benito-logo.png" alt="" className="block size-full object-contain object-right-top opacity-10 select-none" />
            </div>
            <header className="relative z-[1]">
                <h1 className="mb-[0.15rem] text-[length:var(--text-display)] max-md:text-[1.35rem]">{title}</h1>
                <p className="text-ink-2 text-[length:var(--text-lg)] max-md:text-[length:var(--text-sm)]">{subtitle}</p>
            </header>
            {notices}
            {quick}
            {children}
        </div>
    );
}

/** Quick actions: buttons in equal columns (one per button, two columns on phone and up to four from md). */
export function HomeQuick({ children }: { children: ReactNode }) {
    return (
        <div className="relative z-[1] grid shrink-0 grid-cols-1 gap-[0.5rem] min-[420px]:grid-cols-2 md:grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] md:gap-[var(--space-xs)]">
            {children}
        </div>
    );
}

/** The activity recuadro: the same `Results` surface as the listings, with its title and link in the top band. */
export function HomePanel({
    title,
    actions,
    children,
    className,
}: {
    title: ReactNode;
    actions?: ReactNode;
    children: ReactNode;
    className?: string;
}) {
    return (
        <Results className={cn('relative z-[1]', className)}>
            <div data-band="" className="flex items-center justify-between gap-[0.5rem]">
                <strong className="text-[length:var(--text-md)] leading-[1.3] font-semibold">{title}</strong>
                {actions}
            </div>
            {children}
        </Results>
    );
}
