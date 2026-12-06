import { Btn } from '@/Components/Form/Btn';
import { cn } from '@/lib/utils';
import { Check, Trash2, X } from 'lucide-react';
import { FormEvent, ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type ConfirmOptions = {
    title: string;
    message: string;
    confirmLabel?: string;
    danger?: boolean;
};

type Pending = ConfirmOptions & { resolve: (value: boolean) => void };

/**
 * confirm: prompt + cancel/accept. info: entity or a short form. workspace: dense content (agenda, sobreturno).
 * drawer: side panel on md+ (full height, right edge), bottom sheet on phones (Refinar búsqueda).
 */
export type ModalKind = 'confirm' | 'info' | 'workspace' | 'drawer';

type ConfirmDialogProps = {
    title: string;
    message?: ReactNode;
    messageClassName?: string;
    headerAction?: ReactNode;
    children: ReactNode;
    onDismiss: () => void;
    className?: string;
    /** Extra classes for the backdrop (e.g. its own enter/exit animation). */
    scrimClassName?: string;
    kind?: ModalKind;
    /** Initial focus on «Cerrar» (destructive confirms: Enter must not confirm). */
    focusClose?: boolean;
};

/**
 * Mobile-first: on phones confirm/info rise as a bottom sheet (full width, safe-area aware) and
 * workspace fills the screen; from md they are centered and inset from the viewport.
 */
const kindClass: Record<ModalKind, string> = {
    confirm:
        'grid w-full max-h-[calc(100dvh-var(--safe-top)-1.5rem)] overflow-y-auto md:w-[min(26rem,calc(100vw-3rem))] md:max-h-[calc(100dvh-3rem)]',
    info: 'grid w-full max-h-[calc(100dvh-var(--safe-top)-1.5rem)] overflow-y-auto md:w-[min(40rem,calc(100vw-3rem))] md:max-h-[calc(100dvh-3rem)]',
    drawer: 'flex w-full min-h-0 flex-col max-h-[calc(100dvh-var(--safe-top)-1.5rem)] overflow-y-auto animate-sheet-up md:h-[100dvh] md:max-h-none md:w-[min(26rem,100vw)] md:animate-drawer-in',
    workspace:
        'flex h-[100dvh] w-full min-h-0 flex-col overflow-hidden pt-[calc(var(--space-sm)+var(--safe-top))] md:h-[min(42rem,calc(100dvh-3rem))] md:w-[min(72rem,calc(100vw-3rem))] md:max-h-[calc(100dvh-3rem)] md:pt-[var(--space-md)]',
};

const sheetShape: Record<ModalKind, string> = {
    confirm:
        'rounded-t-[calc(var(--radius-card)+6px)] rounded-b-none border-b-0 pb-[calc(var(--space-sm)+var(--safe-bottom))] md:rounded-lg md:border-b md:pb-[var(--space-md)]',
    info: 'rounded-t-[calc(var(--radius-card)+6px)] rounded-b-none border-b-0 pb-[calc(var(--space-sm)+var(--safe-bottom))] md:rounded-lg md:border-b md:pb-[var(--space-md)]',
    drawer: 'rounded-t-[calc(var(--radius-card)+6px)] rounded-b-none border-b-0 pb-[calc(var(--space-sm)+var(--safe-bottom))] md:rounded-none md:border-y-0 md:border-r-0 md:border-l md:pb-[var(--space-md)]',
    workspace: 'rounded-none border-0 pb-[calc(var(--space-sm)+var(--safe-bottom))] md:rounded-lg md:border md:pb-[var(--space-md)]',
};

const FOCUSABLE =
    'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"]),[contenteditable=true]';

/** Open dialogs, innermost last: only the top one reacts to Escape / traps focus. */
const openDialogs: { id: symbol; root: () => HTMLElement | null }[] = [];

/** Everything but the top dialog is `inert` (app shell and lower stacked dialogs). */
function syncInert() {
    const app = document.getElementById('app');
    const top = openDialogs[openDialogs.length - 1];

    app?.toggleAttribute('inert', openDialogs.length > 0);
    openDialogs.forEach((dialog) => dialog.root()?.toggleAttribute('inert', dialog !== top));
}

function focusables(root: HTMLElement): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement);
}

