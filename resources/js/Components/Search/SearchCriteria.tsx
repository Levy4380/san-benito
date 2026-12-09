import BackLink from '@/Components/Common/BackLink';
import { Btn } from '@/Components/Form/Btn';
import Field from '@/Components/Form/Field';
import TextInput from '@/Components/Form/TextInput';
import Results from '@/Components/Surfaces/Results';
import { choiceTileClass, focusVisibleClass } from '@/lib/clinico-control';
import { addDays, todayKey } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import {
    BadgeCheck,
    CalendarClock,
    CalendarDays,
    HeartPulse,
    List,
    Search,
    Shield,
    Stethoscope,
    UserRound,
    UserSearch,
    type LucideIcon,
} from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';

/**
 * Criteria of the buscadores (d49, d79). `name` = profesional por nombre o matrícula; `person` = paciente por
 * nombre, DNI o correo; `all` = «Ver todos» (no fixed criterion, everything goes to Refinar).
 */
export type SearchCriterion = 'date' | 'professional' | 'patient' | 'specialty' | 'insurance' | 'upcoming' | 'name' | 'person' | 'all';

export type SearchCriterionOption = {
    key: SearchCriterion;
    label: string;
    icon: LucideIcon;
    /** Free-text criterion (nombre, DNI, matrícula…): no own step, the results ask for the text (d81). */
    text?: boolean;
};

/** Field that asks for the value of the chosen criterion on the start step (controlled). */
export type CriterionFieldProps = { id: string; value: string; onChange: (value: string) => void };

export type SearchStartOption = SearchCriterionOption & {
    /** Visible label of the value field. */
    fieldLabel?: string;
    /** Value field of a pick criterion (its own step). Text criteria have none. */
    field?: (props: CriterionFieldProps) => ReactNode;
};

export const appointmentCriteria = (includeProfessional: boolean, includePatient = true): SearchCriterionOption[] => [
    { key: 'date', label: 'Fecha', icon: CalendarDays },
    ...(includeProfessional ? [{ key: 'professional' as const, label: 'Doctor', icon: Stethoscope }] : []),
    ...(includePatient ? [{ key: 'patient' as const, label: 'Paciente', icon: UserRound }] : []),
    { key: 'specialty', label: 'Especialidad', icon: HeartPulse },
];

/** The patient's own Buscador (d83), turnos and cirugías: Doctor, Fecha, Especialidad o Próximos. */
export const patientOwnCriteria: SearchCriterionOption[] = [
    { key: 'professional', label: 'Doctor', icon: Stethoscope },
    { key: 'date', label: 'Fecha', icon: CalendarDays },
    { key: 'specialty', label: 'Especialidad', icon: HeartPulse },
    /* d103/d104: «Próximos» no pide valor: lista de una los turnos/cirugías que todavía no pasaron. */
    { key: 'upcoming', label: 'Próximos', icon: CalendarClock, text: true },
];

export const surgeryCriteria = (includeProfessional: boolean): SearchCriterionOption[] => [
    { key: 'date', label: 'Fecha', icon: CalendarDays },
    ...(includeProfessional ? [{ key: 'professional' as const, label: 'Doctor', icon: Stethoscope }] : []),
    { key: 'patient', label: 'Paciente', icon: UserRound, text: true },
    { key: 'insurance', label: 'Obra social', icon: Shield },
];

export const professionalCriteria: SearchCriterionOption[] = [
    { key: 'specialty', label: 'Especialidad', icon: HeartPulse },
    { key: 'name', label: 'Nombre o matrícula', icon: BadgeCheck, text: true },
];

export const patientCriteria: SearchCriterionOption[] = [
    { key: 'person', label: 'Nombre, DNI o correo', icon: UserSearch, text: true },
    { key: 'insurance', label: 'Obra social', icon: Shield },
];

/** Reads `?by=` from an Inertia page URL, only if it is one of the allowed criteria. */
export function criterionFromUrl(url: string, allowed: SearchCriterion[]): SearchCriterion | null {
    const value = new URLSearchParams(url.split('?')[1] ?? '').get('by');

    return value && (allowed as string[]).includes(value) ? (value as SearchCriterion) : null;
}

