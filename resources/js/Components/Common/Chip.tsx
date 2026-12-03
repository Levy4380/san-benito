import { cn } from '@/lib/utils';

export type ChipValue = { label: string; extra?: number };

/** Accent pill for the category of a person card (specialty, health insurance, role; d54). */
export default function Chip({ label, extra = 0, className }: ChipValue & { className?: string }) {
    const title = extra > 0 ? `${label} y ${extra} más` : label;

    return (
        <span
            title={title}
            className={cn(
                'inline-flex max-w-[11rem] min-w-0 shrink-0 items-center gap-[0.25rem] rounded-md bg-accent-soft px-[0.5rem] py-[0.15rem] text-[length:var(--text-xs)] leading-[1.3] font-medium whitespace-nowrap text-accent',
                className,
            )}
        >
            <span className="min-w-0 truncate ![color:inherit] ![font-size:inherit]">{label}</span>
            {extra > 0 ? <span className="shrink-0 opacity-80 ![color:inherit] ![font-size:inherit]">+{extra}</span> : null}
        </span>
    );
}
