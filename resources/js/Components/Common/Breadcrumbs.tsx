import { focusVisibleClass } from '@/lib/clinico-control';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { ChevronRight, Home } from 'lucide-react';
import { Fragment } from 'react';

/** One step of the trail between «Inicio» and the current page. Without `href` it is a plain label (a nav group such as «Buscador»). */
export type Crumb = { label: string; href?: string };

type Props = {
    /** Steps between «Inicio» and the current page, outermost first. */
    trail: Crumb[];
    /** The current page. Rendered as the page's `<h1>` when `heading` is set. */
    current: string;
    /**
     * `page`: desktop page header (full trail, «Inicio» with its label, current as h1).
     * `topbar`: phone / tablet topbar (house icon, only the closest parent, current truncates).
     */
    variant: 'page' | 'topbar';
    heading?: boolean;
};

const linkClass = cn('text-ink-2 hover:text-accent rounded-sm no-underline', focusVisibleClass);

function Separator() {
    return (
        <li aria-hidden className="text-ink-2/60 flex shrink-0 items-center">
            <ChevronRight className="size-[0.95em]" strokeWidth={2} />
        </li>
    );
}

function Step({ crumb, className }: { crumb: Crumb; className?: string }) {
    return (
        <li className={cn('min-w-0 truncate', className)}>
            {crumb.href ? (
                <Link href={crumb.href} className={linkClass}>
                    {crumb.label}
                </Link>
            ) : (
                <span className="text-ink-2">{crumb.label}</span>
            )}
        </li>
    );
}

/**
 * Breadcrumb trail «Inicio › … › Página» (d58). «Inicio» goes to `/`, which redirects to the role home (d14).
 * Desktop shows it in the page header; below 1200px it lives in the topbar instead of the brand.
 */
export default function Breadcrumbs({ trail, current, variant, heading = false }: Props) {
    const topbar = variant === 'topbar';
    /* Phone width cannot hold a deep trail: keep the closest parent, the rest is one tap back. */
    const steps = topbar ? trail.slice(-1) : trail;
    const CurrentTag = heading ? 'h1' : 'span';

    return (
        <nav aria-label="Ruta de navegación" data-crumb-trail="" className="min-w-0">
            <ol
                className={cn(
                    'm-0 flex min-w-0 list-none items-center p-0',
                    topbar ? 'gap-[0.35rem] text-[0.9rem]' : 'gap-[0.45rem] text-[length:var(--text-lg)]',
                )}
            >
                <li className="shrink-0">
                    <Link
                        href="/"
                        aria-label={topbar ? 'Inicio' : undefined}
                        className={cn(
                            linkClass,
                            'inline-flex items-center gap-[0.35rem]',
                            topbar && 'min-h-[var(--control-h-sm)] min-w-[var(--control-h-sm)] justify-center',
                        )}
                    >
                        <Home className={topbar ? 'size-[1.15rem]' : 'size-[1.05rem]'} aria-hidden strokeWidth={2} />
                        {topbar ? null : 'Inicio'}
                    </Link>
                </li>
                {steps.map((crumb, index) => (
                    <Fragment key={`${crumb.label}-${index}`}>
                        <Separator />
                        <Step crumb={crumb} className={topbar ? 'max-w-[45%] shrink' : 'shrink-0'} />
                    </Fragment>
                ))}
                <Separator />
                <li aria-current="page" className="min-w-0 flex-1">
                    <CurrentTag
                        className={cn(
                            'font-display text-ink m-0 truncate font-semibold',
                            topbar ? 'text-[1rem] tracking-[-0.015em]' : 'text-[length:var(--text-lg)] leading-[1.25] tracking-[-0.02em]',
                        )}
                    >
                        {current}
                    </CurrentTag>
                </li>
            </ol>
        </nav>
    );
}
