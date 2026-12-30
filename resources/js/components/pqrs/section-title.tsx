import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { CardDescription, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/** Título de una tarjeta con su ícono. */
export function SectionTitle({
    icon: Icon,
    title,
    description,
    className,
}: {
    icon: LucideIcon;
    title: ReactNode;
    description?: ReactNode;
    className?: string;
}) {
    return (
        <div className={cn('flex items-center gap-3', className)}>
            <span
                aria-hidden
                className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-(--panel-tint) text-(--panel-ink)"
            >
                <Icon className="size-4.5" />
            </span>
            <div className="min-w-0 space-y-1">
                <CardTitle className="leading-tight">{title}</CardTitle>
                {description && (
                    <CardDescription className="leading-snug">
                        {description}
                    </CardDescription>
                )}
            </div>
        </div>
    );
}
