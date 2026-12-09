import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import { focusVisibleClass } from '@/lib/clinico-control';
import { useIsPhone } from '@/lib/use-media-query';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { EllipsisVertical, Info, ListChecks, type LucideIcon } from 'lucide-react';
import { createContext, Fragment, useContext, useState, type Key, type ReactNode } from 'react';

/** Where a column goes in the phone card (d80). Without it: secondary line 1, and a cell of the data grid. */
export type DataTableCardSlot = {
    /** `title`: bold main line (default for the `primary` column); `lead`: left of the card instead of the avatar (turno time);
     *  `status`: right of the title (badge); `hidden`: not on the card, only in the data grid. */
    role?: 'title' | 'lead' | 'status' | 'hidden';
    /** Secondary line (1 or 2) of a plain column. */
    line?: 1 | 2;
    /** Text before the value in the secondary line («DNI»). */
    prefix?: string;
    /** Title column: circle with the initials on the left. */
    avatar?: boolean;
    /** Card-only rendering (e.g. only the start time as lead). Defaults to `cell`. */
    render?: (row: never) => ReactNode;
    /** `false`: not repeated in the data grid of the drawer. */
    detail?: boolean;
};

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
    /** Phone card placement (d80). The `actions` column (key `actions`) always becomes the card itself. */
    card?: Omit<DataTableCardSlot, 'render'> & { render?: (row: T) => ReactNode };
};

type Props<T> = {
    columns: DataTableColumn<T>[];
    rows: T[];
    rowKey: (row: T) => Key;
    /** Accessible name of the table («Pacientes»). */
    label: string;
    /** Full-width band above a row (e.g. «Programadas» in approved surgeries). */
    groupLabel?: (row: T) => string | null | undefined;
    /** Phone only: sticky day header before the first row of each value (turnos, d80). */
    cardGroup?: (row: T) => string;
    className?: string;
};

/* Phones: tighter cells; the table scrolls sideways inside its surface. */
const cellPad = 'px-[0.6rem] py-[0.5rem] md:px-[var(--space-sm)] md:py-[0.6rem]';

const ACTIONS_KEY = 'actions';

/**
 * Reusable table: hairline surface that ends at the last row (scrolls when taller than the space), sticky header.
 * Phones (<640px, d80): the same rows as a list of cards; the actions cell becomes the card (tap = data + actions drawer).
 */
export default function DataTable<T>(props: Props<T>) {
    const phone = useIsPhone();

    return phone ? <CardList {...props} /> : <Table {...props} />;
}

