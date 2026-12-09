import Chip from '@/Components/Common/Chip';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import StepPills from '@/Components/Common/StepPills';
import { Btn } from '@/Components/Form/Btn';
import Combobox from '@/Components/Form/Combobox';
import FieldError from '@/Components/Form/FieldError';
import SearchInput from '@/Components/Form/SearchInput';
import CatalogCard from '@/Components/Surfaces/CatalogCard';
import Empty from '@/Components/Surfaces/Empty';
import Results, { ResultList } from '@/Components/Surfaces/Results';
import { choiceTileClass, focusVisibleClass } from '@/lib/clinico-control';
import { formatDateLabel, shortDateLabel, wallTime } from '@/lib/datetime';
import { specialtyChip, specialtyNames } from '@/lib/specialties';
import { cn } from '@/lib/utils';
import type { ProfessionalRecord, Slot, Specialty } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowRight, CalendarClock, Info, NotebookPen, Pencil, ShieldCheck, UserRound, type LucideIcon } from 'lucide-react';
import { useMemo, useRef, useState, type ReactNode } from 'react';

type Coverage = 'particular' | 'health_insurance';

type Step = 'coverage' | 'specialty' | 'professional' | 'horario' | 'confirm';

const STEPS: { key: Step; label: string }[] = [
    { key: 'coverage', label: 'Cobertura' },
    { key: 'specialty', label: 'Especialidad' },
    { key: 'professional', label: 'Profesional' },
    { key: 'horario', label: 'Horario' },
    { key: 'confirm', label: 'Confirmar' },
];

type WizardProfessional = ProfessionalRecord & { next_starts_at?: string | null };

type Props = {
    specialties: Specialty[];
    professionals: WizardProfessional[];
    nearest_professional_id: number | null;
    professional: ProfessionalRecord | null;
    slots: Slot[];
    has_health_insurance: boolean;
    my_health_insurance: { id: number; name: string } | null;
    filters: {
        coverage: Coverage | null;
        specialty_id: number | null;
        professional_id: number | null;
        date: string | null;
        starts_at: string | null;
    };
    /** d77: the offered slot the patient is confirming (null = back to Horario). */
    confirm: Slot | null;
};

const PATH = '/paciente/reserva';

/** Wizard URL for a step: each step keeps the choices made before it (d24, d40, d77). */
function stepHref(query: Record<string, string | number | null | undefined>): string {
    const params = new URLSearchParams();

    for (const [key, value] of Object.entries(query)) {
        if (value !== null && value !== undefined && value !== '') {
            params.set(key, String(value));
        }
    }

    const search = params.toString();

    return search ? `${PATH}?${search}` : PATH;
}

/**
 * Reservar turno (d24, d40, d77): Cobertura → Especialidad → Profesional → Horario → Confirmar.
 * Each step is a URL; the content slides in the direction of travel and the chips above the step
 * jump back to an earlier choice. A successful POST lands on «Listo» (`Patient/BookDone`).
 */
