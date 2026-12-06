import Agenda from '@/Components/Agenda/Agenda';
import WeekAgenda, { type WeekBlock } from '@/Components/Agenda/WeekAgenda';
import AppointmentDetailDialog from '@/Components/Appointments/AppointmentDetailDialog';
import DayTimeline from '@/Components/Calendar/DayTimeline';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import { Btn } from '@/Components/Form/Btn';
import SurgeryDetailDialog from '@/Components/Surgeries/SurgeryDetailDialog';
import { addDays, formatDateLabel, wallDate } from '@/lib/datetime';
import type { AppointmentRecord, SurgeryRecord } from '@/types';
import { Head, Link } from '@inertiajs/react';
import { NotebookPen } from 'lucide-react';
import { useState } from 'react';

type Props = {
    appointments: AppointmentRecord[];
    /** d85: their scheduled surgeries from today on, shown in the same agenda with the surgery tone. */
    surgeries: SurgeryRecord[];
    today: string;
    now: string;
};

/**
 * «Mis turnos» (d65): the shared `Agenda` — « [fecha ▾] », the 7-day strip (dot = day with a turno) and the day —
 * from today on, with today selected on arrival; the week when it has room (d68). Past turnos live in the
 * sidebar Buscador › Mis turnos (d83). Their scheduled cirugías share the agenda in the violet surgery tone and
 * open a read-only detail (d85).
 */

const SURGERY_KEY = 'surgery-';

/** The patient only reads their cirugías: no workflow actions. */
const READ_ONLY = { canMarkRequested: false, canApprove: false, canSchedule: false };
export default function MyAppointments({ appointments, surgeries, today, now }: Props) {
    const scheduled = surgeries.filter(
        (surgery): surgery is SurgeryRecord & { starts_at: string; ends_at: string } => surgery.starts_at !== null && surgery.ends_at !== null,
    );
    const days = [...appointments, ...scheduled].map((item) => wallDate(item.starts_at));
    const tones = Object.fromEntries(days.map((day) => [day, 'has' as const]));
    const [selected, setSelected] = useState(today);
    const [month, setMonth] = useState(`${today.slice(0, 7)}-01`);
    const [weekStart, setWeekStart] = useState(today);
    const [openKey, setOpenKey] = useState<string | number | null>(null);
    const open = appointments.find((appointment) => appointment.id === openKey) ?? null;
    const openSurgery = scheduled.find((surgery) => `${SURGERY_KEY}${surgery.id}` === openKey) ?? null;
    const blocks: WeekBlock[] = [
        ...appointments.map((appointment) => ({
            key: appointment.id,
            starts_at: appointment.starts_at,
            ends_at: appointment.ends_at,
            title: appointment.professional?.display_name ?? '',
            subtitle: appointment.specialty?.name,
        })),
        ...scheduled.map((surgery) => ({
            key: `${SURGERY_KEY}${surgery.id}`,
            starts_at: surgery.starts_at,
            ends_at: surgery.ends_at,
            title: 'Cirugía',
            subtitle: surgery.professional?.display_name,
            tone: 'surgery' as const,
        })),
    ];
    const select = (key: string | number) => setOpenKey(typeof key === 'string' && key.startsWith(SURGERY_KEY) ? key : Number(key));
    const dayBlocks = blocks.filter((block) => wallDate(block.starts_at) === selected);
    const weekEnd = addDays(weekStart, 6);
    const weekBlocks = blocks.filter((block) => wallDate(block.starts_at) >= weekStart && wallDate(block.starts_at) <= weekEnd);
    const legend = [
        { tone: 'empty' as const, label: scheduled.length ? 'Sin turnos ni cirugías' : 'Sin turnos' },
        { tone: 'has' as const, label: scheduled.length ? 'Con turnos o cirugías' : 'Con turnos' },
    ];
    /* Week and day share the selected date: moving one moves the other. */
    const pick = (date: string) => {
        setSelected(date);
        setWeekStart(date);
        setMonth(`${date.slice(0, 7)}-01`);
    };

    return (
        <>
            <Head title="Mis turnos" />
            <PageScreen
                layout="split"
                header={
                    <PageHeader
                        title="Mis turnos"
                        actions={
                            <>
                                <Btn asChild>
                                    <Link href="/paciente/reserva">
                                        <NotebookPen className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                        Reservar turno
                                    </Link>
                                </Btn>
                            </>
                        }
                    />
                }
            >
                <div id="my-body" className="flex min-h-0 w-full flex-1 flex-col">
                    <Agenda
                        month={month}
                        selected={selected}
                        tones={tones}
                        today={today}
                        minDate={today}
                        onSelect={(date, stripStart) => {
                            setSelected(date);
                            setWeekStart(stripStart);
                            setMonth(`${date.slice(0, 7)}-01`);
                        }}
                        weekStart={weekStart}
                        onMonthChange={setMonth}
                        legend={legend}
                        dayClassName="mx-auto max-w-[48rem]"
                        week={
                            <WeekAgenda
                                start={weekStart}
                                days={7}
                                now={now}
                                stepMinutes={30}
                                bands={[]}
                                blocks={weekBlocks}
                                freeSlots={[]}
                                onBlockSelect={(block) => select(block.key)}
                                onStartChange={pick}
                                month={month}
                                tones={tones}
                                legend={legend}
                                onMonthChange={setMonth}
                                minDate={today}
                            />
                        }
                    >
                        <DayTimeline
                            className="min-h-[12rem] flex-1"
                            date={selected}
                            now={now}
                            bands={[]}
                            blocks={dayBlocks}
                            label={`${scheduled.length ? 'Agenda' : 'Turnos'} del ${formatDateLabel(selected)}`}
                            onBlockSelect={select}
                        />
                    </Agenda>
                </div>
            </PageScreen>
            {open ? <AppointmentDetailDialog appointment={open} onDismiss={() => setOpenKey(null)} /> : null}
            {openSurgery ? <SurgeryDetailDialog surgery={openSurgery} section="search" onDismiss={() => setOpenKey(null)} {...READ_ONLY} /> : null}
        </>
    );
}