/** Date value with «Hoy» and «Mañana» shortcuts (d79). */
export function DateCriterionField({ id, value, onChange }: CriterionFieldProps) {
    const today = todayKey();
    const shortcuts = [
        { label: 'Hoy', value: today },
        { label: 'Mañana', value: addDays(today, 1) },
    ];

    return (
        <div className="flex flex-col gap-[var(--space-2xs)] sm:flex-row sm:items-center">
            <TextInput id={id} type="date" value={value} onChange={(event) => onChange(event.target.value)} required className="sm:flex-1" />
            <div className="flex gap-[var(--space-2xs)]">
                {shortcuts.map((shortcut) => (
                    <Btn
                        key={shortcut.label}
                        type="button"
                        size="sm"
                        variant={value === shortcut.value ? 'primary' : 'outline'}
                        aria-pressed={value === shortcut.value}
                        onClick={() => onChange(shortcut.value)}
                    >
                        {shortcut.label}
                    </Btn>
                ))}
            </div>
        </div>
    );
}

function CriterionTile({ option, onSelect, featured = false }: { option: SearchCriterionOption; onSelect: () => void; featured?: boolean }) {
    const Icon = option.icon;

    return (
        <button
            type="button"
            onClick={onSelect}
            className={cn(
                choiceTileClass,
                'flex-col gap-[0.6rem] px-[var(--space-sm)] py-[var(--space-md)] text-center',
                featured && 'col-span-2 py-[var(--space-lg)] sm:col-span-full',
                'motion-safe:animate-[rise-in_340ms_var(--ease-out)_both]',
            )}
        >
            <Icon className="size-[1.6rem] shrink-0" aria-hidden strokeWidth={1.9} />
            <strong className="font-display text-[length:var(--text-md)] font-semibold">{option.label}</strong>
        </button>
    );
}

/**
 * Paso previo de los buscadores (d81): «¿Cómo querés buscar?» centered, tiles with icon and title only.
 * A text criterion (`text: true`: nombre, DNI, matrícula…) calls `onText` and goes straight to the results with
 * an empty table that fills as you type. A pick criterion (fecha, especialidad, obra social, doctor…) opens its own
 * step with only its field + «Buscar»; then the results list everything in that category.
 */