export default function Book({
    specialties,
    professionals,
    nearest_professional_id,
    professional,
    slots,
    my_health_insurance,
    filters,
    confirm,
}: Props) {
    const step: Step = !filters.coverage
        ? 'coverage'
        : !filters.specialty_id
          ? 'specialty'
          : !filters.professional_id || !professional
            ? 'professional'
            : confirm
              ? 'confirm'
              : 'horario';
    const index = STEPS.findIndex((item) => item.key === step);
    const previous = useRef(index);
    const direction = index < previous.current ? 'back' : 'fwd';
    previous.current = index;

    const coverageQuery = { coverage: filters.coverage };
    const specialtyQuery = { ...coverageQuery, specialty_id: filters.specialty_id };
    const professionalQuery = { ...specialtyQuery, professional_id: filters.professional_id };
    const hrefs: Record<Step, string> = {
        coverage: PATH,
        specialty: stepHref(coverageQuery),
        professional: stepHref(specialtyQuery),
        horario: stepHref(professionalQuery),
        confirm: stepHref({ ...professionalQuery, starts_at: filters.starts_at }),
    };
    const backHref = index > 0 ? hrefs[STEPS[index - 1].key] : undefined;

    const coverageName = filters.coverage === 'health_insurance' ? (my_health_insurance?.name ?? 'Obra social') : 'Particular';
    const specialty = specialties.find((item) => item.id === filters.specialty_id) ?? null;

    const go = (query: Record<string, string | number | null>) => {
        router.get(stepHref(query), {}, { preserveState: true });
    };

    const trail: { step: Step; label: string; value: string }[] = [];
    if (index >= 1 && step !== 'confirm') {
        trail.push({ step: 'coverage', label: 'Cobertura', value: coverageName });
    }
    if (index >= 2 && step !== 'confirm' && specialty) {
        trail.push({ step: 'specialty', label: 'Especialidad', value: specialty.name });
    }
    if (index >= 3 && step !== 'confirm' && professional) {
        trail.push({ step: 'professional', label: 'Profesional', value: professional.display_name });
    }

    return (
        <>
            <Head title="Reservar turno" />
            <PageScreen
                header={
                    <PageHeader title="Reservar turno" backHref={backHref} backLabel="Atrás" steps={<StepPills steps={STEPS} current={step} />} />
                }
            >
                <StageCard id="book-body">
                    <Results className="gap-[var(--space-md)] overflow-y-auto max-md:gap-[var(--space-sm)]">
                        {trail.length > 0 ? (
                            <nav aria-label="Tu turno" className="text-ink-2 flex shrink-0 flex-wrap items-center gap-[0.4rem] text-sm">
                                <span className="max-md:sr-only">Tu turno:</span>
                                {trail.map((item) => (
                                    <Link
                                        key={item.step}
                                        href={hrefs[item.step]}
                                        preserveState
                                        title={`Cambiar ${item.label.toLowerCase()}`}
                                        className={cn(
                                            'border-rule bg-paper text-ink duration-short hover:border-accent hover:bg-accent hover:text-accent-ink inline-flex min-h-[2rem] max-w-full items-center gap-[0.35rem] rounded-full border px-[0.7rem] no-underline transition-[border-color,background-color,color] ease-out max-md:min-h-[2.25rem]',
                                            focusVisibleClass,
                                        )}
                                    >
                                        <span className="sr-only">{item.label}: </span>
                                        <strong className="min-w-0 truncate font-semibold">{item.value}</strong>
                                        <Pencil className="size-[0.8rem] shrink-0" aria-hidden strokeWidth={2} />
                                    </Link>
                                ))}
                            </nav>
                        ) : null}

                        <div
                            key={step}
                            className={cn(
                                'flex min-h-0 w-full flex-1 flex-col',
                                direction === 'fwd'
                                    ? 'motion-safe:animate-[step-in-fwd_380ms_var(--ease-out)_both]'
                                    : 'motion-safe:animate-[step-in-back_380ms_var(--ease-out)_both]',
                            )}
                        >
                            {step === 'coverage' ? <CoverageStep insurance={my_health_insurance} onPick={(coverage) => go({ coverage })} /> : null}
                            {step === 'specialty' ? (
                                <SpecialtyStep specialties={specialties} onPick={(id) => go({ ...coverageQuery, specialty_id: id })} />
                            ) : null}
                            {step === 'professional' ? (
                                <ProfessionalStep
                                    professionals={professionals}
                                    nearestId={nearest_professional_id}
                                    onPick={(id) => go({ ...specialtyQuery, professional_id: id })}
                                />
                            ) : null}
                            {step === 'horario' && professional ? (
                                <HorarioStep
                                    slots={slots}
                                    summary={[
                                        ['Cobertura', coverageName],
                                        ['Especialidad', specialty?.name ?? ''],
                                        ['Profesional', professional.display_name],
                                    ]}
                                    onContinue={(slot) => go({ ...professionalQuery, starts_at: slot.starts_at })}
                                />
                            ) : null}
                            {step === 'confirm' && professional && confirm && filters.specialty_id ? (
                                <ConfirmStep
                                    slot={confirm}
                                    professional={professional}
                                    specialtyId={filters.specialty_id}
                                    specialtyName={specialty?.name ?? ''}
                                    coverage={filters.coverage ?? 'particular'}
                                    coverageName={coverageName}
                                    hrefs={hrefs}
                                />
                            ) : null}
                        </div>
                    </Results>
                </StageCard>
            </PageScreen>
        </>
    );
}

function StepTitle({ children, center = false }: { children: string; center?: boolean }) {
    return (
        <h2
            className={cn(
                'font-display text-ink m-0 mb-[var(--space-md)] shrink-0 text-[length:var(--text-lg)] leading-[1.3] font-semibold tracking-[-0.02em] max-md:mb-[var(--space-sm)]',
                center && 'text-center',
            )}
        >
            {children}
        </h2>
    );
}

