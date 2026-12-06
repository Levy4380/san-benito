import { Btn } from '@/Components/Form/Btn';
import Hint from '@/Components/Surfaces/Hint';
import { router } from '@inertiajs/react';
import { Send } from 'lucide-react';
import { useState } from 'react';

/**
 * d88: shown in a ficha while the account has no password yet. Staff can resend the «creá tu contraseña» mail
 * (the previous link stops working). `endpoint` is `POST /patients|professionals|admins/{id}/invitation`.
 */
export default function PendingInvitation({ endpoint, email }: { endpoint: string; email?: string | null }) {
    const [sending, setSending] = useState(false);

    return (
        <div className="border-rule bg-paper-2 mb-[var(--space-sm)] grid gap-[var(--space-xs)] rounded-lg border p-[var(--space-sm)]">
            <Hint>
                Pendiente de contraseña: todavía no creó la suya, por eso no puede ingresar.
                {email ? ` Le enviamos el enlace a ${email}.` : ''}
            </Hint>
            <div>
                <Btn
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={sending}
                    aria-busy={sending}
                    onClick={() =>
                        router.post(
                            endpoint,
                            {},
                            { preserveScroll: true, preserveState: true, onStart: () => setSending(true), onFinish: () => setSending(false) },
                        )
                    }
                >
                    <Send className="size-[1rem] shrink-0" aria-hidden strokeWidth={2} />
                    {sending ? 'Enviando…' : 'Reenviar invitación'}
                </Btn>
            </div>
        </div>
    );
}
