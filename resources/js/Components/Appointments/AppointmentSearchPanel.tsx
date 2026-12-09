import AppointmentDetailDialog from '@/Components/Appointments/AppointmentDetailDialog';
import AppointmentTable from '@/Components/Appointments/AppointmentTable';
import StageCard from '@/Components/Common/StageCard';
import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import { LockedSearchInput } from '@/Components/Form/SearchInput';
import TextInput from '@/Components/Form/TextInput';
import {
    appointmentCriteria,
    CriterionSwitch,
    DateCriterionField,
    patientOwnCriteria,
    SearchStart,
    type SearchCriterion,
    type SearchStartOption,
} from '@/Components/Search/SearchCriteria';
import Empty from '@/Components/Surfaces/Empty';
import Filters, { filterChips, type FilterValues } from '@/Components/Surfaces/Filters';
import Pagination, { ListSummary } from '@/Components/Surfaces/Pagination';
import Results from '@/Components/Surfaces/Results';
import { formatDateLabel, shortDateLabel } from '@/lib/datetime';
import type { AppointmentRecord, Paginated, PatientRecord, ProfessionalRecord, Specialty } from '@/types';
import { router } from '@inertiajs/react';
import { useMemo, useState } from 'react';

export type AppointmentFilters = {
    professional_id: number | null;
    patient_id: number | null;
    specialty_id: number | null;
    date: string | null;
};

export type AppointmentSearchProps = {
    appointments: Paginated<AppointmentRecord>;
    filters: AppointmentFilters;
    by: SearchCriterion | null;
    /** Staff only: adds the «Doctor» criterion and filter. A professional searches their own agenda. */
    professionals?: ProfessionalRecord[];
    /** Staff and professionals: adds the «Paciente» criterion and filter. A patient (d83) searches their own turnos. */
    patients?: PatientRecord[];
    specialties: Specialty[];
};

function fixedKey(by: SearchCriterion): keyof AppointmentFilters | null {
    if (by === 'upcoming') {
        return null;
    }
    if (by === 'professional') {
        return 'professional_id';
    }
    if (by === 'patient') {
        return 'patient_id';
    }
    if (by === 'specialty') {
        return 'specialty_id';
    }

    return 'date';
}

function lockedLabel(
    by: SearchCriterion,
    filters: AppointmentFilters,
    professionals: ProfessionalRecord[] | undefined,
    patients: PatientRecord[] | undefined,
    specialties: Specialty[],
): string {
    if (by === 'upcoming') {
        return 'Próximos';
    }
    if (by === 'date') {
        return filters.date ? formatDateLabel(filters.date).replace(/^./, (letter) => letter.toUpperCase()) : '';
    }
    if (by === 'professional') {
        return professionals?.find((item) => item.id === filters.professional_id)?.display_name ?? '';
    }
    if (by === 'patient') {
        return patients?.find((item) => item.id === filters.patient_id)?.name ?? '';
    }

    return specialties.find((item) => item.id === filters.specialty_id)?.name ?? '';
}

/**
 * Buscador de turnos (d49) for staff, professionals and patients (d83): one component, criteria by role.
 * Start step (d79: tiles, value inline) → results with the criterion locked, «Buscar por» switch, Refinar and pagination.
 */
