import Chip, { type ChipValue } from '@/Components/Common/Chip';
import { Btn } from '@/Components/Form/Btn';
import { focusVisibleClass } from '@/lib/clinico-control';
import { phoneInteractivePadClass } from '@/lib/mobile-chrome';
import { cn } from '@/lib/utils';
import { Slot } from '@radix-ui/react-slot';
import { Link } from '@inertiajs/react';
import { CalendarClock, CalendarDays, IdCard, Link2, Stethoscope, UserPlus } from 'lucide-react';
import { useLayoutEffect, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';

const catalogCardBase = cn(
    'flex flex-col items-stretch gap-[0.65rem] rounded-lg border border-rule bg-paper px-[var(--space-sm)] py-[0.7rem] text-left font-inherit text-ink no-underline transition-[border-color,background-color] duration-short ease-out [&_strong]:font-display [&_strong]:text-[length:var(--text-md)] [&_strong]:font-semibold [&_span:not([class*="inline-flex"])]:text-sm [&_span:not([class*="inline-flex"])]:text-ink-2',
    phoneInteractivePadClass,
);

const catalogCardInteractive = cn('cursor-pointer hover:border-accent', focusVisibleClass);

export type CatalogAction =
    | { kind: 'info'; href: string; name?: string; label?: string }
    | { kind: 'info'; onClick: () => void; name?: string; label?: string }
    | { kind: 'slots'; href: string }
    | { kind: 'agenda'; href: string; name?: string }
    | { kind: 'agenda'; onClick: () => void; name?: string }
    | { kind: 'assign'; onClick: () => void; short?: boolean }
    | { kind: 'surgery'; onClick: () => void; name?: string }
    | { kind: 'link'; onClick: () => void; pending?: boolean };

export type CatalogLayout = 'grid' | 'list';

type Common = {
    children?: ReactNode;
    className?: string;
    selected?: boolean;
    asChild?: boolean;
    title?: string;
    /** Category pill at the top right (specialty, health insurance, role; d54). */
    chip?: ChipValue;
    /** One identifier under the name (DNI, license, email), left of the actions. */
    meta?: string;
    /** Monospace `meta` (DNI, license number). */
    metaMono?: boolean;
    actions?: CatalogAction[];
};

type ButtonProps = Common &
    ButtonHTMLAttributes<HTMLButtonElement> & {
        as?: 'button';
    };

type DivProps = Common &
    HTMLAttributes<HTMLDivElement> & {
        as: 'div';
    };

type Props = ButtonProps | DivProps;

/* Phones: «Abrir ficha» is a square icon button so the actions fit beside the DNI (d54). */
const infoPhoneClass = 'max-md:w-[var(--control-h-sm)] max-md:px-0';

function CatalogActionButtons({ actions, className }: { actions: CatalogAction[]; className?: string }) {
    return (
        <CatalogCardActions className={className}>
            {actions.map((action) => {
                if (action.kind === 'info') {
                    const aria = action.name ? `Abrir ficha de ${action.name}` : 'Abrir ficha';
                    const label = action.label ?? 'Abrir ficha';
                    const icon = <IdCard className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />;

                    if ('onClick' in action) {
                        return (
                            <Btn
                                key="info"
                                type="button"
                                size="sm"
                                variant="outline"
                                className={infoPhoneClass}
                                aria-label={aria}
                                title={aria}
                                onClick={action.onClick}
                            >
                                {icon}
                                <span className="max-md:sr-only">{label}</span>
                            </Btn>
                        );
                    }

                    return (
                        <Btn key={`info-${action.href}`} size="sm" variant="outline" className={infoPhoneClass} asChild>
                            <Link href={action.href} aria-label={aria} title={aria}>
                                {icon}
                                <span className="max-md:sr-only">{label}</span>
                            </Link>
                        </Btn>
                    );
                }

                if (action.kind === 'slots') {
                    return (
                        <Btn key={`slots-${action.href}`} size="sm" asChild>
                            <Link href={action.href}>
                                <CalendarClock className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                Ver turnos
                            </Link>
                        </Btn>
                    );
                }

                if (action.kind === 'agenda') {
                    const aria = action.name ? `Ver agenda de ${action.name}` : 'Ver agenda';
                    const icon = <CalendarDays className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />;

                    if ('onClick' in action) {
                        return (
                            <Btn key="agenda" type="button" size="sm" aria-label={aria} title={aria} onClick={action.onClick}>
                                {icon}
                                Ver agenda
                            </Btn>
                        );
                    }

                    return (
                        <Btn key={`agenda-${action.href}`} size="sm" asChild>
                            <Link href={action.href} aria-label={aria} title={aria}>
                                {icon}
                                Ver agenda
                            </Link>
                        </Btn>
                    );
                }

                if (action.kind === 'assign') {
                    return (
                        <Btn key="assign" type="button" size="sm" aria-label="Asignar turno" title="Asignar turno" onClick={action.onClick}>
                            <UserPlus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                            Asignar{action.short ? null : <span className="max-md:hidden">&nbsp;turno</span>}
                        </Btn>
                    );
                }

                if (action.kind === 'surgery') {
                    const aria = action.name ? `Solicitar cirugía para ${action.name}` : 'Solicitar cirugía';

                    return (
                        <Btn key="surgery" type="button" size="sm" variant="outline" aria-label={aria} title={aria} onClick={action.onClick}>
                            <Stethoscope className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                            Solicitar
                        </Btn>
                    );
                }

                return (
                    <Btn key="link" type="button" size="sm" disabled={action.pending} aria-busy={action.pending} onClick={action.onClick}>
                        <Link2 className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                        {action.pending ? 'Vinculando…' : 'Vincular'}
                    </Btn>
                );
            })}
        </CatalogCardActions>
    );
}

export default function CatalogCard({
    as,
    asChild = false,
    selected = false,
    className,
    children,
    title,
    chip,
    meta,
    metaMono = false,
    actions,
    ...props
}: Props) {
    const structured = title !== undefined;
    const resolvedAs = as ?? (structured ? 'div' : 'button');
    const interactive = asChild || resolvedAs === 'button' || typeof (props as { onClick?: unknown }).onClick === 'function';
    const classes = cn(catalogCardBase, interactive && catalogCardInteractive, selected && 'border-accent bg-accent-soft', className);
    const hasActions = actions !== undefined && actions.length > 0;
    /* Two rows (d54): name + chip, then the identifier + the actions (they wrap under it when narrow). */
    const body = structured ? (
        <div className="flex h-full w-full min-w-0 flex-1 flex-col justify-between gap-[0.5rem]">
            <div className="flex min-w-0 items-start justify-between gap-[0.5rem]">
                <strong className="min-w-0 truncate">{title}</strong>
                {chip ? <Chip {...chip} /> : null}
            </div>
            {meta || hasActions ? (
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-[0.75rem] gap-y-[0.5rem]">
                    {meta ? <span className={cn('min-w-0 truncate', metaMono && 'font-mono')}>{meta}</span> : <span aria-hidden />}
                    {hasActions ? <CatalogActionButtons actions={actions} className="mt-0 ml-auto" /> : null}
                </div>
            ) : null}
        </div>
    ) : (
        children
    );

    if (asChild) {
        return (
            <Slot className={classes} {...props}>
                {body}
            </Slot>
        );
    }

    if (resolvedAs === 'div') {
        return (
            <div className={classes} {...(props as HTMLAttributes<HTMLDivElement>)}>
                {body}
            </div>
        );
    }

    return (
        <button type="button" className={classes} {...(props as ButtonHTMLAttributes<HTMLButtonElement>)}>
            {body}
        </button>
    );
}

export function CatalogCardActions({ children, className }: { children: ReactNode; className?: string }) {
    const ref = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const root = ref.current;

        if (!root) {
            return;
        }

        const measure = () => {
            const items = [...root.children] as HTMLElement[];

            if (items.length === 0) {
                return;
            }

            /* Equal widths only from md up; on phones each action keeps its own (icon-only «Abrir ficha», d54). */
            if (!window.matchMedia('(min-width: 768px)').matches) {
                for (const item of items) {
                    item.style.width = '';
                }

                return;
            }

            for (const item of items) {
                item.style.width = 'max-content';
            }

            const max = Math.ceil(Math.max(...items.map((item) => item.getBoundingClientRect().width)));
            const styles = getComputedStyle(root);
            const gap = Number.parseFloat(styles.columnGap || styles.gap) || 0;
            const available = root.parentElement?.clientWidth ?? root.clientWidth;
            const needed = max * items.length + gap * (items.length - 1);
            const width = needed > available ? Math.floor((available - gap * (items.length - 1)) / items.length) : max;

            for (const item of items) {
                item.style.width = `${width}px`;
            }
        };

        let cancelled = false;

        measure();
        window.addEventListener('resize', measure);
        void document.fonts?.ready.then(() => {
            if (!cancelled) {
                measure();
            }
        });

        return () => {
            cancelled = true;
            window.removeEventListener('resize', measure);
        };
    }, [children]);

    return (
        <div ref={ref} className={cn('mt-auto flex w-max max-w-full flex-row flex-nowrap items-stretch gap-[0.35rem]', className)}>
            {children}
        </div>
    );
}

export function CatalogGrid({
    layout = 'grid',
    children,
    className,
}: {
    layout?: CatalogLayout;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn(
                'grid min-h-0 w-full flex-1 content-start gap-[var(--space-sm)] overflow-y-auto',
                layout === 'list' ? 'grid-cols-1' : 'grid-cols-1 md:[grid-template-columns:repeat(auto-fill,minmax(min(100%,16rem),1fr))]',
                className,
            )}
        >
            {children}
        </div>
    );
}
