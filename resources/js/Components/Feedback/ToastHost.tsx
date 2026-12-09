import { router, usePage } from '@inertiajs/react';
import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toastHostClass } from '@/lib/mobile-chrome';
import type { SharedData, ToastVariant } from '@/types';

type Toast = { id: number; message: string; variant: ToastVariant };

function messagesOf(value: unknown): string[] {
    return (Array.isArray(value) ? value : [value]).filter((item): item is string => typeof item === 'string' && item !== '');
}

/** A field on screen already shows its own error (`Field` + aria-invalid): the toast must not repeat it. */
function shownInline(key: string): boolean {
    if (typeof document === 'undefined') {
        return false;
    }

    const escaped = CSS.escape(key);
    const field = document.querySelector<HTMLElement>(`[name="${escaped}"],[name="${escaped}[]"],#${escaped}`);

    return Boolean(field && field.getClientRects().length > 0);
}

/** Errors with no visible field go to the toast; inline ones only get a short pointer to them. */
function toastForErrors(errors: SharedData['errors']): string {
    if (!errors) {
        return '';
    }

    const entries = Object.entries(errors);
    const loose = entries.filter(([key]) => !shownInline(key)).flatMap(([, value]) => messagesOf(value));

    if (loose.length > 0) {
        return loose.join(' ');
    }

    return entries.length > 0 ? 'Revisá los campos marcados.' : '';
}

export default function ToastHost() {
    const { flash, errors } = usePage<SharedData>().props;
    const [toasts, setToasts] = useState<Toast[]>([]);
    const nextId = useRef(1);

    const push = (message: string, variant: ToastVariant) => {
        const trimmed = message.trim();
        if (!trimmed) {
            return;
        }

        const id = nextId.current++;
        setToasts((current) => {
            if (current.some((toast) => toast.message === trimmed)) {
                return current;
            }

            return [...current, { id, message: trimmed, variant }];
        });
        window.setTimeout(() => {
            setToasts((current) => current.filter((toast) => toast.id !== id));
        }, variant === 'warn' ? 6000 : 3400);
    };

    useEffect(() => {
        if (flash.toast?.message) {
            push(flash.toast.message, flash.toast.variant ?? 'info');
            return;
        }

        const message = toastForErrors(errors);
        if (message) {
            push(message, 'warn');
        }
    }, [flash.toast, errors]);

    useEffect(() => {
        const offException = router.on('exception', (event) => {
            const exception = event.detail.exception;
            const message = exception instanceof Error ? exception.message : String(exception ?? 'Error de red.');
            push(message || 'Error de red.', 'warn');
        });
        const offInvalid = router.on('invalid', (event) => {
            const status = event.detail.response?.status;
            if (!status || status === 403 || status === 404) {
                return;
            }
            push(`El servidor rechazó el pedido (${status}).`, 'warn');
        });

        return () => {
            offException();
            offInvalid();
        };
    }, []);

    const dismiss = (id: number) => setToasts((current) => current.filter((toast) => toast.id !== id));

    /* Always mounted (a live region added together with its text is often not announced) and portaled
       to <body> so an open dialog, which makes #app inert, does not silence it. */
    const host = (
        <div className={toastHostClass} aria-live="polite" aria-relevant="additions">
            {toasts.map((toast) => (
                <div
                    key={toast.id}
                    className={
                        toast.variant === 'ok'
                            ? 'w-full animate-toast-in rounded-lg bg-accent px-4 py-3 text-sm font-medium leading-[1.35] text-accent-ink shadow-lg'
                            : toast.variant === 'warn'
                              ? 'w-full animate-toast-in rounded-lg bg-danger px-4 py-3 text-sm font-medium leading-[1.35] text-white shadow-lg'
                              : 'w-full animate-toast-in rounded-lg bg-ink px-4 py-3 text-sm font-medium leading-[1.35] text-accent-ink shadow-lg'
                    }
                    role={toast.variant === 'warn' ? 'alert' : 'status'}
                >
                    <div className="flex items-start gap-[0.5rem]">
                        <span className="min-w-0 flex-1 py-[0.1rem]">{toast.message}</span>
                        <button
                            type="button"
                            className="-my-[0.35rem] -mr-[0.5rem] grid size-8 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-current opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-current"
                            aria-label="Cerrar aviso"
                            onClick={() => dismiss(toast.id)}
                        >
                            <X className="size-4" aria-hidden strokeWidth={2} />
                        </button>
                    </div>
                </div>
            ))}
        </div>
    );

    return typeof document === 'undefined' ? host : createPortal(host, document.body);
}
