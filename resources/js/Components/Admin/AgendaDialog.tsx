import CalendarMonth, { type CalLegendItem } from '@/Components/Calendar/CalendarMonth';
import DayTimeline from '@/Components/Calendar/DayTimeline';
import CalendarDayLayout from '@/Components/Common/CalendarDayLayout';
import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import Empty from '@/Components/Surfaces/Empty';
import Panel from '@/Components/Surfaces/Panel';
import { todayKey } from '@/lib/datetime';
import { useEffect, useState, type ReactNode } from 'react';

type Props = {
    title: string;
    message?: string;
    onDismiss: () => void;
    failed: boolean;
    month: string;
    selected: string | null;
    tones: Record<string, 'empty' | 'has'>;
    today?: string;
    legend: CalLegendItem[];
    onSelect: (date: string) => void;
    onMonthChange: (month: string) => void;
    panelTitle?: string;
    panel: ReactNode;
};

export default function AgendaDialog({
    title,
    message,
    onDismiss,
    failed,
    month,
    selected,
    tones,
    today,
    legend,
    onSelect,
    onMonthChange,
    panelTitle,
    panel,
}: Props) {
    const [dayOpen, setDayOpen] = useState(false);
    const shellMonth = month || `${todayKey().slice(0, 7)}-01`;
    const shellDate = selected || todayKey();

    useEffect(() => {
        if (selected) {
            setDayOpen(true);
        }
    }, [selected]);

    const calendar = (
        <CalendarMonth
            month={shellMonth}
            selected={selected}
            tones={tones}
            today={today}
            onSelect={onSelect}
            onMonthChange={onMonthChange}
            legend={legend}
        />
    );

    const dayPanel = panel ?? (
        <DayTimeline className="mt-[var(--space-xs)] min-h-[12rem] flex-1" date={shellDate} stepMinutes={20} bands={[]} blocks={[]} />
    );

    return (
        <ConfirmDialog
            title={title}
            message={message}
            messageClassName="md:hidden"
            onDismiss={onDismiss}
            kind="workspace"
        >
            {failed ? (
                <Empty>No se pudo cargar la agenda.</Empty>
            ) : (
                <CalendarDayLayout
                    dayOpen={dayOpen}
                    onBackToCalendar={() => setDayOpen(false)}
                    calendar={calendar}
                    panel={
                        <Panel title={panelTitle} className="h-full min-h-0 gap-0">
                            {dayPanel}
                        </Panel>
                    }
                />
            )}
        </ConfirmDialog>
    );
}