export function SearchStart({
    title,
    options,
    initial = null,
    onSearch,
    onText,
    onShowAll,
    showAllLabel = 'Ver todos',
}: {
    title: string;
    options: SearchStartOption[];
    initial?: SearchCriterion | null;
    onSearch: (key: SearchCriterion, value: string) => void;
    onText?: (key: SearchCriterion) => void;
    onShowAll?: () => void;
    showAllLabel?: string;
}) {
    const [selected, setSelected] = useState<SearchCriterion | null>(
        initial && options.some((option) => option.key === initial && !option.text) ? initial : null,
    );
    const [value, setValue] = useState('');
    const current = options.find((option) => option.key === selected) ?? null;
    /* d104: «Próximos» es un botón más grande que ocupa 2 columnas, arriba de las demás opciones. */
    const featured = options.find((option) => option.key === 'upcoming') ?? null;
    const regular = options.filter((option) => option !== featured);
    const columns =
        regular.length === 1
            ? 'max-w-[18rem] grid-cols-1'
            : regular.length === 2
              ? 'grid-cols-2'
              : regular.length === 3
                ? 'grid-cols-2 sm:grid-cols-3'
                : 'grid-cols-2 sm:grid-cols-4';

    const choose = (option: SearchStartOption) => {
        if (option.text) {
            onText?.(option.key);

            return;
        }
        setSelected(option.key);
        setValue('');
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (current && value.trim() !== '') {
            onSearch(current.key, value.trim());
        }
    };

    if (current && current.field) {
        const Icon = current.icon;

        return (
            <Results>
                <BackLink className="shrink-0 self-start" onClick={() => setSelected(null)}>
                    Buscar por
                </BackLink>
                <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto py-[var(--space-sm)]">
                    <form
                        className="mb-0 flex w-full max-w-[24rem] flex-col items-stretch gap-[var(--space-md)] motion-safe:animate-[rise-in_340ms_var(--ease-out)_both]"
                        onSubmit={submit}
                    >
                        <div className="flex flex-col items-center gap-[0.6rem] text-center">
                            <Icon className="text-ink size-[1.6rem] shrink-0" aria-hidden strokeWidth={1.9} />
                            <h2 className="font-display text-ink m-0 text-[length:var(--text-lg)] font-semibold tracking-[-0.02em]">
                                {current.label}
                            </h2>
                        </div>
                        <Field label={current.fieldLabel ?? current.label} htmlFor={`criterion-${current.key}`} flush>
                            {current.field({ id: `criterion-${current.key}`, value, onChange: setValue })}
                        </Field>
                        <Btn type="submit" block disabled={value.trim() === ''}>
                            <Search className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                            Buscar
                        </Btn>
                    </form>
                </div>
            </Results>
        );
    }

    return (
        <Results>
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto py-[var(--space-sm)]">
                <div className="flex w-full max-w-[40rem] flex-col items-center gap-[var(--space-md)] text-center">
                    <h2 className="font-display text-ink m-0 text-[length:var(--text-lg)] font-semibold tracking-[-0.02em]">{title}</h2>
                    <div className="flex w-full flex-col gap-[var(--space-xs)]" role="group" aria-label={title}>
                        {featured ? (
                            <div className="grid w-full grid-cols-2 gap-[var(--space-xs)]">
                                <CriterionTile option={featured} onSelect={() => choose(featured)} featured />
                            </div>
                        ) : null}
                        <div className={cn('grid w-full gap-[var(--space-xs)]', columns)}>
                            {regular.map((option) => (
                                <CriterionTile key={option.key} option={option} onSelect={() => choose(option)} />
                            ))}
                        </div>
                    </div>
                    {onShowAll ? (
                        <button
                            type="button"
                            onClick={onShowAll}
                            className={cn(
                                'text-ink-2 hover:text-accent inline-flex cursor-pointer items-center gap-[0.4rem] border-0 bg-transparent p-0 text-sm font-medium',
                                focusVisibleClass,
                            )}
                        >
                            <List className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                            {showAllLabel}
                        </button>
                    ) : null}
                </div>
            </div>
        </Results>
    );
}

/**
 * Results header of a buscador (d79): which criterion is fixed, as a segmented control. Choosing another one
 * goes back to the start step with that criterion open.
 */
export function CriterionSwitch({
    options,
    current,
    onSwitch,
    trailing,
}: {
    options: SearchCriterionOption[];
    current: SearchCriterion;
    onSwitch: (key: SearchCriterion) => void;
    trailing?: ReactNode;
}) {
    return (
        <div className="flex min-w-0 shrink-0 flex-wrap items-center gap-[var(--space-xs)]">
            <span className="text-ink-2 text-sm">Buscar por</span>
            <div
                className="bg-paper-2 border-rule flex max-w-full min-w-0 gap-[2px] overflow-x-auto rounded-lg border p-[2px]"
                role="group"
                aria-label="Buscar por"
            >
                {options.map((option) => {
                    const active = option.key === current;
                    const Icon = option.icon;

                    return (
                        <button
                            key={option.key}
                            type="button"
                            aria-pressed={active}
                            onClick={() => (active ? undefined : onSwitch(option.key))}
                            className={cn(
                                'text-ink-2 hover:text-ink inline-flex shrink-0 cursor-pointer items-center gap-[0.35rem] rounded-md border-0 bg-transparent px-[0.6rem] py-[0.3rem] text-sm font-medium whitespace-nowrap transition-colors',
                                active && 'bg-paper text-accent hover:text-accent shadow-sm',
                                focusVisibleClass,
                            )}
                        >
                            <Icon className="size-[0.95rem] shrink-0" aria-hidden strokeWidth={2} />
                            {option.label}
                        </button>
                    );
                })}
            </div>
            {trailing}
        </div>
    );
}
