import { Link } from '@inertiajs/react';
import { ChevronRight, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

const bannerClass =
    'border-status-pending-ink/30 bg-status-pending text-status-pending-ink flex w-full shrink-0 cursor-pointer items-center gap-[0.5rem] rounded-md border px-[0.75rem] py-[0.5rem] text-left text-sm font-medium';

type Props = {
    children: ReactNode;
    /** Navigates (Inertia link). Mutually exclusive with `onClick`. */
    href?: string;
    onClick?: () => void;
    /** Trailing call to action. */
    action?: string;
};

/** Orange notice bar (status-pending tone): «Turnos a reprogramar» in the agenda, staff home notices. Renders a link or a button. */
export default function NoticeBanner({ children, href, onClick, action = 'Ver' }: Props) {
    const content = (
        <>
            <TriangleAlert className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
            <span className="min-w-0 flex-1">{children}</span>
            <span className="inline-flex shrink-0 items-center gap-[0.15rem] underline-offset-2">
                {action}
                <ChevronRight className="size-[1rem]" aria-hidden strokeWidth={2} />
            </span>
        </>
    );

    return href ? (
        <Link href={href} className={bannerClass}>
            {content}
        </Link>
    ) : (
        <button type="button" className={bannerClass} onClick={onClick}>
            {content}
        </button>
    );
}

export type Notice = { key: string; text: string; href: string };

/** A stack of notices; renders nothing when the list is empty. To add a notice, push another `Notice` into the list of the page. */
export function NoticeStack({ notices }: { notices: Notice[] }) {
    if (notices.length === 0) return null;

    return (
        <div className="relative z-[1] mb-[var(--space-md)] flex w-[min(100%,26rem)] flex-col gap-[0.4rem] max-md:mb-[var(--space-sm)] max-md:w-full">
            {notices.map((notice) => (
                <NoticeBanner key={notice.key} href={notice.href}>
                    {notice.text}
                </NoticeBanner>
            ))}
        </div>
    );
}
