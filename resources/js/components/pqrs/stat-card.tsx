import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type StatTone = 'default' | 'brand' | 'warning' | 'danger' | 'success';

const TONES: Record<StatTone, { tile: string; bar: string }> = {
    default: {
        tile: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
        bar: 'bg-zinc-300 dark:bg-zinc-600',
    },
    brand: {
        tile: 'bg-(--panel-tint) text-(--panel-ink)',
        bar: 'bg-(--panel-highlight)',
    },
    warning: {
        tile: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
        bar: 'bg-amber-400',
    },
    danger: {
        tile: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
        bar: 'bg-red-500',
    },
    success: {
        tile: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
        bar: 'bg-emerald-500',
    },
};

/** Cifra con ícono. Con onClick sirve de filtro (se marca con «active»). */
export function StatCard({
    label,
    value,
    hint,
    icon: Icon,
    tone = 'default',
    active = false,
    onClick,
}: {
    label: string;
    value: string | number;
    hint?: string;
    icon?: LucideIcon;
    tone?: StatTone;
    active?: boolean;
    onClick?: () => void;
}) {
    const look = TONES[tone];
    const Tag = onClick ? 'button' : 'div';

    return (
        <Tag
            {...(onClick && {
                type: 'button' as const,
                onClick,
                'aria-pressed': active,
            })}
            className={cn(
                'relative overflow-hidden rounded-2xl border bg-card text-left shadow-xs',
                onClick
                    ? 'cursor-pointer p-4 transition outline-none hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:hover:translate-y-0'
                    : 'p-5',
                active && 'border-primary ring-1 ring-primary',
            )}
        >
            <span
                aria-hidden
                className={cn('absolute inset-x-0 top-0 h-1', look.bar)}
            />
            <span className="flex items-center gap-3">
                {Icon && (
                    <span
                        aria-hidden
                        className={cn(
                            'flex shrink-0 items-center justify-center rounded-xl',
                            onClick ? 'size-10' : 'size-12',
                            look.tile,
                        )}
                    >
                        <Icon className={onClick ? 'size-5' : 'size-6'} />
                    </span>
                )}
                <span className="min-w-0">
                    <span className="block text-sm leading-tight font-medium text-muted-foreground">
                        {label}
                    </span>
                    <span
                        className={cn(
                            'block leading-tight font-bold tracking-tight tabular-nums',
                            onClick ? 'text-2xl' : 'text-3xl',
                        )}
                    >
                        {value}
                    </span>
                </span>
            </span>
            {hint && (
                <span className="mt-3 block text-xs text-muted-foreground">
                    {hint}
                </span>
            )}
        </Tag>
    );
}
