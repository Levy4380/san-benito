import { Btn } from '@/Components/Form/Btn';

export type AgendaToolbarItem<K extends string> = { key: K; label: string; count?: number };

type Props<K extends string> = {
    items: AgendaToolbarItem<K>[];
    /** The open item: its button turns primary and reads `activeLabel` («Agenda»), to go back. */
    active: K | null;
    activeLabel?: string;
    onToggle: (key: K) => void;
};

export function CountBadge({ count }: { count?: number }) {
    return count ? (
        <span className="bg-status-pending text-status-pending-ink inline-flex min-w-[1.35rem] items-center justify-center rounded-full px-[0.35rem] font-mono text-[length:var(--text-xs)] font-semibold">
            {count}
        </span>
    ) : null;
}

/**
 * Contextual bar above an `Agenda` (e.g. Reprogramar · Horario · Excepciones in Mi agenda): equal
 * buttons in one row. Not part of the agenda itself, so each screen decides whether it has one.
 */
export default function AgendaToolbar<K extends string>({ items, active, activeLabel = 'Agenda', onToggle }: Props<K>) {
    if (items.length === 0) {
        return null;
    }

    return (
        <div className="grid shrink-0 gap-[0.4rem]" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
            {items.map((item) => {
                const on = active === item.key;

                return (
                    <Btn
                        key={item.key}
                        type="button"
                        variant={on ? 'primary' : 'outline'}
                        aria-current={on ? 'page' : undefined}
                        className="min-w-0 px-[0.5rem]"
                        onClick={() => onToggle(item.key)}
                    >
                        <span className="truncate">{on ? activeLabel : item.label}</span>
                        {on ? null : <CountBadge count={item.count} />}
                    </Btn>
                );
            })}
        </div>
    );
}