/** Cobertura (d40, d77): two buttons, Particular and the patient's own obra social (name only). */
function CoverageStep({ insurance, onPick }: { insurance: { id: number; name: string } | null; onPick: (coverage: Coverage) => void }) {
    return (
        <div className="flex flex-1 flex-col items-center justify-center pb-[var(--space-xl)] max-md:justify-start max-md:pb-0">
            <StepTitle center>Elegí tu cobertura</StepTitle>
            <div className={cn('grid w-full gap-[var(--space-sm)]', insurance ? 'max-w-[34rem] md:grid-cols-2' : 'max-w-[17rem]')}>
                <CoverageButton icon={UserRound} label="Particular" onClick={() => onPick('particular')} />
                {insurance ? <CoverageButton icon={ShieldCheck} label={insurance.name} onClick={() => onPick('health_insurance')} delay /> : null}
            </div>
        </div>
    );
}

function CoverageButton({ icon: Icon, label, onClick, delay = false }: { icon: LucideIcon; label: string; onClick: () => void; delay?: boolean }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                choiceTileClass,
                'gap-[0.75rem] px-[var(--space-sm)] py-[0.7rem] text-center md:min-h-[9.5rem] md:flex-col',
                'max-md:min-h-[4.5rem] max-md:justify-start max-md:text-left',
                'motion-safe:animate-[rise-in_340ms_var(--ease-out)_both]',
                delay && 'motion-safe:[animation-delay:60ms]',
            )}
        >
            <Icon className="size-[1.75rem] shrink-0 max-md:size-[1.5rem]" aria-hidden strokeWidth={1.75} />
            <strong className="font-display min-w-0 truncate text-[length:var(--text-lg)] font-semibold">{label}</strong>
        </button>
    );
}

/** Especialidad (d77): one selector; it opens with the search on top and only lists specialties with professionals for this coverage. */
function SpecialtyStep({ specialties, onPick }: { specialties: Specialty[]; onPick: (id: number) => void }) {
    if (specialties.length === 0) {
        return <Empty>No hay especialidades con profesionales para esta cobertura.</Empty>;
    }

    return (
        <div className="flex flex-1 flex-col items-center pt-[var(--space-xl)] max-md:pt-0">
            <StepTitle center>Elegí la especialidad</StepTitle>
            <div className="w-full max-w-[30rem]">
                <Combobox
                    id="booking-specialty"
                    aria-label="Especialidad"
                    searchable
                    searchLabel="Buscar especialidad"
                    placeholder="Elegí una especialidad"
                    emptyFiltered="Ninguna especialidad coincide."
                    value=""
                    onChange={(value) => {
                        if (value) {
                            onPick(Number(value));
                        }
                    }}
                    options={specialties.map((specialty) => ({ value: String(specialty.id), label: specialty.name }))}
                />
            </div>
        </div>
    );
}

function ProfessionalStep({
    professionals,
    nearestId,
    onPick,
}: {
    professionals: WizardProfessional[];
    nearestId: number | null;
    onPick: (id: number) => void;
}) {
    const [query, setQuery] = useState('');

    if (professionals.length === 0) {
        return <Empty>No hay profesionales con turnos disponibles.</Empty>;
    }

    const shown = professionals.filter((item) => matchesQuery(`${item.display_name} ${specialtyNames(item.specialties)}`, query));

    return (
        <div className="mx-auto flex min-h-0 w-full max-w-[45rem] flex-1 flex-col">
            <StepTitle>Elegí el profesional</StepTitle>
            <SearchInput
                id="professional-search"
                live
                label="Buscar"
                value={query}
                placeholder="Buscar por nombre"
                wrapperClassName="mb-3 flex-none shrink-0"
                onChange={(event) => setQuery(event.target.value)}
            />
            {shown.length === 0 ? (
                <Empty>Ningún profesional coincide.</Empty>
            ) : (
                <ResultList>
                    {shown.map((item, position) => {
                        const nearest = item.id === nearestId;
                        const chip = specialtyChip(item.specialties);

                        return (
                            <CatalogCard
                                key={item.id}
                                className={cn(
                                    'gap-[0.4rem] motion-safe:animate-[rise-in_320ms_var(--ease-out)_both]',
                                    nearest && 'border-accent bg-accent/[0.06]',
                                )}
                                style={{ animationDelay: `${Math.min(position, 6) * 45}ms` }}
                                onClick={() => onPick(item.id)}
                            >
                                <span className="flex min-w-0 items-start justify-between gap-[0.5rem]">
                                    <strong className="min-w-0 truncate">{item.display_name}</strong>
                                    <span className="inline-flex shrink-0 items-center gap-[0.35rem]">
                                        {nearest ? <Chip label="Más cercano" className="bg-accent text-accent-ink" /> : null}
                                        {chip ? <Chip {...chip} /> : null}
                                    </span>
                                </span>
                                {item.next_starts_at ? (
                                    <span>
                                        Próximo turno:{' '}
                                        <span className="!text-ink !font-medium first-letter:uppercase">
                                            {shortDateLabel(item.next_starts_at)} · {wallTime(item.next_starts_at)}
                                        </span>
                                    </span>
                                ) : null}
                            </CatalogCard>
                        );
                    })}
                </ResultList>
            )}
        </div>
    );
}

