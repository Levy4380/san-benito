import { Btn } from '@/Components/Form/Btn';
import { cn } from '@/lib/utils';

type Props = {
    loading: boolean;
    onClick: () => void;
    className?: string;
};

/** «Ver más» under a picker's results (d78): appends the next page of the server search. */
export default function LoadMoreButton({ loading, onClick, className }: Props) {
    return (
        <Btn
            type="button"
            variant="outline"
            size="sm"
            className={cn('justify-self-center', className)}
            disabled={loading}
            aria-busy={loading}
            onClick={onClick}
        >
            {loading ? 'Cargando…' : 'Ver más'}
        </Btn>
    );
}
