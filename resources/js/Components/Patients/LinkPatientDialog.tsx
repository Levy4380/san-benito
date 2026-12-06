import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import ResourceState from '@/Components/Feedback/ResourceState';
import { Btn } from '@/Components/Form/Btn';
import LoadMoreButton from '@/Components/Form/LoadMoreButton';
import SearchInput from '@/Components/Form/SearchInput';
import Empty from '@/Components/Surfaces/Empty';
import type { JsonResource } from '@/lib/use-json-resource';
import { usePagedJson } from '@/lib/use-paged-json';
import type { PatientRecord } from '@/types';
import { router } from '@inertiajs/react';
import { Link2 } from 'lucide-react';
import { useEffect, useState } from 'react';

type Payload = { candidates: PatientRecord[] };

/**
 * «Vincular paciente» (d74): search the patients not linked to this professional yet (name, DNI or email,
 * 2+ characters, 25 at a time with «Ver más», d77) and link them one by one without leaving «Mis pacientes».
 */
export default function LinkPatientDialog({ onDismiss }: { onDismiss: () => void }) {
    const [text, setText] = useState('');
    const [term, setTerm] = useState('');
    const [linking, setLinking] = useState<number | null>(null);

    useEffect(() => {
        const timer = window.setTimeout(() => setTerm(text.trim()), 300);

        return () => window.clearTimeout(timer);
    }, [text]);

    const ready = term.length >= 2;
    const paged = usePagedJson<PatientRecord>(ready ? `/my-patients/candidates?q=${encodeURIComponent(term)}` : null, 'candidates');
    const resource: JsonResource<Payload> = {
        data: paged.loaded ? { candidates: paged.items } : null,
        loading: paged.loading,
        failed: paged.failed,
        reload: paged.reload,
    };

    const link = (patient: PatientRecord) => {
        if (linking !== null) {
            return;
        }

        router.post(
            '/my-patients',
            { patient_id: patient.id },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => setLinking(patient.id),
                onSuccess: () => resource.reload(),
                onFinish: () => setLinking(null),
            },
        );
    };

    return (
        <ConfirmDialog title="Vincular paciente" kind="info" onDismiss={onDismiss}>
            <div className="flex min-h-[16rem] flex-col gap-[var(--space-sm)]">
                <SearchInput
                    id="link-patient-q"
                    live
                    autoFocus
                    label="Buscar paciente para vincular"
                    placeholder="Nombre, DNI o correo"
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    wrapperClassName="flex-none"
                />
                {!ready ? (
                    <Empty className="m-0">Escribí al menos 2 letras o números para buscar pacientes sin vincular.</Empty>
                ) : (
                    <ResourceState resource={resource}>
                        {({ candidates }) =>
                            candidates.length === 0 ? (
                                <Empty className="m-0">No hay pacientes sin vincular que coincidan.</Empty>
                            ) : (
                                <div className="grid gap-[var(--space-sm)]">
                                    <ul className="m-0 grid list-none gap-[var(--space-xs)] p-0" aria-label="Pacientes sin vincular">
                                        {candidates.map((patient) => (
                                            <li
                                                key={patient.id}
                                                className="border-rule flex items-center gap-[var(--space-sm)] rounded-[var(--radius-card)] border px-[var(--space-sm)] py-[0.6rem]"
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <p className="font-display text-ink m-0 truncate font-semibold">{patient.name}</p>
                                                    <p className="text-ink-2 m-0 text-sm">
                                                        <span className="font-mono">DNI {patient.dni}</span> ·{' '}
                                                        {patient.health_insurance ?? 'Particular'}
                                                    </p>
                                                </div>
                                                <Btn
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    className="shrink-0"
                                                    disabled={linking !== null}
                                                    aria-busy={linking === patient.id}
                                                    aria-label={`Vincular a ${patient.name}`}
                                                    onClick={() => link(patient)}
                                                >
                                                    <Link2 className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                                    {linking === patient.id ? 'Vinculando…' : 'Vincular'}
                                                </Btn>
                                            </li>
                                        ))}
                                    </ul>
                                    {paged.hasMore ? <LoadMoreButton loading={paged.loadingMore} onClick={paged.loadMore} /> : null}
                                </div>
                            )
                        }
                    </ResourceState>
                )}
            </div>
        </ConfirmDialog>
    );
}
