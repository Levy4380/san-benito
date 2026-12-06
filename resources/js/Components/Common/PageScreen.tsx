import { cn } from '@/lib/utils';
import { ReactNode } from 'react';

type Layout = 'single' | 'split' | 'home';

type Props = {
    layout?: Layout;
    header?: ReactNode;
    /** Page actions (create, link, request…): one row inside the shell, above the content. No actions, no row. */
    actions?: ReactNode;
    children: ReactNode;
};

export default function PageScreen({ layout = 'single', header, actions, children }: Props) {
    return (
        <section
            className={cn(
                'animate-fade flex h-full min-h-0 w-full flex-1 flex-col motion-reduce:animate-[fade_150ms_linear]',
                layout === 'home' && 'justify-center overflow-visible',
                layout === 'split' && 'max-h-full overflow-hidden',
                'has-[[data-stage]]:max-h-full has-[[data-stage]]:overflow-hidden',
            )}
        >
            {layout === 'home' ? null : header}
            {layout !== 'home' && actions ? (
                <div
                    data-page-actions=""
                    className="mb-[var(--space-xs)] flex w-full shrink-0 flex-wrap items-center gap-[0.4rem] md:justify-end md:gap-[0.5rem] max-md:[&>*]:min-w-0 max-md:[&>*]:flex-1"
                >
                    {actions}
                </div>
            ) : null}
            {children}
        </section>
    );
}