export function ConfirmDialog({
    title,
    message,
    messageClassName,
    headerAction,
    children,
    onDismiss,
    className,
    scrimClassName,
    kind = 'confirm',
    focusClose = false,
}: ConfirmDialogProps) {
    const dismissRef = useRef(onDismiss);
    const rootRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const titleId = useId();
    const messageId = useId();

    useEffect(() => {
        dismissRef.current = onDismiss;
    });

    useEffect(() => {
        const entry = { id: Symbol('dialog'), root: () => rootRef.current };
        const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        openDialogs.push(entry);
        syncInert();

        const panel = panelRef.current;
        if (panel && !panel.contains(document.activeElement)) {
            const auto = panel.querySelector<HTMLElement>('[autofocus],[data-autofocus]');
            (auto ?? panel).focus({ preventScroll: true });
        }

        const onKey = (event: KeyboardEvent) => {
            if (openDialogs[openDialogs.length - 1] !== entry) {
                return;
            }

            if (event.key === 'Escape') {
                event.preventDefault();
                dismissRef.current();

                return;
            }

            if (event.key === 'Tab' && panelRef.current) {
                const items = focusables(panelRef.current);
                if (items.length === 0) {
                    event.preventDefault();
                    panelRef.current.focus();

                    return;
                }

                const first = items[0];
                const last = items[items.length - 1];
                const active = document.activeElement;

                if (event.shiftKey && (active === first || active === panelRef.current)) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && active === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        };

        document.documentElement.classList.add('confirm-open');
        document.addEventListener('keydown', onKey);

        return () => {
            openDialogs.splice(openDialogs.indexOf(entry), 1);
            syncInert();
            if (openDialogs.length === 0) {
                document.documentElement.classList.remove('confirm-open');
            }
            document.removeEventListener('keydown', onKey);
            if (opener && opener.isConnected) {
                opener.focus({ preventScroll: true });
            }
        };
    }, []);

    const dialog = (
        <div
            ref={rootRef}
            className={cn(
                'fixed inset-0 z-[200] grid place-items-end justify-items-stretch',
                kind === 'drawer' ? 'md:place-items-stretch md:justify-items-end' : 'md:place-items-center md:justify-items-center md:p-6',
            )}
            role="presentation"
        >
            <div className={cn('bg-scrim absolute inset-0', scrimClassName)} onClick={onDismiss} aria-hidden />
            <div
                ref={panelRef}
                tabIndex={-1}
                className={cn(
                    'border-rule bg-paper relative z-[1] gap-[var(--space-sm)] border p-[var(--space-sm)] shadow-lg outline-none md:p-[var(--space-md)]',
                    kind === 'drawer' ? null : 'animate-confirm-in',
                    kindClass[kind],
                    sheetShape[kind],
                    className,
                )}
                role={kind === 'confirm' ? 'alertdialog' : 'dialog'}
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={message != null && message !== '' ? messageId : undefined}
            >
                <div className="flex shrink-0 items-start justify-between gap-[var(--space-sm)]">
                    <h2
                        className="font-display text-ink m-0 min-w-0 flex-1 pt-[0.5rem] text-[length:var(--text-md)] leading-[1.3] font-semibold md:pt-[0.35rem]"
                        id={titleId}
                    >
                        {title}
                    </h2>
                    <div className="flex shrink-0 items-center gap-[0.5rem]">
                        {headerAction}
                        <CloseBtn onClick={onDismiss} autoFocus={focusClose} />
                    </div>
                </div>
                {message != null && message !== '' ? (
                    <p className={cn('text-ink-2 m-0 shrink-0 text-sm leading-[1.45]', messageClassName)} id={messageId}>
                        {message}
                    </p>
                ) : null}
                {children}
            </div>
        </div>
    );

    return typeof document === 'undefined' ? dialog : createPortal(dialog, document.body);
}

export function useConfirm() {
    const [pending, setPending] = useState<Pending | null>(null);

    const ask = useCallback((options: ConfirmOptions) => {
        return new Promise<boolean>((resolve) => {
            setPending({ ...options, resolve });
        });
    }, []);

    const close = useCallback(
        (result: boolean) => {
            pending?.resolve(result);
            setPending(null);
        },
        [pending],
    );

    const dialog: ReactNode = pending ? (
        <ConfirmDialog title={pending.title} message={pending.message} onDismiss={() => close(false)} focusClose={pending.danger}>
            <DialogActions>
                <Btn
                    type="button"
                    variant={pending.danger ? 'danger' : 'primary'}
                    className="min-w-[6.5rem]"
                    autoFocus={!pending.danger}
                    onClick={() => close(true)}
                >
                    <ConfirmActionIcon label={pending.confirmLabel ?? 'Confirmar'} />
                    {pending.confirmLabel ?? 'Confirmar'}
                </Btn>
            </DialogActions>
        </ConfirmDialog>
    ) : null;

    return { ask, dialog };
}

/** Dialog footer: actions only, primary/danger last. Closing is always «Cerrar» top-right (`ConfirmDialog`). */
export function DialogActions({ children, className }: { children: ReactNode; className?: string }) {
    return (
        <div
            className={cn(
                'mt-[0.25rem] flex shrink-0 flex-col-reverse gap-[0.5rem] *:w-full sm:flex-row sm:flex-wrap sm:justify-end sm:*:w-auto',
                className,
            )}
        >
            {children}
        </div>
    );
}

/** Icon-only «Cerrar»: rendered by every `ConfirmDialog` in its top-right corner. */
export function CloseBtn({ onClick, autoFocus }: { onClick: () => void; autoFocus?: boolean }) {
    return (
        <Btn type="button" variant="outline" size="icon" aria-label="Cerrar" title="Cerrar" autoFocus={autoFocus} onClick={onClick}>
            <X className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
        </Btn>
    );
}

export function prevent(event: FormEvent) {
    event.preventDefault();
}

function ConfirmActionIcon({ label }: { label: string }) {
    if (label === 'Cancelar turno' || label === 'Cancelar') {
        return <X className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />;
    }

    if (label === 'Borrar' || label === 'Borrar franja' || label === 'Eliminar cuenta' || label === 'Eliminar') {
        return <Trash2 className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />;
    }

    return <Check className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />;
}
