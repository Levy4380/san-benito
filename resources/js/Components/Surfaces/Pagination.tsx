import { Btn } from '@/Components/Form/Btn';
import { cn } from '@/lib/utils';
import type { Paginated } from '@/types';
import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const chevron = 'size-[1.05rem] shrink-0';
const phoneArrow = 'size-[2.75rem] min-h-[2.75rem] px-0';

/**
 * Result pager for every paginated list (buscadores, cirugías). Hidden when there is a single page.
 * md+: Anterior | «Página X de Y» + total | Siguiente. Phones (<640px, d80): compact ‹ Página X de Y ›
 * with 44px arrows; the total goes above the list (`ListSummary`).
 */
export default function Pagination({ page, label = 'resultados', className }: { page: Paginated<unknown>; label?: string; className?: string }) {
    if (page.last_page <= 1 && !page.prev_page_url && !page.next_page_url) {
        return null;
    }

    return (
        <>
            <nav
                aria-label="Paginación"
                className={cn('mt-[var(--space-sm)] grid grid-cols-[1fr_auto_1fr] items-center gap-[var(--space-sm)] max-sm:hidden', className)}
            >
                <span className="justify-self-start">
                    {page.prev_page_url ? (
                        <Btn asChild variant="outline" size="sm">
                            <Link href={page.prev_page_url} preserveState rel="prev">
                                <ChevronLeft className={chevron} aria-hidden strokeWidth={2} />
                                Anterior
                            </Link>
                        </Btn>
                    ) : null}
                </span>
                <span className="text-ink-2 text-center text-sm" aria-live="polite">
                    Página {page.current_page} de {page.last_page}
                    <span className="block text-xs">
                        {page.total} {label}
                    </span>
                </span>
                <span className="justify-self-end">
                    {page.next_page_url ? (
                        <Btn asChild variant="outline" size="sm">
                            <Link href={page.next_page_url} preserveState rel="next">
                                Siguiente
                                <ChevronRight className={chevron} aria-hidden strokeWidth={2} />
                            </Link>
                        </Btn>
                    ) : null}
                </span>
            </nav>
            <nav aria-label="Paginación" className={cn('mt-[var(--space-xs)] flex items-center gap-[var(--space-xs)] sm:hidden', className)}>
                {page.prev_page_url ? (
                    <Btn asChild variant="outline" className={phoneArrow}>
                        <Link href={page.prev_page_url} preserveState rel="prev" aria-label="Página anterior">
                            <ChevronLeft className={chevron} aria-hidden strokeWidth={2} />
                        </Link>
                    </Btn>
                ) : (
                    <Btn type="button" variant="outline" className={phoneArrow} disabled aria-label="Página anterior">
                        <ChevronLeft className={chevron} aria-hidden strokeWidth={2} />
                    </Btn>
                )}
                <span className="text-ink-2 flex-1 text-center text-sm" aria-live="polite">
                    Página <strong className="text-ink font-semibold">{page.current_page}</strong> de {page.last_page}
                </span>
                {page.next_page_url ? (
                    <Btn asChild variant="outline" className={phoneArrow}>
                        <Link href={page.next_page_url} preserveState rel="next" aria-label="Página siguiente">
                            <ChevronRight className={chevron} aria-hidden strokeWidth={2} />
                        </Link>
                    </Btn>
                ) : (
                    <Btn type="button" variant="outline" className={phoneArrow} disabled aria-label="Página siguiente">
                        <ChevronRight className={chevron} aria-hidden strokeWidth={2} />
                    </Btn>
                )}
            </nav>
        </>
    );
}

/** Phones (d80): «N pacientes» and the shown range «1–25» above the card list. Hidden from 640px and with no results. */
export function ListSummary({ page, label = 'resultados', className }: { page: Paginated<unknown>; label?: string; className?: string }) {
    if (page.total === 0) {
        return null;
    }

    return (
        <p className={cn('text-ink-2 m-0 flex items-baseline justify-between px-[0.15rem] text-[0.8125rem] sm:hidden', className)}>
            <span>
                <strong className="text-ink font-semibold">{page.total}</strong> {label}
            </span>
            {page.from != null && page.to != null ? (
                <span className="font-mono text-xs">
                    {page.from}–{page.to}
                </span>
            ) : null}
        </p>
    );
}
