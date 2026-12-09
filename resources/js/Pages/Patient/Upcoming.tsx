import AppointmentDetailDialog from '@/Components/Appointments/AppointmentDetailDialog';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import { Btn } from '@/Components/Form/Btn';
import Empty from '@/Components/Surfaces/Empty';
import Results, { ResultList } from '@/Components/Surfaces/Results';
import SurgeryDetailDialog from '@/Components/Surgeries/SurgeryDetailDialog';
import { dayHeading, wallTime } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import type { AppointmentRecord, SurgeryRecord } from '@/types';
import { Head } from '@inertiajs/react';
import { Info } from 'lucide-react';
import { useMemo, useState } from 'react';

type Props = {
    appointments: AppointmentRecord[];
    surgeries: SurgeryRecord[];
    /** Staff viewing a patient's list (d106); `null` = the patient's own. */
    patient: { id: number; name: string } | null;
};

type ScheduledSurgery = SurgeryRecord & { starts_at: string; ends_at: string };

type Item = {
    key: string;
    kind: 'appointment' | 'surgery';
    starts_at: string;
    ends_at: string;
    /** Main line (the professional). */
    title: string;
    lines: string[];
    appointment?: AppointmentRecord;
    surgery?: ScheduledSurgery;
};

/** Read-only: this page only looks, it never moves a cirugía through its workflow. */
const READ_ONLY = { canMarkRequested: false, canApprove: false, canSchedule: false };

const toneBand = { appointment: 'bg-accent text-accent-ink', surgery: 'bg-ok text-white' } as const;

/**
 * «Próximos» (d106): turnos (azul) y cirugías (verde) que todavía no pasaron, en una sola lista por fecha, sin filtros.
 * Día y hora arriba, los datos abajo y un botón «Info» que abre el detalle. Del paciente, o de un paciente para el staff.
 */
export default function PatientUpcoming({ appointments, surgeries, patient }: Props) {
    const [openKey, setOpenKey] = useState<string | null>(null);
    const items = useMemo<Item[]>(() => {
        const list: Item[] = [
            ...appointments.map<Item>((appointment) => ({
                key: `appointment-${appointment.id}`,
                kind: 'appointment',
                starts_at: appointment.starts_at,
                ends_at: appointment.ends_at,
                title: appointment.professional?.display_name ?? 'Turno',
                lines: [appointment.specialty?.name, appointment.health_insurance?.name ?? 'Particular'].filter((line): line is string =>
                    Boolean(line),
                ),
                appointment,
            })),
            ...surgeries
                .filter((surgery): surgery is ScheduledSurgery => surgery.starts_at !== null && surgery.ends_at !== null)
                .map<Item>((surgery) => ({
                    key: `surgery-${surgery.id}`,
                    kind: 'surgery',
                    starts_at: surgery.starts_at,
                    ends_at: surgery.ends_at,
                    title: surgery.professional?.display_name ?? 'Cirugía',
                    lines: ['Cirugía', surgery.health_insurance?.name ?? 'Particular'],
                    surgery,
                })),
        ];

        // `starts_at` is wall time, so it sorts as text.
        return list.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    }, [appointments, surgeries]);
    const open = items.find((item) => item.key === openKey) ?? null;
    const crumbs = patient ? [{ label: 'Pacientes', href: '/admin/pacientes' }, { label: patient.name }] : [];

    return (
        <>
            <Head title="Próximos" />
            <PageScreen header={<PageHeader title="Próximos" crumbs={crumbs} />}>
                <StageCard>
                    <Results>
                        <div data-band="" className="flex flex-wrap items-center gap-x-[1rem] gap-y-[0.25rem] text-sm">
                            <Legend tone="appointment" label="Turnos" />
                            <Legend tone="surgery" label="Cirugías" />
                        </div>
                        {items.length === 0 ? (
                            <Empty>{patient ? 'Este paciente no tiene turnos ni cirugías próximos.' : 'No tenés turnos ni cirugías próximos.'}</Empty>
                        ) : (
                            <ResultList role="list" aria-label="Turnos y cirugías próximos" className="auto-rows-max md:grid-cols-2 xl:grid-cols-3">
                                {items.map((item) => (
                                    <div
                                        role="listitem"
                                        key={item.key}
                                        className="border-rule bg-paper-2 min-h-fit rounded-[var(--radius-card)] border"
                                    >
                                        <div
                                            className={cn(
                                                'flex items-baseline justify-between gap-[0.5rem] rounded-t-[calc(var(--radius-card)-1px)] px-[0.75rem] py-[0.6rem] text-[0.95rem] font-semibold tracking-[0.02em] uppercase',
                                                toneBand[item.kind],
                                            )}
                                        >
                                            <span className="min-w-0 truncate">{dayHeading(item.starts_at)}</span>
                                            <span className="shrink-0 font-mono text-[1.15rem] leading-none tabular-nums">
                                                {wallTime(item.starts_at)} — {wallTime(item.ends_at)}
                                            </span>
                                        </div>
                                        <div className="flex items-end justify-between gap-[0.5rem] px-[0.75rem] py-[0.7rem]">
                                            <div className="grid min-w-0 gap-[0.2rem]">
                                                <span className="font-display text-ink truncate text-[length:var(--text-md)] font-semibold">
                                                    {item.title}
                                                </span>
                                                {item.lines.map((line) => (
                                                    <span key={line} className="text-ink-2 truncate text-[0.8125rem]">
                                                        {line}
                                                    </span>
                                                ))}
                                            </div>
                                            <Btn
                                                size="sm"
                                                variant="outline"
                                                onClick={() => setOpenKey(item.key)}
                                                aria-haspopup="dialog"
                                                aria-label={`Info del ${item.kind === 'surgery' ? 'cirugía' : 'turno'} del ${dayHeading(item.starts_at)}`}
                                            >
                                                <Info className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                                Info
                                            </Btn>
                                        </div>
                                    </div>
                                ))}
                            </ResultList>
                        )}
                    </Results>
                </StageCard>
            </PageScreen>
            {open?.appointment ? <AppointmentDetailDialog appointment={open.appointment} onDismiss={() => setOpenKey(null)} /> : null}
            {open?.surgery ? <SurgeryDetailDialog surgery={open.surgery} section="search" onDismiss={() => setOpenKey(null)} {...READ_ONLY} /> : null}
        </>
    );
}

function Legend({ tone, label }: { tone: Item['kind']; label: string }) {
    return (
        <span className="text-ink-2 inline-flex items-center gap-[0.4rem]">
            <span aria-hidden className={cn('size-[0.7rem] rounded-full', tone === 'surgery' ? 'bg-ok' : 'bg-accent')} />
            {label}
        </span>
    );
}
