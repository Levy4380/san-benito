import DayTimeline from '@/Components/Calendar/DayTimeline';
import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Field from '@/Components/Form/Field';
import FieldError from '@/Components/Form/FieldError';
import Time24 from '@/Components/Form/Time24';
import Hint from '@/Components/Surfaces/Hint';
import SlotRow from '@/Components/Surfaces/SlotRow';
import { clinicHours, clockMinutes, useClinic } from '@/lib/clinic';
import { formatDateLabel, wallTime } from '@/lib/datetime';
import { eraseRange, paintRange, sortRanges, toMinutes, toTime, type Range } from '@/lib/ranges';
import { cn } from '@/lib/utils';
import type { AppointmentRecord, AvailabilityWindowRecord } from '@/types';
import { router } from '@inertiajs/react';
import { Check, Minus, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';

type Props = {
    date: string;
    now: string;
    windows: AvailabilityWindowRecord[];
    appointments: AppointmentRecord[];
    slotMinutes: number;
    /** `PUT` target: `/agenda/windows/day` (own) or `/professionals/{id}/windows/day` (staff). */
    submitUrl: string;
    onDismiss: () => void;
    onSaved?: () => void;
};

/**
 * Edit the franjas of one stored day with the same painting as «Programar horarios» (d25):
 * reservations stay fixed on the timeline and Guardar replaces every franja of that day at once.
 */
export default function EditDayWindowsDialog({ date, now, windows, appointments, slotMinutes, submitUrl, onDismiss, onSaved }: Props) {
    const clinic = useClinic();
    const hours = clinicHours(date, clinic);
    const opensAt = hours?.opensAt ?? clinic.opensAt;
    const closesAt = hours?.closesAt ?? clinic.closesAt;
    const [ranges, setRanges] = useState<Range[]>(() =>
        sortRanges(windows.map((window) => ({ start: wallTime(window.starts_at), end: wallTime(window.ends_at) }))),
    );
    const [start, setStart] = useState(opensAt);
    const [end, setEnd] = useState(() => {
        const close = clockMinutes(closesAt);
        const target = clockMinutes(opensAt) + 3 * 60;

        return target < close ? toTime(target) : closesAt;
    });
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const openMinutes = clockMinutes(opensAt);
    const closeMinutes = clockMinutes(closesAt);
    const draftOk =
        hours !== null && toMinutes(start) >= openMinutes && toMinutes(end) <= closeMinutes && toMinutes(end) - toMinutes(start) >= slotMinutes;

    /* Reservations that no franja would cover any more: the server rejects those, so say it before Guardar. */
    const orphans = useMemo(
        () =>
            appointments.filter((appointment) => {
                const from = toMinutes(wallTime(appointment.starts_at));
                const to = toMinutes(wallTime(appointment.ends_at));

                return !ranges.some((range) => toMinutes(range.start) <= from && toMinutes(range.end) >= to);
            }),
        [appointments, ranges],
    );

    const paintOnTimeline = (from: number, to: number, on: boolean) => {
        setError(null);
        if (on) {
            setRanges((current) => paintRange(current, from, Math.min(Math.max(to, from + slotMinutes), 24 * 60 - 1)));

            return;
        }
        setRanges((current) => eraseRange(current, from, to, slotMinutes));
    };

    const addRange = () => {
        if (!draftOk) {
            return;
        }
        setError(null);
        setRanges((current) => paintRange(current, toMinutes(start), toMinutes(end)));
    };

    const save = () => {
        if (processing || orphans.length > 0) {
            return;
        }
        router.put(
            submitUrl,
            { date, ranges },
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => (onSaved ?? onDismiss)(),
                onError: (errors) => setError(Object.values(errors).join(' ') || 'No se pudieron guardar las franjas.'),
            },
        );
    };

    const total = ranges.reduce((sum, range) => sum + Math.floor((toMinutes(range.end) - toMinutes(range.start)) / slotMinutes), 0);

    return (
        <ConfirmDialog title="Editar franjas" message={formatDateLabel(date)} onDismiss={onDismiss} kind="workspace">
            <div className="flex min-h-0 flex-1 flex-col gap-[var(--space-sm)]">
                <Hint className="m-0 shrink-0">
                    {hours === null
                        ? 'El sanatorio no abre este día.'
                        : `Arrastrá sobre la línea de tiempo para pintar una franja; arrastrá sobre una franja para borrar ese tramo. Los turnos reservados quedan fijos. El sanatorio atiende de ${opensAt} a ${closesAt}.`}
                </Hint>
                <div className="flex min-h-0 flex-1 flex-col gap-[var(--space-md)] md:flex-row">
                    <DayTimeline
                        className={cn(
                            'max-h-none max-md:order-first max-md:h-[min(38dvh,22rem)] max-md:flex-none md:min-h-[14rem] md:flex-1',
                            processing && 'pointer-events-none opacity-60',
                        )}
                        date={date}
                        now={now}
                        stepMinutes={slotMinutes}
                        label="Franjas del día por hora"
                        bands={ranges.map((range) => ({
                            key: `${range.start}-${range.end}`,
                            starts_at: `${date} ${range.start}:00`,
                            ends_at: `${date} ${range.end}:00`,
                        }))}
                        blocks={appointments.map((appointment) => ({
                            key: appointment.id,
                            starts_at: appointment.starts_at,
                            ends_at: appointment.ends_at,
                            title: appointment.patient?.name ?? 'Paciente',
                            subtitle: appointment.specialty?.name,
                        }))}
                        opensAt={opensAt}
                        closesAt={closesAt}
                        onPaint={hours ? paintOnTimeline : undefined}
                    />
                    <div className="flex min-h-0 flex-1 flex-col gap-[var(--space-md)] overflow-auto">
                        <div className="grid w-full gap-[var(--space-md)] sm:grid-cols-2">
                            <Field label="Hora de inicio" htmlFor="edit-day-start-h" flush>
                                <Time24 id="edit-day-start" value={start} onChange={setStart} />
                            </Field>
                            <Field label="Hora de finalización" htmlFor="edit-day-end-h" flush>
                                <Time24 id="edit-day-end" value={end} onChange={setEnd} />
                            </Field>
                        </div>
                        <div className="flex shrink-0 flex-wrap gap-[0.5rem]">
                            <Btn type="button" variant="outline" disabled={!draftOk} onClick={addRange}>
                                <Plus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                Agregar franja
                            </Btn>
                        </div>
                        <div className="flex flex-col gap-[0.5rem]">
                            {ranges.length === 0 ? (
                                <p className="text-ink-2 m-0 text-sm">Sin franjas: al guardar, el día queda libre.</p>
                            ) : (
                                ranges.map((range, index) => (
                                    <SlotRow key={`${range.start}-${range.end}`}>
                                        <p className="m-0 min-w-0 flex-1 overflow-hidden text-sm text-ellipsis whitespace-nowrap">
                                            <span className="font-mono font-medium">
                                                {range.start} — {range.end}
                                            </span>
                                        </p>
                                        <Btn
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => {
                                                setError(null);
                                                setRanges((current) => current.filter((_, i) => i !== index));
                                            }}
                                        >
                                            <Minus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                            Quitar
                                        </Btn>
                                    </SlotRow>
                                ))
                            )}
                        </div>
                        {orphans.length > 0 ? (
                            <FieldError className="m-0">
                                {`Estos turnos quedarían fuera de las franjas: ${orphans
                                    .map((appointment) => `${wallTime(appointment.starts_at)}–${wallTime(appointment.ends_at)}`)
                                    .join(', ')}. Dejalos dentro de una franja o cancelalos primero.`}
                            </FieldError>
                        ) : null}
                        {error ? <FieldError className="m-0">{error}</FieldError> : null}
                    </div>
                </div>
                <DialogActions>
                    <Hint className="m-0 self-center sm:mr-auto">
                        {ranges.length} franja{ranges.length === 1 ? '' : 's'} · {total} turno{total === 1 ? '' : 's'}
                    </Hint>
                    <Btn type="button" onClick={save} disabled={processing || orphans.length > 0}>
                        <Check className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                        Guardar
                    </Btn>
                </DialogActions>
            </div>
        </ConfirmDialog>
    );
}
