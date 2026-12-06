import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';

export type AgendaMode = 'week' | 'day';

/** Width the 7 columns need to stay readable (gutter + 7 × ~7rem). */
export const AGENDA_WEEK_MIN_PX = 832;

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * d68: the agenda shows the week when it has room and the day when it does not. Measured on the element the
 * agenda lives in (not the viewport), so the sidebar and side panels count. Inside a modal it is always the day.
 */
export function useAgendaMode<T extends HTMLElement = HTMLDivElement>(): [RefObject<T | null>, AgendaMode] {
    const ref = useRef<T>(null);
    const [mode, setMode] = useState<AgendaMode>('day');

    useIsomorphicLayoutEffect(() => {
        const element = ref.current;
        if (!element) {
            return;
        }
        if (element.closest('[role="dialog"], [aria-modal="true"], dialog')) {
            setMode('day');

            return;
        }
        const update = () => setMode(element.getBoundingClientRect().width >= AGENDA_WEEK_MIN_PX ? 'week' : 'day');
        update();
        const observer = new ResizeObserver(update);
        observer.observe(element);

        return () => observer.disconnect();
    }, []);

    return [ref, mode];
}
