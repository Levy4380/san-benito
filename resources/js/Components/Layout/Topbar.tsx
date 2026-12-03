import { focusVisibleClass } from '@/lib/clinico-control';
import { cn } from '@/lib/utils';
import type { SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';

/** Brand strip above the page on phones / tablets (<1200px). Navigation lives in the bottom bar. */
export default function Topbar() {
    const user = usePage<SharedData>().props.auth.user;

    if (!user) {
        return null;
    }

    return (
        <header className="relative z-[60] flex h-[var(--mobile-header-h)] min-h-[var(--mobile-header-h)] shrink-0 items-center rounded-[var(--app-radius)] bg-paper px-[var(--space-sm)] pt-[var(--safe-top)] min-[1200px]:hidden">
            <Link
                href="/"
                aria-label="San Benito, ir al inicio"
                className={cn('inline-flex min-h-[var(--control-h-sm)] items-center gap-[0.5rem] rounded-md no-underline', focusVisibleClass)}
            >
                <img src="/images/san-benito-logo.png" width={28} height={28} alt="" className="block size-7 shrink-0 rounded-full bg-white object-contain" />
                <span className="font-display text-[1rem] font-bold tracking-[-0.02em] text-ink">San Benito</span>
            </Link>
        </header>
    );
}
