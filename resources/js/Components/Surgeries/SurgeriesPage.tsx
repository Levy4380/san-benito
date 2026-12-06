import PageHeader, { ActionLabel } from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import { useConfirm } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import SearchInput from '@/Components/Form/SearchInput';
import type { SearchCriterion } from '@/Components/Search/SearchCriteria';
import SurgerySearchPanel from '@/Components/Search/SurgerySearchPanel';
import Empty from '@/Components/Surfaces/Empty';
import Filters, { filterChips, type FilterValues } from '@/Components/Surfaces/Filters';
import Pagination, { ListSummary } from '@/Components/Surfaces/Pagination';
import Results from '@/Components/Surfaces/Results';
import RequestSurgeryModal from '@/Components/Surgeries/RequestSurgeryModal';
import SurgeryDetailDialog from '@/Components/Surgeries/SurgeryDetailDialog';
import SurgeryTable from '@/Components/Surgeries/SurgeryTable';
import { hasPermission, Permission } from '@/lib/permissions';
import type { HealthInsurance, Paginated, ProfessionalRecord, SharedData, Specialty, SurgeryRecord, SurgerySection } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { Calendar, Plus } from 'lucide-react';
import { useState } from 'react';

type Paginator = Paginated<SurgeryRecord>;

type FiltersState = {
    q: string;
    specialty_id: number | null;
    professional_id: number | null;
    health_insurance_id: number | string | null;
    status: string | null;
    date: string | null;
};

export type SurgeriesPageProps = {
    section: SurgerySection;
    surgeries: Paginator;
    filters: FiltersState;
    by: SearchCriterion | null;
    openSurgery: SurgeryRecord | null;
    /** Staff only (`scope = staff`). */
    professionals?: ProfessionalRecord[];
    specialties: Specialty[];
    healthInsurances: HealthInsurance[];
};

const SECTIONS: Record<SurgerySection, string> = {
    pending: 'Pendientes',
    requested: 'Solicitadas',
    approved: 'Aprobadas',
    search: 'Buscar cirugías',
};

const SCOPES = {
    staff: { base: '/admin/cirugias', search: '/admin/buscar/cirugias', group: 'Cirugías' },
    own: { base: '/profesional/cirugias', search: '/profesional/buscar/mis-cirugias', group: 'Mis cirugías' },
} as const;

/**
 * Cirugías sections + buscador for staff and professionals (one page, d52): `scope` picks the URLs and
 * capabilities; staff also filter by professional and approve, professionals only see their own.
 */
