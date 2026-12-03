import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import { useConfirm } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import TextInput from '@/Components/Form/TextInput';
import type { SearchCriterion } from '@/Components/Search/SearchCriteria';
import SurgerySearchPanel from '@/Components/Search/SurgerySearchPanel';
import Empty from '@/Components/Surfaces/Empty';
import Filters, { type FilterValues } from '@/Components/Surfaces/Filters';
import Pagination from '@/Components/Surfaces/Pagination';
import Results from '@/Components/Surfaces/Results';
import RequestSurgeryModal from '@/Components/Surgeries/RequestSurgeryModal';
import SurgeryCard from '@/Components/Surgeries/SurgeryCard';
import SurgeryDetailDialog from '@/Components/Surgeries/SurgeryDetailDialog';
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

const SECTIONS: Record<SurgerySection, { title: string; subtitle: string }> = {
    pending: {
        title: 'Pendientes',
        subtitle: 'Cirugías de obra social que todavía no se solicitaron a la obra social.',
    },
    requested: {
        title: 'Solicitadas',
        subtitle: 'Enviadas a la obra social; la respuesta se carga a mano.',
    },
    approved: {
        title: 'Aprobadas',
        subtitle: 'A programar y programadas que todavía no terminaron.',
    },
    search: {
        title: 'Buscar cirugías',
        subtitle: 'Cirugías en cualquier estado, pasadas y futuras.',
    },
};

const SCOPES = {
    staff: { base: '/admin/cirugias', search: '/admin/buscar/cirugias' },
    own: { base: '/profesional/cirugias', search: '/profesional/buscar/mis-cirugias' },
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
    const copy = SECTIONS[section];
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

    const applied: FilterValues = {
        specialty_id: filters.specialty_id != null ? String(filters.specialty_id) : '',
        ...(staff ? { professional_id: filters.professional_id != null ? String(filters.professional_id) : '' } : {}),
        health_insurance_id: filters.health_insurance_id != null ? String(filters.health_insurance_id) : '',
    };

    if (section === 'approved') {
        applied.status = filters.status ?? '';
    }

    return (
        <>
            <Head title={copy.title} />
            <PageScreen
                header={
                    <PageHeader
                        title={copy.title}
                        description={copy.subtitle}
                        actions={
                            <>
                                <Btn asChild variant="outline">
                                    <Link href={`${paths.base}/calendario?from=${section}`}>
                                        <Calendar className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                        Calendario
                                    </Link>
                                </Btn>
                                {canCreate ? (
                                    <Btn type="button" onClick={() => setRequesting(true)}>
                                        <Plus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                        Solicitar cirugía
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
                        />
                    ) : (
                        <Results>
                            <Filters
                                applied={applied}
                                onApply={apply}
                                primary={
                                    <Field label="Paciente" htmlFor="surgery-q" flush className="min-w-0">
                                        <TextInput
                                            id="surgery-q"
                                            name="q"
                                            type="search"
                                            placeholder="Nombre o DNI"
                                            defaultValue={filters.q}
                                            autoComplete="off"
                                        />
                                    </Field>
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
                                {surgeries.data.length === 0 ? (
                                    <Empty>{hasFilters ? 'No hay cirugías con esos filtros.' : 'No hay cirugías en esta sección.'}</Empty>
                                ) : (
                                    <div className="grid gap-[var(--space-sm)]">
                                        {surgeries.data.map((surgery) => (
                                            <div key={surgery.id} className="grid gap-[var(--space-sm)]">
                                                {surgery.opens_scheduled_group ? (
                                                    <div role="separator" className="text-ink pt-[var(--space-xs)] text-sm font-semibold">
                                                        Programadas
                                                    </div>
                                                ) : null}
                                                <SurgeryCard surgery={surgery} onOpen={setOpenId} />
                                            </div>
                                        ))}
                                    </div>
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
