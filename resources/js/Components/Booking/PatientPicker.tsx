import { Btn } from '@/Components/Form/Btn';
import TextInput from '@/Components/Form/TextInput';
import Hint from '@/Components/Surfaces/Hint';
import type { PatientOption } from '@/lib/booking';
import { getJson } from '@/lib/json';
import { cn } from '@/lib/utils';
import { Search } from 'lucide-react';
import { useEffect, useId, useState } from 'react';

type Props = {
    value: PatientOption | null;
    onChange: (patient: PatientOption | null) => void;
    label?: string;
};

/**
 * Async patient search for booking (`GET /patients/search`): staff see every patient, a professional their
 * linked ones. Chosen patient collapses to one row with «Cambiar», so the confirm dialog stays short on phone.
 */
export default function PatientPicker({ value, onChange, label = 'Paciente' }: Props) {
    const id = useId();
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<PatientOption[]>([]);
    const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

    useEffect(() => {
        if (value) {
            return;
        }
        const controller = new AbortController();
        setState('loading');
        const timer = window.setTimeout(() => {
            getJson<{ patients: PatientOption[] }>(`/patients/search?q=${encodeURIComponent(query.trim())}`, controller.signal)
                .then((payload) => {
                    setResults(payload.patients);
                    setState('ready');
                })
                .catch(() => {
                    if (!controller.signal.aborted) {
                        setState('failed');
                    }
                });
        }, 250);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [query, value]);

    if (value) {
        return (
            <div className="grid gap-[0.35rem]">
                <span className="text-sm leading-[1.3] font-medium text-ink">{label}</span>
                <div className="flex items-center justify-between gap-[var(--space-sm)] rounded-lg border border-rule bg-paper px-[0.85rem] py-[0.55rem]">
                    <span className="min-w-0">
                        <strong className="block truncate text-ink">{value.name}</strong>
                        {value.dni ? (
                            <span className="text-sm text-ink-2">
                                DNI <span className="font-mono">{value.dni}</span>
                            </span>
                        ) : null}
                    </span>
                    <Btn type="button" variant="outline" size="sm" className="shrink-0" onClick={() => onChange(null)}>
                        Cambiar
                    </Btn>
                </div>
            </div>
        );
    }

    const status =
        state === 'loading'
            ? 'Buscando…'
            : state === 'failed'
              ? 'No se pudo buscar. Probá de nuevo.'
              : results.length === 0
                ? 'Sin resultados.'
                : `${results.length} paciente${results.length === 1 ? '' : 's'}${results.length >= 20 ? ' (refiná la búsqueda)' : ''}.`;

    return (
        <div className="grid min-h-0 gap-[0.35rem]">
            <label htmlFor={`${id}-q`} className="text-sm leading-[1.3] font-medium text-ink">
                {label}
            </label>
            <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-[1.05rem] -translate-y-1/2 text-ink-2" aria-hidden strokeWidth={2} />
                <TextInput
                    id={`${id}-q`}
                    type="search"
                    value={query}
                    autoComplete="off"
                    placeholder="Nombre o DNI"
                    className="pl-9"
                    aria-describedby={`${id}-status`}
                    aria-controls={`${id}-list`}
                    onChange={(event) => setQuery(event.target.value)}
                />
            </div>
            <Hint id={`${id}-status`} className="m-0" aria-live="polite">
                {status}
            </Hint>
            {results.length > 0 ? (
                <ul id={`${id}-list`} aria-label="Resultados" className={cn('m-0 grid max-h-[min(15rem,35dvh)] list-none overflow-y-auto rounded-lg border border-rule p-0', state === 'loading' && 'opacity-60')}>
                    {results.map((patient) => (
                        <li key={patient.id} className="border-b border-rule last:border-b-0">
                            <button
                                type="button"
                                className="flex min-h-[var(--control-h)] w-full items-center justify-between gap-[var(--space-sm)] px-[0.85rem] py-[0.45rem] text-left hover:bg-paper-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
                                onClick={() => onChange(patient)}
                            >
                                <span className="min-w-0">
                                    <span className="block truncate text-ink">{patient.name}</span>
                                    {patient.dni ? (
                                        <span className="text-sm text-ink-2">
                                            DNI <span className="font-mono">{patient.dni}</span>
                                        </span>
                                    ) : null}
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            ) : null}
        </div>
    );
}