export default function SurgeriesPage({
    scope,
    section,
    surgeries,
    filters,
    by,
    openSurgery,
    professionals,
    specialties,
    healthInsurances,
}: SurgeriesPageProps & { scope: keyof typeof SCOPES }) {
    const paths = SCOPES[scope];
    const staff = scope === 'staff';
    const permissions = usePage<SharedData>().props.auth.user?.permissions;
    const title = section === 'search' ? paths.group : SECTIONS[section];
    const crumbs = section === 'search' ? [{ label: 'Buscador' }] : [{ label: paths.group, href: `${paths.base}/calendario` }];
    const { ask, dialog } = useConfirm();
    const [openId, setOpenId] = useState<number | null>(openSurgery?.id ?? null);
    const [requesting, setRequesting] = useState(false);
    const listed = surgeries.data.find((surgery) => surgery.id === openId) ?? null;
    const openRecord = listed ?? (openSurgery?.id === openId ? openSurgery : null);
    const canCreate = hasPermission(permissions, staff ? Permission.SurgeriesCreate : Permission.OwnSurgeriesCreate);
    const canSchedule = hasPermission(permissions, Permission.OwnSurgeriesSchedule);
    const hasFilters =
        filters.q.trim() !== '' ||
        filters.specialty_id != null ||
        filters.professional_id != null ||
        (filters.health_insurance_id != null && filters.health_insurance_id !== '') ||
        (section === 'approved' && filters.status != null && filters.status !== '');

    const listPath = section === 'search' ? paths.search : paths.base;
    const apply = (data: FilterValues) => {
        router.get(listPath, section === 'search' ? data : { section, ...data }, { preserveState: true });
    };

    const approve = async (surgery: SurgeryRecord) => {
        setOpenId(null);
        const ok = await ask({
            title: 'Aprobar cirugía',
            message: 'Pasa a «A programar» y sigue sin horario.',
            confirmLabel: 'Aprobar',
        });

        if (ok) {
            router.post(`${paths.base}/${surgery.id}/aprobar`, {}, { preserveState: false });
        } else {
            setOpenId(surgery.id);
        }
    };

    /* Same capabilities as the detail dialog below (d71): staff by permissions, the professional's own.*. */
    const rowActions = staff ? { onApprove: approve } : { canMarkRequested: false, canApprove: false, canSchedule };

    const applied: FilterValues = {
        specialty_id: filters.specialty_id != null ? String(filters.specialty_id) : '',
        ...(staff ? { professional_id: filters.professional_id != null ? String(filters.professional_id) : '' } : {}),
        health_insurance_id: filters.health_insurance_id != null ? String(filters.health_insurance_id) : '',
    };

    if (section === 'approved') {
        applied.status = filters.status ?? '';
    }

    const chips = filterChips(applied, [
        {
            name: 'status',
            label: 'Estado',
            options: [
                { value: 'to_schedule', label: 'A programar' },
                { value: 'scheduled', label: 'Programada' },
            ],
        },
        { name: 'specialty_id', label: 'Especialidad', options: specialties.map((item) => ({ value: String(item.id), label: item.name })) },
        {
            name: 'professional_id',
            label: 'Profesional',
            options: (professionals ?? []).map((item) => ({ value: String(item.id), label: item.display_name })),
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

    return (
        <>
            <Head title={SECTIONS[section]} />
            <PageScreen
                header={
                    <PageHeader
                        title={title}
                        crumbs={crumbs}
                        actions={
                            <>
                                <Btn asChild variant="outline">
                                    <Link href={`${paths.base}/calendario?from=${section}`}>
                                        <Calendar className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                        <span className="max-sm:sr-only">Calendario</span>
                                    </Link>
                                </Btn>
                                {canCreate ? (
                                    <Btn type="button" onClick={() => setRequesting(true)}>
                                        <Plus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                        <ActionLabel full="Solicitar cirugía" short="Solicitar" />
                                    </Btn>
                                ) : null}
                            </>
                        }
                    />
                }
            >
                <StageCard>
                    {section === 'search' ? (
                        <SurgerySearchPanel
                            path={paths.search}
                            includeProfessional={staff}
                            surgeries={surgeries}
                            filters={{ ...filters, date: filters.date ?? null }}
                            by={by}
                            professionals={professionals ?? []}
                            specialties={specialties}
                            healthInsurances={healthInsurances}
                            onOpen={setOpenId}
                            basePath={paths.base}
                            rowActions={rowActions}
                        />
                    ) : (
                        <Results>
                            <Filters
                                applied={applied}
                                chips={chips}
                                onApply={apply}
                                primary={
                                    <SearchInput
                                        id="surgery-q"
                                        name="q"
                                        label="Buscar paciente"
                                        placeholder="Paciente: nombre o DNI"
                                        defaultValue={filters.q}
                                    />
                                }
                                advanced={
                                    <>
                                        {section === 'approved' ? (
                                            <Field label="Estado" htmlFor="surgery-status" flush className="min-w-0">
                                                <Combobox
                                                    id="surgery-status"
                                                    name="status"
                                                    defaultValue={filters.status ?? ''}
                                                    options={[
                                                        { value: '', label: 'Todos' },
                                                        { value: 'to_schedule', label: 'A programar' },
                                                        { value: 'scheduled', label: 'Programada' },
                                                    ]}
                                                />
                                            </Field>
                                        ) : null}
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
                                        {staff && professionals ? (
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
                                    </>
                                }
                            >
                                <ListSummary page={surgeries} label="cirugías" />
                                {surgeries.data.length === 0 ? (
                                    <Empty>{hasFilters ? 'No hay cirugías con esos filtros.' : 'No hay cirugías en esta sección.'}</Empty>
                                ) : (
                                    <SurgeryTable
                                        surgeries={surgeries.data}
                                        section={section}
                                        basePath={paths.base}
                                        grouped={section === 'approved'}
                                        onOpen={setOpenId}
                                        {...rowActions}
                                    />
                                )}
                                <Pagination page={surgeries} label="cirugías" />
                            </Filters>
                        </Results>
                    )}
                </StageCard>
            </PageScreen>
            {openRecord ? (
                staff ? (
                    <SurgeryDetailDialog surgery={openRecord} section={section} onDismiss={() => setOpenId(null)} onApprove={approve} />
                ) : (
                    <SurgeryDetailDialog
                        surgery={openRecord}
                        section={section}
                        onDismiss={() => setOpenId(null)}
                        basePath={paths.base}
                        canMarkRequested={false}
                        canApprove={false}
                        canSchedule={canSchedule}
                    />
                )
            ) : null}
            {requesting ? <RequestSurgeryModal onDismiss={() => setRequesting(false)} basePath={paths.base} hideProfessional={!staff} /> : null}
            {dialog}
        </>
    );
}
