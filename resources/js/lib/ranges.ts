import { pad2 } from '@/lib/datetime';

/** A franja inside one day, wall clock `HH:mm`. */
export type Range = { start: string; end: string };

export function toMinutes(time: string): number {
    const [hour, minute] = time.split(':').map(Number);

    return (hour ?? 0) * 60 + (minute ?? 0);
}

export function toTime(minutes: number): string {
    return `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;
}

export function sortRanges(ranges: Range[]): Range[] {
    return [...ranges].sort((a, b) => a.start.localeCompare(b.start));
}

/** Union: overlapping or touching ranges merge into one, so the server never sees overlaps. */
export function paintRange(ranges: Range[], start: number, end: number): Range[] {
    let from = start;
    let to = end;
    const rest = ranges.filter((range) => {
        const rangeStart = toMinutes(range.start);
        const rangeEnd = toMinutes(range.end);
        if (rangeStart > to || rangeEnd < from) {
            return true;
        }
        from = Math.min(from, rangeStart);
        to = Math.max(to, rangeEnd);

        return false;
    });

    return sortRanges([...rest, { start: toTime(from), end: toTime(to) }]);
}

/** Subtract [start, end); leftovers shorter than one slot are dropped. */
export function eraseRange(ranges: Range[], start: number, end: number, minLength: number): Range[] {
    return sortRanges(
        ranges.flatMap((range) => {
            const rangeStart = toMinutes(range.start);
            const rangeEnd = toMinutes(range.end);
            if (rangeStart >= end || rangeEnd <= start) {
                return [range];
            }

            return [
                [rangeStart, Math.min(start, rangeEnd)],
                [Math.max(end, rangeStart), rangeEnd],
            ]
                .filter(([pieceStart, pieceEnd]) => pieceEnd - pieceStart >= minLength)
                .map(([pieceStart, pieceEnd]) => ({ start: toTime(pieceStart), end: toTime(pieceEnd) }));
        }),
    );
}
