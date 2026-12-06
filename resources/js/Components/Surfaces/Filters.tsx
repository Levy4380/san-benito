import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import { cn } from '@/lib/utils';
import { Check, ListFilter, X } from 'lucide-react';
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';

export type FilterValues = Record<string, string>;

type Props = {
    primary: ReactNode;
    advanced?: ReactNode;
    applied?: FilterValues;
    onApply: (data: FilterValues) => void;
    listExtras?: ReactNode;
    children?: ReactNode;
    className?: string;
    /** Criterio fijo del buscador: sin lupa; Limpiar (danger) después de Filtros. */
    locked?: boolean;
    onClear?: () => void;
    /** Listings with a free search (d72): show «Limpiar búsqueda» while a search or filter is applied. */
    clearable?: boolean;
};

function entriesFromForm(form: HTMLFormElement): FilterValues {
    return Object.fromEntries(Array.from(new FormData(form).entries()).map(([key, value]) => [key, String(value)]));
}

export default function Filters({
    primary,
    advanced,
    applied = {},
    onApply,
    listExtras,
    children,
    className,
    locked = false,
    onClear,
    clearable = false,
}: Props) {
    const [open, setOpen] = useState(false);
    const [panelPrimary, setPanelPrimary] = useState<FilterValues>({});
    const listFormRef = useRef<HTMLFormElement>(null);
    const appliedKey = useMemo(() => JSON.stringify(applied), [applied]);
    const hasAdvanced = advanced != null;
    const filtered = Object.values(applied).some((value) => value !== '' && value !== 'all');

    const applyFromForm = (form: HTMLFormElement) => {
        onApply(entriesFromForm(form));
        setOpen(false);
    };

    const openPanel = () => {
        if (!listFormRef.current) {
            return;
        }

        const fromList = entriesFromForm(listFormRef.current);
        const primaryOnly: FilterValues = { ...fromList };

        for (const key of Object.keys(applied)) {
            delete primaryOnly[key];
        }

        setPanelPrimary(primaryOnly);
        setOpen(true);
    };

    return (
        <>
            <div data-band="" className={cn('flex flex-col gap-[var(--space-sm)] md:flex-row md:items-end', className)}>
                {listExtras}
                {/* Compact toolbar (d54): the primary field carries its own submit (magnifier), Enter searches. */}
                <form
                    ref={listFormRef}
                    className="mb-0 flex w-full min-w-0 items-end gap-[var(--space-xs)] md:flex-1"
                    onSubmit={(event: FormEvent<HTMLFormElement>) => {
                        event.preventDefault();
                        if (locked) {
                            return;
                        }
                        applyFromForm(event.currentTarget);
                    }}
                >
                    <div className="flex min-w-0 flex-1 [&>*]:min-w-0 [&>*]:flex-1">{primary}</div>
                    {Object.entries(applied).map(([name, value]) => (
                        <input key={name} type="hidden" name={name} value={value} />
                    ))}
                    {hasAdvanced ? (
                        <Btn
                            type="button"
                            variant="outline"
                            className="relative size-[var(--control-h)] shrink-0 px-0"
                            aria-label={filtered ? 'Filtros (hay filtros aplicados)' : 'Filtros'}
                            title="Filtros"
                            onClick={openPanel}
                        >
                            <ListFilter className="size-[1.15rem] shrink-0" aria-hidden strokeWidth={2} />
                            {filtered ? (
                                <span
                                    className="absolute top-[0.35rem] right-[0.35rem] size-[0.5rem] rounded-full bg-accent ring-2 ring-paper"
                                    aria-hidden
                                />
                            ) : null}
                        </Btn>
                    ) : null}
                    {(locked || clearable) && onClear ? (
                        <Btn type="button" variant="danger" className="shrink-0 max-md:size-[var(--control-h)] max-md:px-0" aria-label="Limpiar búsqueda" title="Limpiar búsqueda" onClick={onClear}>
                            <X className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                            <span className="max-md:sr-only">Limpiar búsqueda</span>
                        </Btn>
                    ) : null}
                </form>
            </div>
            {open && hasAdvanced ? (
                <ConfirmDialog title="Filtros" onDismiss={() => setOpen(false)} kind="info">
                    <form
                        key={appliedKey}
                        className="mb-0 flex flex-col gap-[var(--space-md)]"
                        onSubmit={(event: FormEvent<HTMLFormElement>) => {
                            event.preventDefault();
                            applyFromForm(event.currentTarget);
                        }}
                    >
                        {Object.entries(panelPrimary).map(([name, value]) => (
                            <input key={name} type="hidden" name={name} value={value} />
                        ))}
                        <div className="grid content-start gap-[var(--space-sm)] sm:grid-cols-2">{advanced}</div>
                        <DialogActions>
                            <Btn type="submit" className="min-w-[6.5rem]">
                                <Check className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                Aplicar
                            </Btn>
                        </DialogActions>
                    </form>
                </ConfirmDialog>
            ) : null}
            {children}
        </>
    );
}
