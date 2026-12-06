import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

export type DetailRow = [label: string, value: ReactNode];

/** Compact «label value» section inside a detail dialog (turno, cirugía). */
export function DetailBlock({ title, rows, children }: { title: string; rows?: DetailRow[]; children?: ReactNode }) {
    return (
        <section className="grid gap-[0.25rem]">
            <h3 className="text-ink m-0 text-sm font-semibold">{title}</h3>
            {rows ? (
                <dl className="m-0 grid gap-[0.2rem]">
                    {rows.map(([label, value]) => (
                        <div key={label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-[var(--space-sm)]">
                            <dt className="text-ink-2">{label}</dt>
                            <dd className="text-ink m-0">{value}</dd>
                        </div>
                    ))}
                </dl>
            ) : null}
            {children}
        </section>
    );
}

/** Stack of detail blocks (dialog body). */
export function DetailBlocks({ children, className }: { children: ReactNode; className?: string }) {
    return <div className={cn('grid gap-[var(--space-sm)] text-sm', className)}>{children}</div>;
}

/** A detail value with an inline action at its end (e.g. «Editar» next to Obra social in a ficha, d76). */
export function DetailValue({ value, action }: { value: ReactNode; action?: ReactNode }) {
    if (!action) {
        return <>{value}</>;
    }

    return (
        <span className="flex items-center justify-between gap-[0.5rem]">
            <span className="min-w-0">{value}</span>
            {action}
        </span>
    );
}
