import AgendaDayView, { type AgendaDayViewProps } from '@/Components/Agenda/AgendaDayView';
import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import Empty from '@/Components/Surfaces/Empty';

type Props = AgendaDayViewProps & {
    title: string;
    onDismiss: () => void;
    failed: boolean;
};

/** Staff «Ver agenda» modal (professional or patient): `AgendaDayView` inside a workspace dialog. */
export default function AgendaDialog({ title, onDismiss, failed, ...view }: Props) {
    return (
        <ConfirmDialog title={title} onDismiss={onDismiss} kind="workspace">
            {failed ? <Empty>No se pudo cargar la agenda.</Empty> : <AgendaDayView {...view} />}
        </ConfirmDialog>
    );
}
