import { Btn } from '@/Components/Form/Btn';
import Field from '@/Components/Form/Field';
import FieldError from '@/Components/Form/FieldError';
import Time24 from '@/Components/Form/Time24';
import Hint from '@/Components/Surfaces/Hint';
import SlotRow from '@/Components/Surfaces/SlotRow';
import { clinicHours, clockMinutes, useClinic } from '@/lib/clinic';
import { wallDate, wallTime } from '@/lib/datetime';
import { paintRange, sortRanges, toMinutes, toTime, type Range } from '@/lib/ranges';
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
    onSaved: () => void;
};

/**
 * Inline «Editar franjas» for one day (d54): the list of that day's franjas, add / remove, Guardar.
 * Guardar replaces every franja of the day at once; a reservation left outside blocks it.
 * Mount it with `key={date}` so moving to another day starts from that day's stored franjas.
 */
export default function DayWindowsEditor({ date, now, windows, appointments, slotMinutes, submitUrl, onSaved }: Props) {
    const clinic = useClinic();
    const hours = clinicHours(date, clinic);
    const opensAt = hours?.opensAt ?? clinic.opensAt;
    const closesAt = hours?.closesAt ?? clinic.closesAt;
    const past = date < wallDate(now);
    const [ranges, setRanges] = useState<Range[]>(() =>
        sortRanges(windows.map((window) => ({ start: wallTime(window.starts_at), end: wallTime(window.ends_at) }))),
    );
    const [start, setStart] = useState(opensAt);
    const [end, setEnd] = useState(() => {
        const target = clockMinutes(opensAt) + 3 * 60;

        return target < clockMinutes(closesAt) ? toTime(target) : closesAt;
    });
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const draftOk =
        hours !== null &&
        toMinutes(start) >= clockMinutes(opensAt) &&
        toMinutes(end) <= clockMinutes(closesAt) &&
        toMinutes(end) - toMinutes(start) >= slotMinutes;

    const covers = (range: Range, appointment: AppointmentRecord) =>
        toMinutes(range.start) <= toMinutes(wallTime(appointment.starts_at)) && toMinutes(range.end) >= toMinutes(wallTime(appointment.ends_at));

    const orphans = useMemo(() => appointments.filter((appointment) => !ranges.some((range) => covers(range, appointment))), [appointments, ranges]);

    if (past || hours === null) {
        return <Hint className="m-0">{past ? 'No se pueden editar las franjas de un día que ya pasó.' : 'El sanatorio no abre este día.'}</Hint>;
    }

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
                onSuccess: onSaved,
                onError: (errors) => setError(Object.values(errors).join(' ') || 'No se pudieron guardar las franjas.'),
            },
        );
    };

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-[var(--space-sm)] overflow-y-auto">
            <div className="flex flex-col gap-[0.5rem]">
                {ranges.length === 0 ? (
                    <Hint className="m-0">Sin franjas: al guardar, el día queda libre.</Hint>
                ) : (
                    ranges.map((range, index) => {
                        const capacity = Math.floor((toMinutes(range.end) - toMinutes(range.start)) / slotMinutes);
                        const booked = appointments.filter((appointment) => covers(range, appointment)).length;

                        return (
                            <SlotRow key={`${range.start}-${range.end}`} className="items-center">
                                <p className="m-0 min-w-0 flex-1 overflow-hidden text-sm text-ellipsis whitespace-nowrap">
                                    <span className="font-mono font-medium">
                                        {range.start} — {range.end}
                                    </span>
                                    <span className="text-ink-2">
                                        {' '}
                                        · {capacity} turno{capacity === 1 ? '' : 's'}
                                        {booked > 0 ? ` · ${booked} reservado${booked === 1 ? '' : 's'}` : ''}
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
                        );
                    })
                )}
            </div>
            <div className="grid w-full shrink-0 grid-cols-2 gap-[var(--space-sm)]">
                <Field label="Inicio" htmlFor="day-editor-start-h" flush>
                    <Time24 id="day-editor-start" value={start} onChange={setStart} />
                </Field>
                <Field label="Fin" htmlFor="day-editor-end-h" flush>
                    <Time24 id="day-editor-end" value={end} onChange={setEnd} />
                </Field>
            </div>
            <Btn type="button" variant="outline" className="shrink-0" disabled={!draftOk} onClick={addRange}>
                <Plus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                Agregar franja
            </Btn>
            <Hint className="m-0 shrink-0">
                El sanatorio atiende de {opensAt} a {closesAt}.
            </Hint>
            {orphans.length > 0 ? (
                <FieldError className="m-0">
                    {`Estos turnos quedarían fuera de las franjas: ${orphans
                        .map((appointment) => `${wallTime(appointment.starts_at)}–${wallTime(appointment.ends_at)}`)
                        .join(', ')}. Dejalos dentro de una franja o cancelalos primero.`}
                </FieldError>
            ) : null}
            {error ? <FieldError className="m-0">{error}</FieldError> : null}
            <Btn type="button" className="mt-auto shrink-0" onClick={save} disabled={processing || orphans.length > 0}>
                <Check className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                Guardar franjas
            </Btn>
        </div>
    );
}
