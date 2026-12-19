import AppointmentDetailDialog from '@/Components/Appointments/AppointmentDetailDialog';
import PageScreen from '@/Components/Common/PageScreen';
import { Btn } from '@/Components/Form/Btn';
import HomeAgenda, { type HomeAgendaItem } from '@/Components/Home/HomeAgenda';
import HomeHero, { HomePanel, HomeQuick } from '@/Components/Home/HomeHero';
import SurgeryDetailDialog from '@/Components/Surgeries/SurgeryDetailDialog';
import { firstName } from '@/lib/datetime';
import type { AppointmentRecord, SharedData, SurgeryRecord } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { CalendarClock, NotebookPen, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

type Props = {
    upcoming: AppointmentRecord[];
    /** d101: sus cirugías programadas que todavía no terminaron. */
    surgeries: SurgeryRecord[];
};

const HOME_LIMIT = 5;
const SURGERY_KEY = 'surgery-';
const READ_ONLY = { canMarkRequested: false, canApprove: false, canSchedule: false };

type ScheduledSurgery = SurgeryRecord & { starts_at: string; ends_at: string };
type HomeItem = { key: string; starts_at: string; appointment?: AppointmentRecord; surgery?: ScheduledSurgery };

export default function PatientHome({ upcoming, surgeries }: Props) {
    const { auth } = usePage<SharedData>().props;
    const [openKey, setOpenKey] = useState<string | null>(null);
    // Turnos y cirugías en una sola lista por fecha (los `starts_at` son hora de pared, ordenables como texto).
    const items = useMemo<HomeItem[]>(() => {
        const list: HomeItem[] = [
            ...upcoming.map((appointment) => ({ key: String(appointment.id), starts_at: appointment.starts_at, appointment })),
            ...surgeries
                .filter((surgery): surgery is ScheduledSurgery => surgery.starts_at !== null && surgery.ends_at !== null)
                .map((surgery) => ({ key: `${SURGERY_KEY}${surgery.id}`, starts_at: surgery.starts_at, surgery })),
        ];
        return list.sort((a, b) => a.starts_at.localeCompare(b.starts_at)).slice(0, HOME_LIMIT);
    }, [upcoming, surgeries]);
    const open = items.find((item) => item.key === openKey) ?? null;
    const agendaItems: HomeAgendaItem[] = items.map((item) =>
        item.surgery
            ? {
                  key: item.key,
                  tone: 'surgery',
                  starts_at: item.starts_at,
                  ends_at: item.surgery.ends_at,
                  title: item.surgery.professional?.display_name ?? 'Cirugía',
                  lines: ['Cirugía', item.surgery.health_insurance?.name ?? 'Particular'],
                  onOpen: () => setOpenKey(item.key),
              }
            : {
                  key: item.key,
                  tone: 'appointment',
                  starts_at: item.starts_at,
                  ends_at: item.appointment?.ends_at ?? item.starts_at,
                  title: item.appointment?.professional?.display_name ?? 'Turno',
                  lines: [item.appointment?.specialty?.name, item.appointment?.health_insurance?.name ?? 'Particular'].filter(
                      (line): line is string => Boolean(line),
                  ),
                  onOpen: () => setOpenKey(item.key),
              },
    );

    return (
        <>
            <Head title="Inicio" />
            <PageScreen layout="home">
                <HomeHero
                    title={`Hola, ${firstName(auth.user?.name ?? '')}`}
                    subtitle="¿Cómo podemos ayudarte hoy?"
                    quick={
                        <HomeQuick>
                            <Btn prominence="cta" asChild>
                                <Link href="/paciente/reserva">
                                    <NotebookPen className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    Reservar turno
                                </Link>
                            </Btn>
                            <Btn variant="outline" prominence="cta" asChild>
                                <Link href="/paciente/profesionales">
                                    <Search className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    Buscar profesionales
                                </Link>
                            </Btn>
                        </HomeQuick>
                    }
                >
                    <HomePanel
                        title="Próximos turnos"
                        actions={
                            <Btn variant="outline" size="sm" asChild>
                                <Link href="/paciente/proximos">
                                    <CalendarClock className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    Ver próximos
                                </Link>
                            </Btn>
                        }
                    >
                        <HomeAgenda items={agendaItems} emptyText="No tenés turnos próximos." listLabel="Próximos turnos y cirugías" />
                    </HomePanel>
                </HomeHero>
            </PageScreen>
            {open?.appointment ? <AppointmentDetailDialog appointment={open.appointment} onDismiss={() => setOpenKey(null)} /> : null}
            {open?.surgery ? <SurgeryDetailDialog surgery={open.surgery} section="search" onDismiss={() => setOpenKey(null)} {...READ_ONLY} /> : null}
        </>
    );
}
