import { Btn } from '@/Components/Form/Btn';
import Empty from '@/Components/Surfaces/Empty';
import Hint from '@/Components/Surfaces/Hint';
import type { JsonResource } from '@/lib/use-json-resource';
import { RotateCw } from 'lucide-react';
import type { ReactNode } from 'react';

/** Loading / failed (with «Reintentar») / content for anything loaded with `useJsonResource`. */
export default function ResourceState<T>({
    resource,
    children,
    failedLabel = 'No se pudieron cargar los datos.',
}: {
    resource: JsonResource<T>;
    children: (data: T) => ReactNode;
    failedLabel?: string;
}) {
    if (resource.failed) {
        return (
            <div className="grid justify-items-start gap-[var(--space-xs)]" role="alert">
                <Empty className="m-0">{failedLabel}</Empty>
                <Btn type="button" variant="outline" size="sm" onClick={resource.reload}>
                    <RotateCw className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                    Reintentar
                </Btn>
            </div>
        );
    }

    if (!resource.data) {
        return (
            <Hint className="m-0" aria-live="polite">
                Cargando…
            </Hint>
        );
    }

    return <>{children(resource.data)}</>;
}
