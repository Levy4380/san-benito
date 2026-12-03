import { cn } from '@/lib/utils';

type Step = { key: string; label: string };

type Props = {
    steps: Step[];
    current: string;
};

/** Wizard progress: an ordered list with the current step marked (`aria-current="step"`) and «Paso X de Y» for screen readers. */
export default function StepPills({ steps, current }: Props) {
    const currentIndex = steps.findIndex((step) => step.key === current);

    return (
        <ol className="m-0 flex h-full min-h-0 w-full list-none items-stretch gap-[0.35rem] p-0 text-xs md:gap-[0.5rem]" aria-label="Pasos">
            {steps.map((step, index) => {
                const done = index < currentIndex;
                const on = index === currentIndex;

                return (
                    <li
                        key={step.key}
                        aria-current={on ? 'step' : undefined}
                        className={cn(
                            'flex min-w-0 flex-1 flex-col items-stretch justify-center gap-[0.25rem] text-center text-ink-2',
                            done && 'text-accent',
                            on && 'text-ink',
                        )}
                    >
                        <span
                            aria-hidden
                            className={cn(
                                'block h-[0.4rem] w-full rounded-[2px] bg-paper-3 transition-[background-color] duration-short ease-out',
                                done && 'bg-accent-soft',
                                on && 'bg-accent',
                            )}
                        />
                        <span className={cn('overflow-hidden text-xs leading-[1.25] text-ellipsis whitespace-nowrap', on && 'font-semibold')}>
                            <span className="sr-only">
                                Paso {index + 1} de {steps.length}
                                {done ? ' (completo)' : ''}:{' '}
                            </span>
                            {step.label}
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}
