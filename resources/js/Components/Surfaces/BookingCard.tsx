import { focusVisibleClass } from '@/lib/clinico-control';
import { shortDateLabel, wallTime } from '@/lib/datetime';
import { phoneListGapClass, phoneSurfaceRadiusClass } from '@/lib/mobile-chrome';
import { canSeeAppointmentPatient, canSeeAppointmentProfessional } from '@/lib/roles';
import { cn } from '@/lib/utils';
import type { AppointmentRecord, SharedData, SurgeryRecord } from '@/types';
import { usePage } from '@inertiajs/react';
import { Slot } from '@radix-ui/react-slot';
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';

const bookingCardClass = cn(
    'border-rule bg-paper-2 font-inherit text-ink duration-short [&_strong]:font-display flex min-w-0 flex-col gap-[0.15rem] rounded-lg border px-[0.7rem] py-[0.4rem] no-underline transition-[border-color] ease-out [&_button]:shrink-0 [&_h3]:text-sm [&_h3]:[overflow-wrap:anywhere] [&_strong]:text-sm [&_strong]:font-semibold',
    phoneSurfaceRadiusClass,
    'max-md:gap-[0.25rem] max-md:px-[0.9rem] max-md:py-[0.65rem]',
);

type Common = {
    children: ReactNode;
    className?: string;
    asChild?: boolean;
};

type DivProps = Common &
    HTMLAttributes<HTMLDivElement> & {
        as?: 'div';
    };

type ButtonProps = Common &
    ButtonHTMLAttributes<HTMLButtonElement> & {
        as: 'button';
    };

type Props = DivProps | ButtonProps;

export default function BookingCard({ as = 'div', asChild = false, className, children, ...props }: Props) {
    const interactive = as === 'button' || asChild;
    const classes = cn(bookingCardClass, interactive ? cn('hover:border-accent cursor-pointer', focusVisibleClass) : null, className);

    if (asChild) {
        return (
            <Slot className={classes} {...props}>
                {children}
            </Slot>
        );
    }

    if (as === 'button') {
        return (
            <button type="button" className={classes} {...(props as ButtonHTMLAttributes<HTMLButtonElement>)}>
                {children}
            </button>
        );
    }

    return (
        <div className={classes} {...(props as HTMLAttributes<HTMLDivElement>)}>
            {children}
        </div>
    );
}

export function BookingList({ children, className }: { children: ReactNode; className?: string }) {
    return (
        <div className={cn('mt-2 grid min-h-0 w-full flex-1 content-start gap-[0.5rem] overflow-y-auto', phoneListGapClass, className)}>
            {children}
        </div>
    );
}

export function BookingCardRow({ children, className }: { children: ReactNode; className?: string }) {
    return <span className={cn('flex min-w-0 items-start justify-between gap-[0.55rem] md:gap-[0.4rem]', className)}>{children}</span>;
}

export function BookingCardActions({ children, className }: { children: ReactNode; className?: string }) {
    return <span className={cn('flex shrink-0 flex-col items-stretch gap-[0.35rem] md:gap-[0.2rem]', className)}>{children}</span>;
}

export function BookingCardFields({ appointment, className }: { appointment: AppointmentRecord; className?: string }) {
    const roles = usePage<SharedData>().props.auth.user?.roles ?? [];
    const showProfessional = canSeeAppointmentProfessional(roles);
    const showPatient = canSeeAppointmentPatient(roles);

    return (
        /* Spans, not <dl>: these cards are often <button>s, which only allow phrasing content. */
        <span className={cn('m-0 grid min-w-0 gap-[0.1rem] text-left text-sm', className)}>
            <BookingCardField label="Fecha" value={shortDateLabel(appointment.starts_at)} />
            <BookingCardField label="Hora" value={`${wallTime(appointment.starts_at)} — ${wallTime(appointment.ends_at)}`} mono />
            {showProfessional ? <BookingCardField label="Profesional" value={appointment.professional?.display_name} /> : null}
            <BookingCardField label="Especialidad" value={appointment.specialty?.name} />
            {showPatient ? <BookingCardField label="Paciente" value={appointment.patient?.name} /> : null}
        </span>
    );
}

/** d101: la misma ficha que `BookingCardFields`, para una cirugía programada del paciente. */
export function SurgeryCardFields({ surgery, className }: { surgery: SurgeryRecord & { starts_at: string; ends_at: string }; className?: string }) {
    return (
        <span className={cn('m-0 grid min-w-0 gap-[0.1rem] text-left text-sm', className)}>
            <BookingCardField label="Cirugía" value={shortDateLabel(surgery.starts_at)} />
            <BookingCardField label="Hora" value={`${wallTime(surgery.starts_at)} — ${wallTime(surgery.ends_at)}`} mono />
            <BookingCardField label="Profesional" value={surgery.professional?.display_name} />
        </span>
    );
}

function BookingCardField({ label, value, mono = false }: { label: string; value?: string; mono?: boolean }) {
    return (
        <span className="block min-w-0 truncate">
            <span className="text-ink-2">{label}: </span>
            <span className={cn('text-ink', mono && 'font-mono')}>{value ?? ''}</span>
        </span>
    );
}