/**
 * Horario (d77, d91): the earliest offered slots of each day (the professional decides how many), grouped by day;
 * the summary on the side carries «Continuar».
 */
function HorarioStep({ slots, summary, onContinue }: { slots: Slot[]; summary: [string, string][]; onContinue: (slot: Slot) => void }) {
    const [picked, setPicked] = useState<Slot | null>(null);
    const days = useMemo(() => {
        const byDay = new Map<string, Slot[]>();
        slots.forEach((slot) => {
            const date = slot.starts_at.slice(0, 10);
            byDay.set(date, [...(byDay.get(date) ?? []), slot]);
        });

        return [...byDay.entries()];
    }, [slots]);

    if (slots.length === 0) {
        return <Empty>No hay horarios para mostrar.</Empty>;
    }

    return (
        <div className="flex min-h-0 flex-1 flex-wrap content-start gap-[var(--space-md)] max-md:gap-[var(--space-sm)]">
            <div className="flex min-w-0 flex-[999_1_26rem] flex-col">
                <StepTitle>Elegí día y horario</StepTitle>
                <div role="radiogroup" aria-label="Turnos disponibles" className="flex flex-col gap-[var(--space-sm)]">
                    {days.map(([date, daySlots], dayPosition) => (
                        <div
                            key={date}
                            className="flex flex-col gap-[0.35rem] motion-safe:animate-[rise-in_300ms_var(--ease-out)_both]"
                            style={{ animationDelay: `${Math.min(dayPosition, 12) * 25}ms` }}
                        >
                            <h4 className="text-ink-2 m-0 text-sm font-medium first-letter:uppercase">{formatDateLabel(date)}</h4>
                            <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-[0.5rem] max-md:grid-cols-3">
                                {daySlots.map((slot) => {
                                    const on = picked?.starts_at === slot.starts_at;

                                    return (
                                        <button
                                            key={slot.starts_at}
                                            type="button"
                                            role="radio"
                                            aria-checked={on}
                                            aria-label={`${formatDateLabel(date)}, ${wallTime(slot.starts_at)}`}
                                            onClick={() => setPicked(slot)}
                                            className={cn(
                                                'border-rule bg-paper text-ink duration-short hover:border-accent flex min-h-[var(--control-h)] cursor-pointer items-center justify-center rounded-lg border px-[0.35rem] py-[0.45rem] font-mono text-[length:var(--text-md)] font-semibold tabular-nums transition-[border-color,background-color,color] ease-out',
                                                on && 'border-accent bg-accent text-accent-ink hover:border-accent',
                                                focusVisibleClass,
                                            )}
                                        >
                                            {wallTime(slot.starts_at)}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
            <aside className="border-rule bg-paper-2 flex min-w-0 flex-[1_1_16rem] flex-col gap-[0.5rem] self-start rounded-lg border p-[var(--space-sm)] max-md:w-full">
                <h3 className="font-display m-0 text-[length:var(--text-md)] font-semibold">Resumen</h3>
                <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-[var(--space-sm)] gap-y-[0.35rem] text-sm">
                    {[...summary, ['Día y hora', picked ? `${shortDateLabel(picked.starts_at)} · ${wallTime(picked.starts_at)}` : 'Elegí uno']].map(
                        ([term, value]) => (
                            <div key={term} className="contents">
                                <dt className="text-ink-2">{term}</dt>
                                <dd className="text-ink m-0 min-w-0 text-right font-medium first-letter:uppercase">{value}</dd>
                            </div>
                        ),
                    )}
                </dl>
                <Btn type="button" block className="mt-[0.35rem]" disabled={!picked} onClick={() => picked && onContinue(picked)}>
                    Continuar
                    <ArrowRight className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                </Btn>
            </aside>
        </div>
    );
}

/** Confirmar (d45, d77): the review page replaces the patient's confirm dialog; each row links back to its step. */
function ConfirmStep({
    slot,
    professional,
    specialtyId,
    specialtyName,
    coverage,
    coverageName,
    hrefs,
}: {
    slot: Slot;
    professional: ProfessionalRecord;
    specialtyId: number;
    specialtyName: string;
    coverage: Coverage;
    coverageName: string;
    hrefs: Record<Step, string>;
}) {
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const submit = () => {
        router.post(
            '/appointments',
            { professional_id: professional.id, starts_at: slot.starts_at, specialty_id: specialtyId, coverage },
            {
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onError: (errors) => setError(Object.values(errors)[0] ?? 'No se pudo reservar el turno.'),
            },
        );
    };

    const rows: [string, ReactNode, Step][] = [
        [
            'Día',
            <span key="day" className="inline-block first-letter:uppercase">
                {formatDateLabel(slot.starts_at.slice(0, 10))}
            </span>,
            'horario',
        ],
        ['Horario', `${wallTime(slot.starts_at)} a ${wallTime(slot.ends_at)} hs`, 'horario'],
        ['Profesional', professional.display_name, 'professional'],
        ['Especialidad', specialtyName, 'specialty'],
        ['Cobertura', coverageName, 'coverage'],
    ];

    return (
        <div className="mx-auto flex w-full max-w-[38rem] flex-col gap-[var(--space-md)] max-md:gap-[var(--space-sm)]">
            <StepTitle>Revisá y confirmá</StepTitle>
            <div aria-live="assertive">
                {error ? (
                    <div
                        role="alert"
                        className="border-danger/40 bg-danger-soft flex flex-col items-start gap-[0.5rem] rounded-lg border p-[var(--space-sm)]"
                    >
                        <FieldError className="m-0">{error}</FieldError>
                        <Btn variant="outline" size="sm" asChild>
                            <Link href={hrefs.horario}>
                                <CalendarClock className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                Elegir otro horario
                            </Link>
                        </Btn>
                    </div>
                ) : null}
            </div>
            <dl className="border-rule m-0 overflow-hidden rounded-lg border">
                {rows.map(([term, value, target], position) => (
                    <div
                        key={term}
                        style={{ animationDelay: `${position * 40}ms` }}
                        className="border-paper-3 flex items-center gap-[var(--space-sm)] border-b px-[var(--space-sm)] py-[0.75rem] last:border-b-0 motion-safe:animate-[rise-in_300ms_var(--ease-out)_both] max-md:flex-wrap max-md:gap-y-0"
                    >
                        <dt className="text-ink-2 w-[7.5rem] shrink-0 text-sm max-md:w-full">{term}</dt>
                        <dd className="text-ink m-0 min-w-0 flex-1 font-semibold">{value}</dd>
                        <Link
                            href={hrefs[target]}
                            preserveState
                            className={cn(
                                'text-accent shrink-0 text-sm font-medium max-md:min-h-[var(--control-h-sm)] max-md:content-center',
                                focusVisibleClass,
                            )}
                        >
                            Cambiar<span className="sr-only"> {term.toLowerCase()}</span>
                        </Link>
                    </div>
                ))}
            </dl>
            <p className="bg-paper-2 text-ink m-0 flex gap-[0.6rem] rounded-lg px-[var(--space-sm)] py-[0.75rem] text-sm">
                <Info className="text-accent mt-[0.1rem] size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                {coverage === 'health_insurance'
                    ? `Llegá 15 minutos antes con tu DNI y la credencial de ${coverageName}.`
                    : 'Llegá 15 minutos antes con tu DNI.'}
            </p>
            <div className="flex justify-end gap-[var(--space-xs)] max-md:flex-col-reverse">
                <Btn variant="outline" asChild>
                    <Link href={hrefs.horario}>Atrás</Link>
                </Btn>
                <Btn type="button" className="min-w-[12rem]" disabled={processing} aria-busy={processing} onClick={submit}>
                    <NotebookPen className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                    {processing ? 'Reservando…' : 'Reservar turno'}
                </Btn>
            </div>
        </div>
    );
}

function matchesQuery(value: string, query: string): boolean {
    const normalize = (text: string) =>
        text
            .normalize('NFD')
            .replace(/\p{Diacritic}/gu, '')
            .toLocaleLowerCase('es');

    return normalize(value).includes(normalize(query.trim()));
}
