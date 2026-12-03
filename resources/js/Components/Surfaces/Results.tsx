import { phoneListGapClass, phoneSurfaceRadiusClass } from '@/lib/mobile-chrome';
import { cn } from '@/lib/utils';
import type { HTMLAttributes, ReactNode } from 'react';

type Props = HTMLAttributes<HTMLDivElement> & {
    children: ReactNode;
};

export function ResultList({ className, children, ...props }: Props) {
    return (
        <div
            {...props}
            className={cn('grid min-h-0 w-full flex-1 content-start gap-[0.65rem] overflow-x-hidden overflow-y-auto', phoneListGapClass, className)}
        >
            {children}
        </div>
    );
}

export default function Results({ className, children, ...props }: Props) {
    return (
        <div
            {...props}
            className={cn(
                'border-rule bg-paper flex min-h-0 w-full flex-1 flex-col gap-0 overflow-hidden rounded-lg border p-[var(--space-md)] max-md:gap-[var(--space-sm)] max-md:px-[var(--space-xs)] max-md:py-[var(--space-sm)]',
                phoneSurfaceRadiusClass,
                '[&>[data-band]:first-child]:border-rule [&>[data-band]:first-child]:mb-[var(--space-md)] [&>[data-band]:first-child]:shrink-0 [&>[data-band]:first-child]:border-b [&>[data-band]:first-child]:pb-[var(--space-md)] max-md:[&>[data-band]:first-child]:mb-[var(--space-sm)] max-md:[&>[data-band]:first-child]:pb-[var(--space-sm)] [&>[data-blank]]:my-auto [&>[data-blank]]:w-full [&>[data-blank]]:text-center',
                className,
            )}
        >
            {children}
        </div>
    );
}