function Table<T>({ columns, rows, rowKey, label, groupLabel, className }: Props<T>) {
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

/* ---------- Phone cards (d80) ---------- */

type CardDetail = { key: string; label: string; value: ReactNode };

type CardContextValue = {
    /** Visible content of the card (lead/avatar, title, status, secondary lines). */
    content: ReactNode;
    /** Drawer title (the person's name); falls back to the row name of `TableRowActions`. */
    title: string | null;
    subtitle: ReactNode;
    details: CardDetail[];
    /** Hora (slot `lead`) de las cards con fecha: va en el encabezado azul junto al día, no dentro de la card. */
    lead: ReactNode;
};

/** Set by the card list around the actions cell: `TableRowActions` then renders the whole card. */
const CardContext = createContext<CardContextValue | null>(null);

const HONORIFIC = /^(dr|dra|lic|ing|prof)\.?\s+/i;

function cardInitials(name: string): string {
    return name
        .replace(HONORIFIC, '')
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
}

function isEmpty(value: ReactNode): boolean {
    return value === null || value === undefined || value === false || value === '';
}

/** «a · b · c», skipping empty parts. */
function joinDot(parts: ReactNode[]): ReactNode {
    const shown = parts.filter((part) => !isEmpty(part));

    if (shown.length === 0) {
        return null;
    }

    return shown.map((part, index) => (
        <Fragment key={index}>
            {index > 0 ? ' · ' : null}
            {part}
        </Fragment>
    ));
}

function slotOf<T>(column: DataTableColumn<T>, titleKey: string | undefined): DataTableCardSlot['role'] | 'line' {
    if (column.card?.role) {
        return column.card.role;
    }

    return column.key === titleKey ? 'title' : 'line';
}

function buildCard<T>(columns: DataTableColumn<T>[], row: T, leadInHeader = false): CardContextValue {
    const plain = columns.filter((column) => column.key !== ACTIONS_KEY);
    const titleKey = (plain.find((column) => column.card?.role === 'title') ?? plain.find((column) => column.primary && !column.card?.role))?.key;
    const render = (column: DataTableColumn<T>) => (column.card?.render ?? column.cell)(row);

    let title: ReactNode = null;
    let avatar = false;
    let lead: ReactNode = null;
    let status: ReactNode = null;
    const lines: Record<1 | 2, ReactNode[]> = { 1: [], 2: [] };
    const details: CardDetail[] = [];

    for (const column of plain) {
        const slot = slotOf(column, titleKey);

        if (slot === 'title') {
            title = render(column);
            avatar = Boolean(column.card?.avatar);
            continue;
        }

        if (column.card?.detail !== false) {
            const full = column.cell(row);
            details.push({ key: column.key, label: column.header, value: isEmpty(full) ? '—' : full });
        }

        if (slot === 'hidden') {
            continue;
        }

        const value = render(column);

        if (slot === 'lead') {
            lead = value;
        } else if (slot === 'status') {
            status = value;
        } else if (!isEmpty(value)) {
            const prefix = column.card?.prefix;
            lines[column.card?.line ?? 1].push(
                prefix ? (
                    <>
                        {prefix} {value}
                    </>
                ) : (
                    value
                ),
            );
        }
    }

    const titleText = typeof title === 'string' ? title : null;
    const line1 = joinDot(lines[1]);
    const line2 = joinDot(lines[2]);

    const content = (
        <>
            {lead && !leadInHeader ? (
                <span className="text-ink w-[3rem] shrink-0 pt-[0.1rem] font-mono text-[0.95rem] font-medium">{lead}</span>
            ) : avatar && titleText ? (
                <span
                    aria-hidden
                    className="bg-accent-soft text-accent grid size-[2.25rem] shrink-0 place-items-center rounded-full text-[0.8rem] font-semibold"
                >
                    {cardInitials(titleText)}
                </span>
            ) : null}
            <span className="flex min-w-0 flex-1 flex-col gap-[0.2rem]">
                <span className="flex min-w-0 items-start justify-between gap-[0.5rem]">
                    <span className="font-display text-ink min-w-0 truncate text-[length:var(--text-md)] leading-[1.25] font-semibold">{title}</span>
                    {status ? <span className="shrink-0">{status}</span> : null}
                </span>
                {line1 ? <span className="text-ink-2 truncate text-[0.8125rem]">{line1}</span> : null}
                {line2 ? <span className="text-ink-2 truncate text-[0.8125rem]">{line2}</span> : null}
            </span>
        </>
    );

    return { content, title: titleText, subtitle: joinDot([lead, line1]), details, lead: leadInHeader ? lead : null };
}

/* Encabezado azul de las cards mobiles, como el resumen del turno reservado (d104): día y hora juntos, más grande. */
const cardBand =
    'bg-accent text-accent-ink flex items-baseline justify-between gap-[0.5rem] px-[0.75rem] py-[0.6rem] text-[0.95rem] font-semibold tracking-[0.02em] uppercase';

function CardList<T>({ columns, rows, rowKey, label, groupLabel, cardGroup, className }: Props<T>) {
    const actions = columns.find((column) => column.key === ACTIONS_KEY);

    return (
        <div
            className={cn(
                'border-rule bg-paper min-h-0 w-full flex-[0_1_auto] overflow-x-hidden overflow-y-auto rounded-[var(--radius-card)] border',
                className,
            )}
        >
            <ul aria-label={label} className="m-0 list-none p-0">
                {rows.map((row) => {
                    const day = cardGroup?.(row);
                    const group = groupLabel?.(row);
                    const card = buildCard(columns, row, day !== undefined);

                    return (
                        <Fragment key={rowKey(row)}>
                            {group ? (
                                <li role="presentation" className={cardBand}>
                                    {group}
                                </li>
                            ) : null}
                            {day !== undefined ? (
                                <li role="presentation" className={cn(cardBand, 'border-accent-ink/15 border-t first:border-t-0')}>
                                    <span className="min-w-0 truncate">{day}</span>
                                    {card.lead ? (
                                        <span className="shrink-0 font-mono text-[1.15rem] leading-none tabular-nums">{card.lead}</span>
                                    ) : null}
                                </li>
                            ) : null}
                            <li className="border-rule border-b last:border-b-0">
                                {actions ? (
                                    <CardContext.Provider value={card}>{actions.cell(row)}</CardContext.Provider>
                                ) : (
                                    <div className="flex gap-[0.7rem] px-[0.75rem] py-[0.7rem]">{card.content}</div>
                                )}
                            </li>
                        </Fragment>
                    );
                })}
            </ul>
        </div>
    );
}

/* ---------- Row actions ---------- */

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
    /** Phone drawer: label of the button that opens `view` (default «Ver ficha completa»). */
    viewLabel?: string;
    actions: RowAction[];
    /** Extra controls inside the modal (e.g. Atendido / Ausente), rendered above the actions list. */
    extra?: (close: () => void) => ReactNode;
};

const rowIcon = 'size-[1.05rem] shrink-0';

function ActionList({ actions, extra, close }: { actions: RowAction[]; extra?: RowActionsProps['extra']; close: () => void }) {
    return (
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
    );
}

