import { ResultList } from '@/Components/Surfaces/Results';
import { phoneSurfaceRadiusClass } from '@/lib/mobile-chrome';
import { cn } from '@/lib/utils';
import { ReactNode } from 'react';

type Props = {
    children: ReactNode;
    className?: string;
    title?: ReactNode;
};

export function PanelScroll({ children, className }: { children: ReactNode; className?: string }) {
    return <ResultList className={cn('pt-[0.75rem] max-md:pt-[0.5rem]', className)}>{children}</ResultList>;
}

/** Day / detail panel: paper card with an optional title. (The old phone bottom sheet is gone: phones use `CalendarDayLayout`.) */
export default function Panel({ children, className, title }: Props) {
    return (
        <div className={cn('flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-rule bg-paper p-[var(--space-sm)] md:p-[var(--space-md)]', phoneSurfaceRadiusClass, className)}>
            {title ? <h2 className="shrink-0">{title}</h2> : null}
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
        </div>
    );
}
