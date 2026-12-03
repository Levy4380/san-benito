import AgendaDayView, { type AgendaDayViewProps } from '@/Components/Agenda/AgendaDayView';
import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import Empty from '@/Components/Surfaces/Empty';

type Props = AgendaDayViewProps & {
    title: string;
    onDismiss: () => void;
    failed: boolean;
};

/**
 * Staff «Ver agenda» modal (professional or patient): `AgendaDayView` in its compact (phone) layout at
 * every width — a modal on desktop looks like its phone view — inside a narrow workspace dialog.
 */
export default function AgendaDialog({ title, onDismiss, failed, ...view }: Props) {
    return (
        <ConfirmDialog title={title} onDismiss={onDismiss} kind="workspace" className="md:w-[min(34rem,calc(100vw-3rem))]">
            {failed ? <Empty>No se pudo cargar la agenda.</Empty> : <AgendaDayView {...view} compact />}
        </ConfirmDialog>
    );
}