/**
 * Every table row has two buttons (d71, d75): «Info» opens the row's ficha / detail (modal or page) and «Acciones»
 * opens a modal with what the viewer may do with it, by permissions. No actions: «Acciones» is disabled.
 * Inside the phone card list it renders the card instead (d80).
 */
export function TableRowActions(props: RowActionsProps) {
    const card = useContext(CardContext);

    return card ? <CardRowActions {...props} card={card} /> : <DesktopRowActions {...props} />;
}

function DesktopRowActions({ name, view, viewDisabledReason, actions, extra }: RowActionsProps) {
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
                    <ActionList actions={actions} extra={extra} close={close} />
                </ConfirmDialog>
            ) : null}
        </div>
    );
}

/**
 * Phone card (d80): tapping the card opens one drawer with the row data (2-column grid) and its actions;
 * the ⋮ button opens the actions-only drawer (same as «Acciones» on desktop).
 */
function CardRowActions({ name, view, viewLabel = 'Ver ficha completa', actions, extra, card }: RowActionsProps & { card: CardContextValue }) {
    const [open, setOpen] = useState<'card' | 'actions' | null>(null);
    const close = () => setOpen(null);
    const title = card.title ?? name;
    const empty = actions.length === 0 && !extra;

    return (
        <div className="flex items-stretch">
            <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setOpen('card')}
                className={cn(
                    'text-ink flex min-h-[3.5rem] min-w-0 flex-1 cursor-pointer items-start gap-[0.7rem] border-0 bg-transparent py-[0.7rem] pr-[0.25rem] pl-[0.75rem] text-left',
                    'duration-short transition-colors ease-out active:bg-[var(--color-hover-ink)]',
                    focusVisibleClass,
                )}
            >
                {card.content}
                <span className="sr-only">. Ver datos y acciones</span>
                <span aria-hidden className="bg-accent-soft text-accent grid size-[1.75rem] shrink-0 place-items-center self-center rounded-full">
                    <Info className="size-[1.05rem]" strokeWidth={2} />
                </span>
            </button>
            <button
                type="button"
                disabled={empty}
                aria-haspopup="dialog"
                aria-label={empty ? `Sin acciones disponibles para ${title}` : `Acciones de ${title}`}
                onClick={() => setOpen('actions')}
                className={cn(
                    'text-ink-2 grid min-h-[2.75rem] w-[2.875rem] shrink-0 cursor-pointer place-items-center border-0 bg-transparent disabled:cursor-not-allowed disabled:opacity-45',
                    'duration-short transition-colors ease-out active:bg-[var(--color-hover-ink)]',
                    focusVisibleClass,
                )}
            >
                <EllipsisVertical className="size-[1.25rem]" aria-hidden strokeWidth={2} />
            </button>
            {open === 'actions' ? (
                <ConfirmDialog title="Acciones" message={title} onDismiss={close} kind="drawer">
                    <ActionList actions={actions} extra={extra} close={close} />
                </ConfirmDialog>
            ) : null}
            {open === 'card' ? (
                <ConfirmDialog title={title} message={card.subtitle} onDismiss={close} kind="drawer">
                    <div className="grid gap-[var(--space-sm)]">
                        {card.details.length > 0 ? (
                            <dl className="border-rule bg-paper m-0 grid grid-cols-2 gap-x-[0.9rem] gap-y-[0.75rem] rounded-[var(--radius-card)] border p-[0.75rem]">
                                {card.details.map((detail) => (
                                    <div key={detail.key} className="min-w-0">
                                        <dt className="text-ink-2 text-xs">{detail.label}</dt>
                                        <dd className="text-ink m-0 mt-[0.15rem] text-[0.9375rem] [overflow-wrap:anywhere]">{detail.value}</dd>
                                    </div>
                                ))}
                            </dl>
                        ) : null}
                        {view ? (
                            'href' in view ? (
                                <Btn variant="outline" block className="justify-start" asChild>
                                    <Link href={view.href}>
                                        <Info className={rowIcon} aria-hidden strokeWidth={2} />
                                        {viewLabel}
                                    </Link>
                                </Btn>
                            ) : (
                                <Btn
                                    type="button"
                                    variant="outline"
                                    block
                                    className="justify-start"
                                    onClick={() => {
                                        close();
                                        view.onClick();
                                    }}
                                >
                                    <Info className={rowIcon} aria-hidden strokeWidth={2} />
                                    {viewLabel}
                                </Btn>
                            )
                        ) : null}
                        {!empty ? (
                            <>
                                <h3 className="text-ink-2 m-0 mt-[0.25rem] text-xs font-semibold tracking-[0.04em] uppercase">Acciones</h3>
                                <ActionList actions={actions} extra={extra} close={close} />
                            </>
                        ) : null}
                    </div>
                </ConfirmDialog>
            ) : null}
        </div>
    );
}
