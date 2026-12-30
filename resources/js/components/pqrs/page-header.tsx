import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export function PageHeader({
    title,
    description,
    actions,
    icon: Icon,
}: {
    title: string;
    description?: ReactNode;
    actions?: ReactNode;
    /** Ícono de la página, en un recuadro con los colores del panel. */
    icon?: LucideIcon;
}) {
    return (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
                {Icon && (
                    <span
                        aria-hidden
                        className="panel-tile hidden size-13 shrink-0 items-center justify-center rounded-2xl sm:flex"
                    >
                        <Icon className="size-6" />
                    </span>
                )}
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
                        {title}
                    </h1>
                    {description && (
                        <p className="text-muted-foreground">{description}</p>
                    )}
                </div>
            </div>
            {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
    );
}
