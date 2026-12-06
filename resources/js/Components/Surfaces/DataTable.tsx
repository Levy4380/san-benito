import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { Info, ListChecks, type LucideIcon } from 'lucide-react';
import { Fragment, useState, type Key, type ReactNode } from 'react';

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
    /** Full-width band above a row (e.g. «Programadas» in approved surgeries). */
    groupLabel?: (row: T) => string | null | undefined;
    className?: string;
};

/* Phones: tighter cells; the table scrolls sideways inside its surface. */
const cellPad = 'px-[0.6rem] py-[0.5rem] md:px-[var(--space-sm)] md:py-[0.6rem]';

/** Reusable table: hairline surface that ends at the last row (scrolls when taller than the space), sticky header. */
export default function DataTable<T>({ columns, rows, rowKey, label, groupLabel, className }: Props<T>) {
    return (
        <div className={cn('border-rule bg-paper min-h-0 w-full flex-[0_1_auto] overflow-auto rounded-[var(--radius-card)] border', className)}>
            <table className="text-ink w-full border-separate border-spacing-0 text-left text-sm" aria-label={label}>
                <thead>
                    <tr>
                        {columns.map((column) => (
                            <th
                                key={column.key}
                                scope="col"
                                /* Same header as the week calendar (d71): paper, ink, text-sm medium, ruled columns. */
                                className={cn(
                                    'border-rule bg-paper text-ink sticky top-0 z-[1] h-[2.6rem] border-b px-[0.6rem] py-[0.35rem] text-center text-sm leading-[1.2] font-medium whitespace-nowrap md:px-[var(--space-sm)] [&:not(:first-child)]:border-l',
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
                    {rows.map((row) => {
                        const group = groupLabel?.(row);

                        return (
                            <Fragment key={rowKey(row)}>
                                {group ? (
                                    <tr>
                                        <th
                                            scope="colgroup"
                                            colSpan={columns.length}
                                            className={cn(cellPad, 'border-rule bg-paper-2 text-ink border-b text-left text-sm font-semibold')}
                                        >
                                            {group}
                                        </th>
                                    </tr>
                                ) : null}
                                <tr className="duration-short transition-colors ease-out hover:bg-[var(--color-hover-ink)] [&:last-child>td]:border-b-0">
                                    {columns.map((column) => (
                                        <td
                                            key={column.key}
                                            className={cn(
                                                cellPad,
                                                'border-rule border-b align-middle [&:not(:first-child)]:border-l',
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
                            </Fragment>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

/** One entry of the «Acciones» modal of a row. Runs after the modal closes (it may open another dialog or navigate). */
export type RowAction = {
    key: string;
    label: string;
    icon: LucideIcon;
    onSelect: () => void;
    danger?: boolean;
};

/** «Info» target (d75, was «Ver»): a callback (modal) or a page; `null` = nothing to open (button disabled, `reason` as tooltip). */
export type RowView = { onClick: () => void } | { href: string } | null;

type RowActionsProps = {
    /** The row's name (person, patient of a surgery, date of a turno): accessible names and the modal subtitle. */
    name: string;
    view: RowView;
    viewDisabledReason?: string;
    actions: RowAction[];
    /** Extra controls inside the modal (e.g. Atendido / Ausente), rendered above the actions list. */
    extra?: (close: () => void) => ReactNode;
};

const rowIcon = 'size-[1.05rem] shrink-0';

/**
 * Every table row has two buttons (d71, d75): «Info» opens the row's ficha / detail (modal or page) and «Acciones»
 * opens a modal with what the viewer may do with it, by permissions. No actions: «Acciones» is disabled.
 */
export function TableRowActions({ name, view, viewDisabledReason, actions, extra }: RowActionsProps) {
    const [open, setOpen] = useState(false);
    const close = () => setOpen(false);
    const viewAria = `Info de ${name}`;
    const actionsAria = `Acciones de ${name}`;
    const empty = actions.length === 0 && !extra;

    return (
        <div className="flex items-center gap-[0.35rem]">
            {view && 'href' in view ? (
                <Btn size="sm" variant="outline" asChild>
                    <Link href={view.href} aria-label={viewAria} title={viewAria}>
                        <Info className={rowIcon} aria-hidden strokeWidth={2} />
                        Info
                    </Link>
                </Btn>
            ) : (
                <Btn
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={view === null}
                    aria-label={viewAria}
                    title={view === null ? viewDisabledReason : viewAria}
                    aria-haspopup="dialog"
                    onClick={view?.onClick}
                >
                    <Info className={rowIcon} aria-hidden strokeWidth={2} />
                    Info
                </Btn>
            )}
            <Btn
                type="button"
                size="sm"
                variant="outline"
                disabled={empty}
                aria-label={actionsAria}
                title={empty ? 'Sin acciones disponibles' : actionsAria}
                aria-haspopup="dialog"
                onClick={() => setOpen(true)}
            >
                <ListChecks className={rowIcon} aria-hidden strokeWidth={2} />
                Acciones
            </Btn>
            {open ? (
                <ConfirmDialog title="Acciones" message={name} onDismiss={close} kind="drawer">
                    <div className="grid gap-[0.5rem]">
                        {extra ? <div className="flex flex-wrap gap-[0.5rem] *:flex-1">{extra(close)}</div> : null}
                        {actions.map((action) => (
                            <Btn
                                key={action.key}
                                type="button"
                                variant={action.danger ? 'danger' : 'outline'}
                                block
                                className="justify-start"
                                onClick={() => {
                                    close();
                                    action.onSelect();
                                }}
                            >
                                <action.icon className={rowIcon} aria-hidden strokeWidth={2} />
                                {action.label}
                            </Btn>
                        ))}
                    </div>
                </ConfirmDialog>
            ) : null}
        </div>
    );
}
