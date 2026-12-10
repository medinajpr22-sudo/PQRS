import {
    daysUntil,
    formatDate,
    formatDateTime,
    formatHours,
    isEndOfDay,
} from '@/lib/format';
import { cn } from '@/lib/utils';
import type { DueState, PqrsStatus } from '@/types';

/**
 * Respaldo cuando el servidor no manda el semáforo: días antes del
 * vencimiento en que una solicitud pasa a «por vencer». El servidor usa la
 * última cuarta parte del plazo, máximo 3 días (App\Support\Sla::warnAt).
 */
export const DUE_SOON_DAYS = 3;

type Light = 'on_time' | 'due_soon' | 'overdue' | 'done' | 'no_due';

const LIGHTS: Record<Light, { label: string; dot: string }> = {
    on_time: { label: 'En plazo', dot: 'bg-emerald-500' },
    due_soon: { label: 'Por vencer', dot: 'bg-amber-400' },
    overdue: { label: 'Vencida', dot: 'bg-red-600' },
    done: {
        label: 'Atendida',
        dot: 'border-2 border-zinc-300 bg-transparent dark:border-zinc-600',
    },
    no_due: { label: 'Sin plazo', dot: 'bg-zinc-300 dark:bg-zinc-600' },
};

function isOpen(status: PqrsStatus): boolean {
    return status === 'radicada' || status === 'en_tramite';
}

type LightInput = {
    status: PqrsStatus;
    due_at: string | null;
    is_overdue: boolean;
    due_state?: DueState;
};

/**
 * Color del semáforo de una solicitud. Lo decide el servidor (due_state),
 * que conoce el plazo de cada una (un reclamo vital de 24 h se pone amarillo
 * 6 h antes; una petición de 15 días, 3 días antes).
 */
export function dueLight(pqrs: LightInput): Light {
    if (pqrs.due_state) {
        return pqrs.due_state;
    }

    if (!isOpen(pqrs.status)) {
        return 'done';
    }

    if (pqrs.is_overdue) {
        return 'overdue';
    }

    const days = daysUntil(pqrs.due_at);

    if (days === null) {
        return 'no_due';
    }

    return days <= DUE_SOON_DAYS ? 'due_soon' : 'on_time';
}

/**
 * Punto del semáforo: verde a tiempo, amarillo por vencer, rojo vencida y
 * gris (hueco) si ya se atendió. El texto va para lectores de pantalla y al
 * pasar el mouse; la fecha de la columna «Vence» dice lo mismo en palabras.
 */
export function DueLight({
    pqrs,
    className,
}: {
    pqrs: LightInput;
    className?: string;
}) {
    const light = LIGHTS[dueLight(pqrs)];

    return (
        <span
            role="img"
            aria-label={`Semáforo: ${light.label}`}
            title={light.label}
            className={cn(
                'inline-block size-3 shrink-0 rounded-full',
                light.dot,
                className,
            )}
        />
    );
}

/**
 * Leyenda del semáforo, encima de la lista.
 */
export function DueLightLegend({ className }: { className?: string }) {
    const items: { light: Light; label: string }[] = [
        { light: 'on_time', label: 'En plazo' },
        {
            light: 'due_soon',
            label: 'Por vencer (último cuarto del plazo, máx. 3 días)',
        },
        { light: 'overdue', label: 'Vencida' },
        { light: 'done', label: 'Atendida' },
    ];

    return (
        <ul
            aria-label="Semáforo de vencimiento"
            className={cn(
                'flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground',
                className,
            )}
        >
            {items.map(({ light, label }) => (
                <li key={light} className="flex items-center gap-1.5">
                    <span
                        aria-hidden
                        className={cn(
                            'inline-block size-2.5 rounded-full',
                            LIGHTS[light].dot,
                        )}
                    />
                    {label}
                </li>
            ))}
        </ul>
    );
}

/**
 * Fecha de vencimiento con indicador de días restantes.
 */
export function DueDate({
    dueAt,
    open,
    overdue = false,
    className,
}: {
    dueAt: string | null;
    open: boolean;
    /** Lo que dice el servidor: vencida aunque falten horas para cambiar de día. */
    overdue?: boolean;
    className?: string;
}) {
    const days = daysUntil(dueAt);
    const late = overdue || (days !== null && days < 0);
    const hoursLeft =
        dueAt === null
            ? null
            : Math.floor((new Date(dueAt).getTime() - Date.now()) / 3_600_000);
    // Plazos en horas (vencen a una hora exacta, no al final del día).
    const exactTime = dueAt !== null && !isEndOfDay(dueAt);

    return (
        <div className={cn('leading-tight', className)}>
            <p className="tabular-nums">
                {exactTime ? formatDateTime(dueAt) : formatDate(dueAt)}
            </p>
            {open && hoursLeft !== null && hoursLeft >= 0 && hoursLeft < 48 && !late ? (
                <p
                    className={cn(
                        'text-xs font-medium',
                        hoursLeft < 24
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-muted-foreground',
                    )}
                >
                    Faltan {formatHours(hoursLeft)}
                </p>
            ) : open && late && hoursLeft !== null && hoursLeft > -48 ? (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                    Vencida hace {formatHours(Math.max(1, -hoursLeft))}
                </p>
            ) : null}
            {open && days !== null && (hoursLeft === null || Math.abs(hoursLeft) >= 48) && (
                <p
                    className={cn(
                        'text-xs',
                        late
                            ? 'font-medium text-red-600 dark:text-red-400'
                            : days <= DUE_SOON_DAYS
                              ? 'font-medium text-amber-600 dark:text-amber-400'
                              : 'text-muted-foreground',
                    )}
                >
                    {late
                        ? days < 0
                            ? `Vencida hace ${Math.abs(days)} día${Math.abs(days) === 1 ? '' : 's'}`
                            : 'Venció hoy'
                        : days === 0
                          ? 'Vence hoy'
                          : `Faltan ${days} día${days === 1 ? '' : 's'}`}
                </p>
            )}
        </div>
    );
}