export default function AppointmentSearchPanel({
    path,
    appointments,
    filters,
    by,
    professionals,
    patients,
    specialties,
}: AppointmentSearchProps & { path: string }) {
    const PATH = path;
    const CRITERIA = useMemo(
        () => (patients === undefined ? patientOwnCriteria : appointmentCriteria(professionals !== undefined)),
        [professionals, patients],
    );
    const [startWith, setStartWith] = useState<SearchCriterion | null>(null);
    const [openId, setOpenId] = useState<number | null>(null);
    const open = appointments.data.find((appointment) => appointment.id === openId) ?? null;

    const searched = by != null;
    const display = useMemo(
        () => (by ? lockedLabel(by, filters, professionals, patients, specialties) : ''),
        [by, filters, professionals, patients, specialties],
    );

    const apply = (data: FilterValues) => {
        const next = { ...data };
        if (next.specialty_id === 'all') {
            delete next.specialty_id;
        }
        router.get(PATH, next, { preserveState: true });
    };

    /* d79: the X (or another «Buscar por») goes back to the start step with that criterion open. */
    const restart = (key: SearchCriterion | null) => {
        if (key === 'upcoming') {
            router.get(PATH, { by: 'upcoming' }, { preserveState: true });

            return;
        }
        setStartWith(key);
        router.get(PATH, {}, { preserveState: true });
    };

    const PARAM: Record<string, string> = { date: 'date', professional: 'professional_id', patient: 'patient_id', specialty: 'specialty_id' };

    const startOptions: SearchStartOption[] = CRITERIA.map((criterion) => ({
        ...criterion,
        field: ({ id, value, onChange }) => {
            if (criterion.key === 'date') {
                return <DateCriterionField id={id} value={value} onChange={onChange} />;
            }

            const items =
                criterion.key === 'professional'
                    ? (professionals ?? []).map((professional) => ({ value: String(professional.id), label: professional.display_name }))
                    : criterion.key === 'patient'
                      ? (patients ?? []).map((patient) => ({ value: String(patient.id), label: patient.name }))
                      : specialties.map((specialty) => ({ value: String(specialty.id), label: specialty.name }));
            const pick =
                criterion.key === 'professional'
                    ? 'Elegí un doctor…'
                    : criterion.key === 'patient'
                      ? 'Elegí un paciente…'
                      : 'Elegí una especialidad…';

            return (
                <Combobox id={id} value={value} onChange={onChange} searchable placeholder={pick} options={[{ value: '', label: pick }, ...items]} />
            );
        },
    }));

    const applied: FilterValues = {};
    if (searched && by) {
        const locked = fixedKey(by);
        if (locked !== 'date' && filters.date) {
            applied.date = filters.date;
        }
        if (locked !== 'professional_id' && filters.professional_id != null) {
            applied.professional_id = String(filters.professional_id);
        }
        if (locked !== 'patient_id' && filters.patient_id != null) {
            applied.patient_id = String(filters.patient_id);
        }
        if (locked !== 'specialty_id') {
            applied.specialty_id = filters.specialty_id != null ? String(filters.specialty_id) : 'all';
        }
    }

    const chips = filterChips(applied, [
        { name: 'date', label: 'Fecha', format: shortDateLabel },
        {
            name: 'professional_id',
            label: 'Profesional',
            options: (professionals ?? []).map((item) => ({ value: String(item.id), label: item.display_name })),
        },
        { name: 'patient_id', label: 'Paciente', options: (patients ?? []).map((item) => ({ value: String(item.id), label: item.name })) },
        {
            name: 'specialty_id',
            label: 'Especialidad',
            clear: 'all',
            options: specialties.map((item) => ({ value: String(item.id), label: item.name })),
        },
    ]);

    return (
        <>
            <StageCard>
                {!searched ? (
                    <SearchStart
                        key={startWith ?? 'none'}
                        title="¿Cómo querés buscar los turnos?"
                        options={startOptions}
                        initial={startWith}
                        onSearch={(key, value) => router.get(PATH, { by: key, [PARAM[key]]: value }, { preserveState: true })}
                        onText={(key) => router.get(PATH, { by: key }, { preserveState: true })}
                    />
                ) : null}

                {searched && by ? (
                    <Results>
                        <Filters
                            locked
                            applied={applied}
                            chips={chips}
                            onApply={apply}
                            listExtras={<CriterionSwitch options={CRITERIA} current={by} onSwitch={restart} />}
                            primary={
                                <Field
                                    label={CRITERIA.find((item) => item.key === by)?.label ?? ''}
                                    htmlFor="locked-primary"
                                    flush
                                    className="min-w-0"
                                >
                                    <LockedSearchInput id="locked-primary" value={display} onClear={() => restart(by === 'upcoming' ? null : by)} />
                                    <input type="hidden" name="by" value={by} />
                                    {by === 'date' ? <input type="hidden" name="date" value={filters.date ?? ''} /> : null}
                                    {by === 'professional' ? (
                                        <input type="hidden" name="professional_id" value={String(filters.professional_id ?? '')} />
                                    ) : null}
                                    {by === 'patient' ? <input type="hidden" name="patient_id" value={String(filters.patient_id ?? '')} /> : null}
                                    {by === 'specialty' ? (
                                        <input type="hidden" name="specialty_id" value={String(filters.specialty_id ?? '')} />
                                    ) : null}
                                </Field>
                            }
                            advanced={
                                <>
                                    {by !== 'date' ? (
                                        <Field label="Fecha" htmlFor="date" flush className="min-w-0">
                                            <TextInput id="date" name="date" type="date" defaultValue={filters.date ?? ''} />
                                        </Field>
                                    ) : null}
                                    {by !== 'professional' && professionals ? (
                                        <Field label="Profesional" htmlFor="professional_id" flush className="min-w-0">
                                            <Combobox
                                                id="professional_id"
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
                                    {by !== 'patient' && patients ? (
                                        <Field label="Paciente" htmlFor="patient_id" flush className="min-w-0">
                                            <Combobox
                                                id="patient_id"
                                                name="patient_id"
                                                defaultValue={filters.patient_id != null ? String(filters.patient_id) : ''}
                                                options={[
                                                    { value: '', label: 'Todos' },
                                                    ...patients.map((patient) => ({ value: String(patient.id), label: patient.name })),
                                                ]}
                                            />
                                        </Field>
                                    ) : null}
                                    {by !== 'specialty' ? (
                                        <Field label="Especialidad" htmlFor="specialty_id" flush className="min-w-0">
                                            <Combobox
                                                id="specialty_id"
                                                name="specialty_id"
                                                defaultValue={filters.specialty_id != null ? String(filters.specialty_id) : 'all'}
                                                options={[
                                                    { value: 'all', label: 'Todas' },
                                                    ...specialties.map((specialty) => ({
                                                        value: String(specialty.id),
                                                        label: specialty.name,
                                                    })),
                                                ]}
                                            />
                                        </Field>
                                    ) : null}
                                </>
                            }
                        >
                            <ListSummary page={appointments} label="turnos" />
                            {appointments.data.length === 0 ? (
                                <Empty>{by === 'upcoming' ? 'No tenés turnos próximos con esos filtros.' : 'No hay turnos con esos filtros.'}</Empty>
                            ) : (
                                <AppointmentTable appointments={appointments.data} onOpen={setOpenId} />
                            )}
                            <Pagination page={appointments} label="turnos" />
                        </Filters>
                    </Results>
                ) : null}
            </StageCard>
            {open ? <AppointmentDetailDialog appointment={open} onDismiss={() => setOpenId(null)} /> : null}
        </>
    );
}
