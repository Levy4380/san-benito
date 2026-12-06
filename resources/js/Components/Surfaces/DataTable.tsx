import { Btn } from '@/Components/Form/Btn';
import { cn } from '@/lib/utils';
import { CalendarDays, IdCard } from 'lucide-react';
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

type RecordButtonsProps = {
    /** Person's name for the accessible labels. */
    name: string;
    onInfo: () => void;
    /** Without agenda (the viewer cannot see it) the «Ver ficha» button is alone, double height, icon over the text. */
    onAgenda?: () => void;
};

/** First column of a person table: «Ver ficha» on top, «Ver agenda» below. */
export function TableRecordButtons({ name, onInfo, onAgenda }: RecordButtonsProps) {
    const infoIcon = <IdCard className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />;

    if (!onAgenda) {
        return (
            <Btn
                type="button"
                size="sm"
                variant="outline"
                className="h-[calc(var(--control-h-sm)*2+0.35rem)] w-full flex-col gap-[0.2rem] py-[0.35rem]"
                aria-label={`Ver ficha de ${name}`}
                title={`Ver ficha de ${name}`}
                onClick={onInfo}
            >
                {infoIcon}
                Ver ficha
            </Btn>
        );
    }

    return (
        <div className="flex flex-col items-stretch gap-[0.35rem]">
            <Btn type="button" size="sm" variant="outline" aria-label={`Ver ficha de ${name}`} title={`Ver ficha de ${name}`} onClick={onInfo}>
                {infoIcon}
                Ver ficha
            </Btn>
            <Btn type="button" size="sm" variant="outline" aria-label={`Ver agenda de ${name}`} title={`Ver agenda de ${name}`} onClick={onAgenda}>
                <CalendarDays className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                Ver agenda
            </Btn>
        </div>
    );
}

/** Actions cell: buttons stacked, one on top of the other, same width. */
export function TableActions({ children }: { children: ReactNode }) {
    return <div className="flex flex-col items-stretch gap-[0.35rem]">{children}</div>;
}
