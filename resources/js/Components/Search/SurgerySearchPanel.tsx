import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import SearchInput, { LockedSearchInput } from '@/Components/Form/SearchInput';
import TextInput from '@/Components/Form/TextInput';
import {
    CriterionSwitch,
    DateCriterionField,
    patientOwnCriteria,
    SearchStart,
    surgeryCriteria,
    type SearchCriterion,
    type SearchStartOption,
} from '@/Components/Search/SearchCriteria';
import Empty from '@/Components/Surfaces/Empty';
import Filters, { filterChips, type FilterValues } from '@/Components/Surfaces/Filters';
import Pagination, { ListSummary } from '@/Components/Surfaces/Pagination';
import Results from '@/Components/Surfaces/Results';
import type { SurgeryActionOverrides } from '@/Components/Surgeries/SurgeryDetailDialog';
import SurgeryTable from '@/Components/Surgeries/SurgeryTable';
import { canAutoFocus } from '@/lib/auto-focus';
import { shortDateLabel } from '@/lib/datetime';
import type { HealthInsurance, Paginated, ProfessionalRecord, Specialty, SurgeryRecord } from '@/types';
import { router, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';

type Paginator = Paginated<SurgeryRecord>;

type FiltersState = {
    q: string;
    specialty_id: number | null;
    professional_id: number | null;
    health_insurance_id: number | string | null;
    status: string | null;
    date: string | null;
};

type Props = {
    path: string;
    includeProfessional: boolean;
    surgeries: Paginator;
    filters: FiltersState;
    by: SearchCriterion | null;
    professionals: ProfessionalRecord[];
    specialties: Specialty[];
    healthInsurances: HealthInsurance[];
    onOpen: (id: number) => void;
    /** Surgeries base path (`/admin/cirugias`, `/profesional/cirugias`) for the row actions. */
    basePath: string;
    /** Row «Acciones» (d71): same capabilities as the page's detail dialog. */
    rowActions: SurgeryActionOverrides & { onApprove?: (surgery: SurgeryRecord) => void };
    /** The patient's own cirugías (d83): Doctor / Fecha / Especialidad, no patient text field. */
    ownPatient?: boolean;
};

function lockedLabel(
    by: SearchCriterion,
    filters: FiltersState,
    professionals: ProfessionalRecord[],
    specialties: Specialty[],
    healthInsurances: HealthInsurance[],
): string {
    if (by === 'upcoming') {
        return 'Próximos';
    }
    if (by === 'date') {
        return filters.date ?? '';
    }
    if (by === 'professional') {
        return professionals.find((item) => item.id === filters.professional_id)?.display_name ?? '';
    }
    if (by === 'patient') {
        return filters.q;
    }
    if (by === 'specialty') {
        return specialties.find((item) => item.id === filters.specialty_id)?.name ?? '';
    }
    if (filters.health_insurance_id === 'particular') {
        return 'Particular';
    }

    return healthInsurances.find((item) => item.id === filters.health_insurance_id)?.name ?? '';
}

export default function SurgerySearchPanel({
    path,
    includeProfessional,
    surgeries,
    filters,
    by: serverBy,
    professionals,
    specialties,
    healthInsurances,
    onOpen,
    basePath,
    rowActions,
    ownPatient = false,
}: Props) {
    const { url } = usePage();
    /* d81: «Paciente» is a text criterion: `?by=patient` without text already shows the results (empty table). */
    const textBy = !ownPatient && new URLSearchParams(url.split('?')[1] ?? '').get('by') === 'patient';
    const by: SearchCriterion | null = serverBy ?? (textBy ? 'patient' : null);
    const waitingForText = by === 'patient' && filters.q.trim() === '';
    const criteria = useMemo(() => (ownPatient ? patientOwnCriteria : surgeryCriteria(includeProfessional)), [ownPatient, includeProfessional]);
    const showProfessional = includeProfessional || ownPatient;
    const [startWith, setStartWith] = useState<SearchCriterion | null>(null);

    const searched = by != null;
    const display = useMemo(
        () => (by ? lockedLabel(by, filters, professionals, specialties, healthInsurances) : ''),
        [by, filters, professionals, specialties, healthInsurances],
    );

    const apply = (data: FilterValues) => {
        router.get(path, data, { preserveState: true });
    };

    /* d79/d81: the X (or another «Buscar por») goes back to that criterion: its own step, or the results for text. */
    const restart = (key: SearchCriterion | null) => {
        if (key === 'patient' || key === 'upcoming') {
            router.get(path, { by: key }, { preserveState: true });

            return;
        }
        setStartWith(key);
        router.get(path, {}, { preserveState: true });
    };

    const PARAM: Record<string, string> = {
        date: 'date',
        professional: 'professional_id',
        patient: 'q',
        specialty: 'specialty_id',
        insurance: 'health_insurance_id',
    };

    const startOptions: SearchStartOption[] = criteria.map((criterion) => ({
        ...criterion,
        field: ({ id, value, onChange }) => {
            if (criterion.key === 'date') {
                return <DateCriterionField id={id} value={value} onChange={onChange} />;
            }
            const items =
                criterion.key === 'professional'
                    ? professionals.map((professional) => ({ value: String(professional.id), label: professional.display_name }))
                    : criterion.key === 'specialty'
                      ? specialties.map((specialty) => ({ value: String(specialty.id), label: specialty.name }))
                      : [
                            ...healthInsurances.map((insurance) => ({ value: String(insurance.id), label: insurance.name })),
                            { value: 'particular', label: 'Particular' },
                        ];
            const pick =
                criterion.key === 'professional'
                    ? 'Elegí un doctor…'
                    : criterion.key === 'specialty'
                      ? 'Elegí una especialidad…'
                      : 'Elegí una obra social…';

            return (
                <Combobox id={id} value={value} onChange={onChange} searchable placeholder={pick} options={[{ value: '', label: pick }, ...items]} />
            );
        },
    }));

    const applied: FilterValues = {};
    if (searched && by) {
        if (by !== 'date' && filters.date) {
            applied.date = filters.date;
        }
        if (showProfessional && by !== 'professional' && filters.professional_id != null) {
            applied.professional_id = String(filters.professional_id);
        }
        if (by !== 'insurance' && filters.health_insurance_id != null && filters.health_insurance_id !== '') {
            applied.health_insurance_id = String(filters.health_insurance_id);
        }
        if (by !== 'specialty' && filters.specialty_id != null) {
            applied.specialty_id = String(filters.specialty_id);
        }
    }

    const chips = filterChips(applied, [
        { name: 'date', label: 'Fecha', format: shortDateLabel },
        { name: 'q', label: 'Paciente' },
        { name: 'specialty_id', label: 'Especialidad', options: specialties.map((item) => ({ value: String(item.id), label: item.name })) },
        {
            name: 'professional_id',
            label: 'Profesional',
            options: professionals.map((item) => ({ value: String(item.id), label: item.display_name })),
        },
        {
            name: 'health_insurance_id',
            label: 'Obra social',
            options: [
                ...healthInsurances.map((item) => ({ value: String(item.id), label: item.name })),
                { value: 'particular', label: 'Particular' },
            ],
        },
    ]);

    const hasFilters =
        filters.q.trim() !== '' ||
        filters.specialty_id != null ||
        filters.professional_id != null ||
        (filters.health_insurance_id != null && filters.health_insurance_id !== '') ||
        filters.date != null;

    return (
        <>
            {!searched ? (
                <SearchStart
                    key={startWith ?? 'none'}
                    title="¿Cómo querés buscar las cirugías?"
                    options={startOptions}
                    initial={startWith}
                    onSearch={(key, value) => router.get(path, { by: key, [PARAM[key]]: value }, { preserveState: true })}
                    onText={(key) => router.get(path, { by: key }, { preserveState: true })}
                />
            ) : null}

            {searched && by ? (
                <Results>
                    <Filters
                        locked={ownPatient}
                        applied={applied}
                        chips={chips}
                        onApply={apply}
                        listExtras={<CriterionSwitch options={criteria} current={by} onSwitch={restart} />}
                        primary={
                            <div className="flex min-w-0 flex-col gap-[var(--space-xs)] min-[1440px]:flex-row min-[1440px]:items-end">
                                <input type="hidden" name="by" value={by} />
                                {by !== 'patient' ? (
                                    <Field
                                        label={criteria.find((item) => item.key === by)?.label ?? ''}
                                        htmlFor="locked-primary"
                                        flush
                                        className={ownPatient ? 'min-w-0' : 'min-w-0 flex-1'}
                                    >
                                        <LockedSearchInput
                                            id="locked-primary"
                                            value={display}
                                            onClear={() => restart(by === 'upcoming' ? null : by)}
                                        />
                                        {by === 'date' ? <input type="hidden" name="date" value={filters.date ?? ''} /> : null}
                                        {by === 'professional' ? (
                                            <input type="hidden" name="professional_id" value={String(filters.professional_id ?? '')} />
                                        ) : null}
                                        {by === 'specialty' ? (
                                            <input type="hidden" name="specialty_id" value={String(filters.specialty_id ?? '')} />
                                        ) : null}
                                        {by === 'insurance' ? (
                                            <input type="hidden" name="health_insurance_id" value={String(filters.health_insurance_id ?? '')} />
                                        ) : null}
                                    </Field>
                                ) : null}
                                {/* d81: the patient's name or DNI is always typed here, to search or to keep refining. */}
                                {ownPatient ? null : (
                                    <Field label="Paciente" htmlFor="surgery-q" flush className="min-w-0 flex-1">
                                        <SearchInput
                                            key={`${by}-${filters.q}`}
                                            id="surgery-q"
                                            name="q"
                                            label="Paciente"
                                            placeholder="Nombre o DNI"
                                            defaultValue={filters.q}
                                            autoFocus={by === 'patient' && canAutoFocus()}
                                        />
                                    </Field>
                                )}
                            </div>
                        }
                        advanced={
                            <>
                                {by !== 'date' ? (
                                    <Field label="Fecha" htmlFor="surgery-date" flush className="min-w-0">
                                        <TextInput id="surgery-date" name="date" type="date" defaultValue={filters.date ?? ''} />
                                    </Field>
                                ) : null}
                                {by !== 'specialty' ? (
                                    <Field label="Especialidad" htmlFor="surgery-specialty" flush className="min-w-0">
                                        <Combobox
                                            id="surgery-specialty"
                                            name="specialty_id"
                                            defaultValue={filters.specialty_id != null ? String(filters.specialty_id) : ''}
                                            options={[
                                                { value: '', label: 'Todas' },
                                                ...specialties.map((specialty) => ({
                                                    value: String(specialty.id),
                                                    label: specialty.name,
                                                })),
                                            ]}
                                        />
                                    </Field>
                                ) : null}
                                {showProfessional && by !== 'professional' ? (
                                    <Field label="Profesional" htmlFor="surgery-professional" flush className="min-w-0">
                                        <Combobox
                                            id="surgery-professional"
                                            name="professional_id"
                                            defaultValue={filters.professional_id != null ? String(filters.professional_id) : ''}
                                            options={[
                                                { value: '', label: 'Todos' },
                                                ...professionals.map((professional) => ({
                                                    value: String(professional.id),
                                                    label: professional.display_name,
                                                })),
                                            ]}
                                        />
                                    </Field>
                                ) : null}
                                {by !== 'insurance' ? (
                                    <Field label="Obra social" htmlFor="surgery-insurance" flush className="min-w-0">
                                        <Combobox
                                            id="surgery-insurance"
                                            name="health_insurance_id"
                                            defaultValue={filters.health_insurance_id != null ? String(filters.health_insurance_id) : ''}
                                            options={[
                                                { value: '', label: 'Todas' },
                                                ...healthInsurances.map((insurance) => ({
                                                    value: String(insurance.id),
                                                    label: insurance.name,
                                                })),
                                                { value: 'particular', label: 'Particular' },
                                            ]}
                                        />
                                    </Field>
                                ) : null}
                            </>
                        }
                    >
                        <ListSummary page={surgeries} label="cirugías" />
                        {waitingForText ? (
                            <Empty>Escribí un nombre o DNI para buscar.</Empty>
                        ) : surgeries.data.length === 0 ? (
                            <Empty>
                                {by === 'upcoming'
                                    ? 'No tenés cirugías futuras con esos filtros.'
                                    : hasFilters
                                      ? 'No hay cirugías con esos filtros.'
                                      : 'No hay cirugías en esta sección.'}
                            </Empty>
                        ) : (
                            <SurgeryTable surgeries={surgeries.data} section="search" basePath={basePath} onOpen={onOpen} {...rowActions} />
                        )}
                        {waitingForText ? null : <Pagination page={surgeries} label="cirugías" />}
                    </Filters>
                </Results>
            ) : null}
        </>
    );
}
