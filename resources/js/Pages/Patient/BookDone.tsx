import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import { Btn } from '@/Components/Form/Btn';
import Results from '@/Components/Surfaces/Results';
import { formatDateLabel, wallTime } from '@/lib/datetime';
import type { AppointmentRecord } from '@/types';
import { Head, Link } from '@inertiajs/react';
import { CalendarClock, Home } from 'lucide-react';

type Props = {
    appointment: AppointmentRecord;
};

/**
 * «Listo» (d77): end of the patient's booking. Shows the reservation as the server saved it
 * (overflow d39 may have moved it later that day) and what to do next.
 */
export default function BookDone({ appointment }: Props) {
    const day = formatDateLabel(appointment.starts_at.slice(0, 10));
    const facts: [string, string][] = [
        ['Profesional', appointment.professional?.display_name ?? ''],
        ['Especialidad', appointment.specialty?.name ?? ''],
        ['Cobertura', appointment.health_insurance?.name ?? 'Particular'],
        ['Horario', `${wallTime(appointment.starts_at)} a ${wallTime(appointment.ends_at)} hs`],
    ];

    return (
        <>
            <Head title="Turno reservado" />
            <PageScreen header={<PageHeader title="Turno reservado" crumbs={[{ label: 'Reservar turno', href: '/paciente/reserva' }]} />}>
                <StageCard>
                    <Results className="items-center justify-center gap-[var(--space-md)] overflow-y-auto text-center max-md:justify-start max-md:pt-[var(--space-md)]">
                        <div className="motion-safe:animate-[rise-in_340ms_120ms_var(--ease-out)_both]">
                            <h2 className="font-display text-ink m-0 text-[length:var(--text-xl)] font-semibold tracking-[-0.02em]">
                                ¡Listo, tu turno está reservado!
                            </h2>
                            <p className="text-ink-2 m-0 mt-[0.35rem]">Lo encontrás siempre en Mis turnos.</p>
                        </div>

                        <article className="border-rule w-full max-w-[28rem] overflow-hidden rounded-xl border text-left motion-safe:animate-[rise-in_340ms_220ms_var(--ease-out)_both]">
                            <div className="bg-accent text-accent-ink flex items-end justify-between gap-[var(--space-sm)] px-[var(--space-sm)] py-[0.9rem]">
                                <div className="min-w-0">
                                    <div className="text-sm opacity-90 first-letter:uppercase">{day}</div>
                                    <div className="font-mono text-[1.85rem] leading-[1.2] tabular-nums">{wallTime(appointment.starts_at)}</div>
                                </div>
                                <span className="shrink-0 rounded-md bg-white/20 px-[0.5rem] py-[0.15rem] text-xs font-medium">Programado</span>
                            </div>
                            <dl className="m-0 grid grid-cols-2 gap-[0.75rem] px-[var(--space-sm)] py-[0.9rem] max-md:grid-cols-1">
                                {facts.map(([term, value]) => (
                                    <div key={term} className="min-w-0">
                                        <dt className="text-ink-2 text-xs">{term}</dt>
                                        <dd className="text-ink m-0 truncate font-semibold">{value}</dd>
                                    </div>
                                ))}
                            </dl>
                        </article>

                        <div className="flex w-full flex-wrap justify-center gap-[var(--space-xs)] motion-safe:animate-[rise-in_340ms_320ms_var(--ease-out)_both] max-md:flex-col">
                            <Btn asChild>
                                <Link href="/paciente/buscar/mis-turnos?by=upcoming">
                                    <CalendarClock className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    Ver mis turnos
                                </Link>
                            </Btn>
                            <Btn variant="outline" asChild>
                                <Link href="/">
                                    <Home className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    Volver al inicio
                                </Link>
                            </Btn>
                        </div>
                        <p className="text-ink-2 m-0 max-w-[30rem] text-sm">
                            ¿No podés ir? Cancelalo desde Mis turnos así el horario queda libre para otro paciente.
                        </p>
                    </Results>
                </StageCard>
            </PageScreen>
        </>
    );
}
