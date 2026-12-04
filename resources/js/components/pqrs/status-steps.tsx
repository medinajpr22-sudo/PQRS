import { Check } from 'lucide-react';
import { useT } from '@/i18n';
import type { MessageKey } from '@/i18n';
import { cn } from '@/lib/utils';
import type { PqrsStatus } from '@/types';

// Flujo: se radica, queda en trámite y al responderla termina.
// «Respondida» es de solicitudes antiguas: cuenta como terminada.
const STEPS: { key: PqrsStatus; label: MessageKey }[] = [
    { key: 'radicada', label: 'status.radicada' },
    { key: 'en_tramite', label: 'status.en_tramite' },
    { key: 'cerrada', label: 'status.cerrada' },
];

/**
 * Línea de progreso del estado de una PQRSF (usa el color de marca --brand).
 */
export function StatusSteps({ status }: { status: PqrsStatus }) {
    const t = useT();
    const current = STEPS.findIndex(
        (s) => s.key === (status === 'respondida' ? 'cerrada' : status),
    );

    return (
        <ol className="grid grid-cols-3">
            {STEPS.map((step, i) => {
                const done = i <= current;

                return (
                    <li
                        key={step.key}
                        className="relative flex flex-col items-center gap-2 text-center"
                    >
                        {i > 0 && (
                            <span
                                aria-hidden
                                className={cn(
                                    'absolute top-4 right-1/2 h-0.5 w-full -translate-y-1/2',
                                    done ? 'bg-(--brand)' : 'bg-zinc-200',
                                )}
                            />
                        )}
                        <span
                            className={cn(
                                'relative z-10 flex size-8 items-center justify-center rounded-full border-2 text-xs font-semibold',
                                done
                                    ? 'border-(--brand) bg-(--brand) text-(--brand-fg)'
                                    : 'border-zinc-200 bg-white text-zinc-400',
                                i === current && 'ring-4 ring-(--brand-soft)',
                            )}
                        >
                            {done ? <Check className="size-4" /> : i + 1}
                        </span>
                        <span
                            className={cn(
                                'text-xs',
                                done
                                    ? 'font-medium text-zinc-900'
                                    : 'text-zinc-400',
                            )}
                        >
                            {t(step.label)}
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}
