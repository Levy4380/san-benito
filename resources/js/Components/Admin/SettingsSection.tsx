import { cn } from '@/lib/utils';
import { useId, type ReactNode } from 'react';

/** Submit of a Configuración form (d57): full width on phones, left-aligned from md. */
export const settingsSubmitClass = 'min-w-[8rem] max-md:w-full md:justify-self-start';

/** In-row action (Editar, Eliminar, Quitar): outline like every in-row button; icon-only on phones, as in d54 cards. */
export const settingsRowActionClass = 'max-md:w-[var(--control-h-sm)] max-md:px-0';

/** Destructive in-row action: outline in danger ink; the confirm dialog carries the filled danger (agents/frontend/buttons.md). */
export const settingsRowDangerClass = 'text-danger hover:border-danger hover:bg-danger hover:text-white';

type Props = {
    title: string;
    description?: ReactNode;
    /** Right side of the heading row (a count, a small action). */
    aside?: ReactNode;
    className?: string;
    children: ReactNode;
};

/**
 * One labelled block inside a Configuración stage (d57): small uppercase heading (same eyebrow as the
 * sidebar groups), optional one-line description, then the content.
 */
export default function SettingsSection({ title, description, aside, className, children }: Props) {
    const headingId = useId();

    return (
        <section aria-labelledby={headingId} className={cn('grid min-w-0 content-start gap-[var(--space-sm)]', className)}>
            <div className="grid gap-[0.2rem]">
                <div className="flex items-baseline justify-between gap-[var(--space-sm)]">
                    <h2 id={headingId} className="m-0 font-sans text-xs font-semibold tracking-[0.04em] text-ink-2 uppercase">
                        {title}
                    </h2>
                    {aside}
                </div>
                {description ? <p className="m-0 text-sm leading-[1.4] text-ink-2">{description}</p> : null}
            </div>
            {children}
        </section>
    );
}
