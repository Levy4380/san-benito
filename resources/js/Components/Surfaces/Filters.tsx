import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import { focusVisibleClass } from '@/lib/clinico-control';
import { cn } from '@/lib/utils';
import { Check, ListFilter, X } from 'lucide-react';
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';

export type FilterValues = Record<string, string>;

/** Phones (d80): an applied advanced filter shown as a removable chip under the search field. */
export type FilterChip = {
    /** Form field name (`health_insurance_id`). */
    name: string;
    /** Visible text («Obra social: OSDE»). */
    label: string;
    /** Value that means «no filter» for this field (default `''`). */
    clear?: string;
};

type ChipOption = { value: string; label: string };

/**
 * Chips for the applied advanced filters: one per `defs` entry whose value is set (not `''` / `all` / its `clear`).
 * `options` maps ids to names; `format` formats free values (dates).
 */
export function filterChips(
    applied: FilterValues,
    defs: { name: string; label: string; options?: ChipOption[]; format?: (value: string) => string; clear?: string }[],
): FilterChip[] {
    return defs.flatMap((def) => {
        const value = applied[def.name];

        if (value === undefined || value === '' || value === 'all' || value === def.clear) {
            return [];
        }

        const text = def.options ? def.options.find((option) => option.value === value)?.label : def.format ? def.format(value) : value;

        return text ? [{ name: def.name, label: `${def.label}: ${text}`, clear: def.clear }] : [];
    });
}

type Props = {
    primary: ReactNode;
    advanced?: ReactNode;
    applied?: FilterValues;
    onApply: (data: FilterValues) => void;
    listExtras?: ReactNode;
    children?: ReactNode;
    className?: string;
    /** Criterio fijo del buscador: Enter no busca (el campo es de solo lectura; su X limpia, d72). */
    locked?: boolean;
    /** Phones (d80): applied advanced filters as removable chips; the filter button shows their count. */
    chips?: FilterChip[];
};

function entriesFromForm(form: HTMLFormElement): FilterValues {
    return Object.fromEntries(Array.from(new FormData(form).entries()).map(([key, value]) => [key, String(value)]));
}

function appliedLabel(count: number): string {
    if (count === 0) {
        return 'hay filtros aplicados';
    }

    return count === 1 ? '1 filtro aplicado' : `${count} filtros aplicados`;
}

export default function Filters({ primary, advanced, applied = {}, onApply, listExtras, children, className, locked = false, chips = [] }: Props) {
    const [open, setOpen] = useState(false);
    const [panelPrimary, setPanelPrimary] = useState<FilterValues>({});
    const listFormRef = useRef<HTMLFormElement>(null);
    const appliedKey = useMemo(() => JSON.stringify(applied), [applied]);
    const hasAdvanced = advanced != null;
    const filtered = Object.values(applied).some((value) => value !== '' && value !== 'all');

    const removeChip = (chip: FilterChip) => {
        if (!listFormRef.current) {
            return;
        }

        onApply({ ...entriesFromForm(listFormRef.current), [chip.name]: chip.clear ?? '' });
    };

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
                    {/* Default button: Enter searches even with several text fields and the X in place of the magnifier (d81). */}
                    <button type="submit" className="sr-only" tabIndex={-1} aria-hidden>
                        Buscar
                    </button>
                    <div className="flex min-w-0 flex-1 [&>*]:min-w-0 [&>*]:flex-1">{primary}</div>
                    {Object.entries(applied).map(([name, value]) => (
                        <input key={name} type="hidden" name={name} value={value} />
                    ))}
                    {hasAdvanced ? (
                        <Btn
                            type="button"
                            variant="outline"
                            className="relative shrink-0 max-md:size-[var(--control-h)] max-md:px-0"
                            aria-label={filtered ? `Refinar búsqueda (${appliedLabel(chips.length)})` : 'Refinar búsqueda'}
                            title="Refinar búsqueda"
                            aria-haspopup="dialog"
                            onClick={openPanel}
                        >
                            <ListFilter className="size-[1.15rem] shrink-0" aria-hidden strokeWidth={2} />
                            <span className="max-md:sr-only">Refinar búsqueda</span>
                            {filtered ? (
                                <span
                                    className={cn(
                                        'bg-accent ring-paper absolute top-[0.35rem] right-[0.35rem] size-[0.5rem] rounded-full ring-2',
                                        chips.length > 0 && 'max-sm:hidden',
                                    )}
                                    aria-hidden
                                />
                            ) : null}
                            {chips.length > 0 ? (
                                /* Phones (d80): count of applied filters instead of the dot. */
                                <span
                                    className="bg-accent text-accent-ink absolute -top-[0.35rem] -right-[0.35rem] grid h-[1.15rem] min-w-[1.15rem] place-items-center rounded-full px-[0.25rem] text-[0.7rem] leading-none font-semibold sm:hidden"
                                    aria-hidden
                                >
                                    {chips.length}
                                </span>
                            ) : null}
                        </Btn>
                    ) : null}
                </form>
                {chips.length > 0 ? (
                    <ul aria-label="Filtros aplicados" className="m-0 flex list-none flex-wrap gap-[0.4rem] p-0 sm:hidden">
                        {chips.map((chip) => (
                            <li key={chip.name}>
                                <button
                                    type="button"
                                    onClick={() => removeChip(chip)}
                                    aria-label={`Quitar filtro ${chip.label}`}
                                    className={cn(
                                        'border-accent-soft bg-accent-soft text-accent relative inline-flex h-[2rem] max-w-full cursor-pointer items-center gap-[0.25rem] rounded-full border pr-[0.4rem] pl-[0.65rem] text-[0.8125rem]',
                                        /* 44px tap target around the 32px chip. */
                                        "after:absolute after:inset-x-0 after:-inset-y-[0.375rem] after:content-['']",
                                        focusVisibleClass,
                                    )}
                                >
                                    <span className="min-w-0 truncate">{chip.label}</span>
                                    <X className="size-[0.9rem] shrink-0" aria-hidden strokeWidth={2.4} />
                                </button>
                            </li>
                        ))}
                    </ul>
                ) : null}
            </div>
            {open && hasAdvanced ? (
                <ConfirmDialog title="Refinar búsqueda" onDismiss={() => setOpen(false)} kind="drawer">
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
                        <div className="grid content-start gap-[var(--space-sm)]">{advanced}</div>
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
