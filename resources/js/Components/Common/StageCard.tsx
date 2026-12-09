import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Props = {
    nested?: boolean;
    id?: string;
    className?: string;
    children: ReactNode;
};

/** Page content stage: fills the remaining height. Calendar + day screens use `CalendarDayLayout` instead. */
export default function StageCard({ nested = false, id, className, children }: Props) {
    return (
        <div
            id={id}
            data-stage=""
            className={cn('flex min-h-0 w-full flex-1 flex-col overflow-hidden', nested && '[&>*]:border-0 [&>*]:bg-paper-2', className)}
        >
            {children}
        </div>
    );
}
