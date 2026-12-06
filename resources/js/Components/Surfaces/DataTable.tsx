import { CatalogActionButton, type CatalogAction } from '@/Components/Surfaces/CatalogCard';
import { cn } from '@/lib/utils';
import type { Key, ReactNode } from 'react';

export type DataTableColumn<T> = {
    key: string;
    /** Column title. With `srHeader` it is only read by screen readers. */
    header: string;
    srHeader?: boolean;
    cell: (row: T) => ReactNode;
    /** Monospace values (DNI, license number). */
    mono?: boolean;
    /** Shrinks to its content (buttons), never wraps. */
    fit?: boolean;
    /** Primary column (the person's name): display font, semibold. */
    primary?: boolean;
    className?: string;
};

type Props<T> = {
    columns: DataTableColumn<T>[];
    rows: T[];
    rowKey: (row: T) => Key;
    /** Accessible name of the table («Pacientes»). */
    label: string;
    className?: string;
};

/* Phones: tighter cells; the table scrolls sideways inside its surface. */
const cellPad = 'px-[0.6rem] py-[0.5rem] md:px-[var(--space-sm)] md:py-[0.6rem]';

/** Reusable table: hairline surface, sticky header, columns configured per listing. */
export default function DataTable<T>({ columns, rows, rowKey, label, className }: Props<T>) {
    return (
        <div className={cn('border-rule bg-paper min-h-0 w-full flex-1 overflow-auto rounded-lg border', className)}>
            <table className="text-ink w-full border-separate border-spacing-0 text-left text-sm" aria-label={label}>
                <thead>
                    <tr>
                        {columns.map((column) => (
                            <th
                                key={column.key}
                                scope="col"
                                className={cn(
                                    cellPad,
                                    'border-rule bg-paper-2 text-ink-2 sticky top-0 z-[1] border-b text-xs font-medium whitespace-nowrap',
                                    column.fit && 'w-px',
                                    column.className,
                                )}
                            >
                                {column.srHeader ? <span className="sr-only">{column.header}</span> : column.header}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => (
                        <tr
                            key={rowKey(row)}
                            className="duration-short transition-colors ease-out hover:bg-[var(--color-hover-ink)] [&:last-child>td]:border-b-0"
                        >
                            {columns.map((column) => (
                                <td
                                    key={column.key}
                                    className={cn(
                                        cellPad,
                                        'border-rule border-b align-middle',
                                        column.mono && 'font-mono',
                                        column.fit && 'w-px whitespace-nowrap',
                                        column.primary && 'font-display text-[length:var(--text-md)] font-semibold max-md:min-w-[9rem]',
                                        column.className,
                                    )}
                                >
                                    {column.cell(row)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/**
 * Every action of a row together (d67): a 2×2 grid filled column by column, e.g. [Ver ficha / Ver agenda] ·
 * [Asignar turno / Solicitar cirugía]. A column with a single action grows to both rows (icon above the text).
 */
export function TableActionGrid({ columns }: { columns: CatalogAction[][] }) {
    const groups = columns.filter((group) => group.length > 0);

    return (
        <div className="grid [grid-auto-columns:minmax(max-content,1fr)] grid-flow-col grid-rows-2 gap-[0.35rem]">
            {groups.flatMap((group, column) =>
                group.length === 1 ? (
                    <div key={`${column}-0`} className="row-span-2 grid *:h-full! *:w-full *:flex-col *:gap-[0.2rem] *:py-[0.35rem]">
                        <CatalogActionButton action={group[0]} full />
                    </div>
                ) : (
                    group.slice(0, 2).map((action, row) => (
                        <div key={`${column}-${row}`} className="grid *:w-full">
                            <CatalogActionButton action={action} full />
                        </div>
                    ))
                ),
            )}
        </div>
    );
}
