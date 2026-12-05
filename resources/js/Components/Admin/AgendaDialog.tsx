import Agenda, { type AgendaProps } from '@/Components/Agenda/Agenda';
import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import Empty from '@/Components/Surfaces/Empty';

type Props = AgendaProps & {
    title: string;
    onDismiss: () => void;
    failed: boolean;
};

/** Staff «Ver agenda» modal (patient): the shared `Agenda` inside a narrow workspace dialog. */
export default function AgendaDialog({ title, onDismiss, failed, ...view }: Props) {
    return (
        <ConfirmDialog title={title} onDismiss={onDismiss} kind="workspace" className="md:w-[min(34rem,calc(100vw-3rem))]">
            {failed ? <Empty>No se pudo cargar la agenda.</Empty> : <Agenda {...view} />}
        </ConfirmDialog>
    );
}
