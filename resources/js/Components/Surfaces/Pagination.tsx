import { Btn } from '@/Components/Form/Btn';
import { cn } from '@/lib/utils';
import type { Paginated } from '@/types';
import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Result pager for every paginated list (buscadores, cirugías). Hidden when there is a single page.
 * Phone: full-width row, Anterior | «Página X de Y» | Siguiente; never only an icon.
 */
export default function Pagination({ page, label = 'resultados', className }: { page: Paginated<unknown>; label?: string; className?: string }) {
    if (page.last_page <= 1 && !page.prev_page_url && !page.next_page_url) {
        return null;
    }

    return (
        <nav aria-label="Paginación" className={cn('mt-[var(--space-sm)] grid grid-cols-[1fr_auto_1fr] items-center gap-[var(--space-sm)]', className)}>
            <span className="justify-self-start">
                {page.prev_page_url ? (
                    <Btn asChild variant="outline" size="sm">
                        <Link href={page.prev_page_url} preserveState rel="prev">
                            <ChevronLeft className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                            Anterior
                        </Link>
                    </Btn>
                ) : null}
            </span>
            <span className="text-center text-sm text-ink-2" aria-live="polite">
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
                            <ChevronRight className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                        </Link>
                    </Btn>
                ) : null}
            </span>
        </nav>
    );
}
