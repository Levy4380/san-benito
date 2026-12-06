import { focusVisibleClass } from '@/lib/clinico-control';
import { cn } from '@/lib/utils';
import type { SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';

/**
 * Strip above the page on phones / tablets (<1200px). Navigation lives in the bottom bar.
 * Pages with a `PageHeader` portal their breadcrumbs into `[data-topbar-crumbs]` (d58), which hides
 * the brand; pages without one (the homes) keep logo + «San Benito».
 */
export default function Topbar() {
    const user = usePage<SharedData>().props.auth.user;

    if (!user) {
        return null;
    }

    return (
        <header className="group bg-paper relative z-[60] flex h-[var(--mobile-header-h)] min-h-[var(--mobile-header-h)] shrink-0 items-center rounded-[var(--app-radius)] px-[var(--space-sm)] pt-[var(--safe-top)] max-md:px-[var(--space-xs)] min-[1200px]:hidden">
            <Link
                href="/"
                aria-label="San Benito, ir al inicio"
                className={cn(
                    'inline-flex min-h-[var(--control-h-sm)] items-center gap-[0.5rem] rounded-md no-underline group-has-[[data-crumb-trail]]:hidden',
                    focusVisibleClass,
                )}
            >
                <img
                    src="/images/san-benito-logo.png"
                    width={28}
                    height={28}
                    alt=""
                    className="block size-7 shrink-0 rounded-full bg-white object-contain"
                />
                <span className="font-display text-ink text-[1rem] font-bold tracking-[-0.02em]">San Benito</span>
            </Link>
            <div data-topbar-crumbs="" className="flex min-w-0 flex-1 items-center empty:hidden" />
            {/* Phones (d80): the page's create action, compact, next to the trail. */}
            <div
                data-topbar-actions=""
                className="flex shrink-0 items-center gap-[0.35rem] empty:hidden [&>*]:h-[2.5rem] [&>*]:min-h-[2.5rem] [&>*]:px-[0.75rem] [&>*]:text-sm [&>*]:font-semibold"
            />
        </header>
    );
}
