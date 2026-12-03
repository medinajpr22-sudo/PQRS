import { Link, usePage, usePoll } from '@inertiajs/react';
import { Bell, CheckCircle2, Clock } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import admin from '@/routes/tenant/admin';

/** Cada cuánto se refresca el contador (solo esos dos props, sin recargar la página). */
const REFRESH_MS = 60_000;

/**
 * Campana del panel de la empresa: PQRS abiertas asignadas al usuario,
 * con las más urgentes en un menú y acceso a la lista completa.
 */
export function NotificationsBell() {
    const { myOpenPqrs, myOpenPqrsList } = usePage().props;
    const count = myOpenPqrs ?? 0;
    const items = myOpenPqrsList ?? [];

    // Actualiza el número sin que el usuario tenga que recargar.
    usePoll(
        REFRESH_MS,
        { only: ['myOpenPqrs', 'myOpenPqrsList'] },
        { keepAlive: false },
    );

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                className="relative flex size-10 items-center justify-center rounded-full border bg-background transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={
                    count
                        ? `Tienes ${count} PQRS abiertas asignadas`
                        : 'Notificaciones: sin PQRS abiertas asignadas'
                }
                title="Mis PQRS abiertas"
            >
                <Bell className="size-4" />
                {count > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                        {count > 99 ? '99+' : count}
                    </span>
                )}
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-80 rounded-xl p-0">
                <DropdownMenuLabel className="flex items-center justify-between px-4 py-3">
                    <span className="text-sm font-bold">Mis PQRS abiertas</span>
                    <span className="text-xs text-muted-foreground">
                        {count}
                    </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="my-0" />

                {items.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-muted-foreground">
                        <CheckCircle2 className="size-6" />
                        No tienes PQRS abiertas asignadas.
                    </div>
                ) : (
                    <div className="max-h-80 overflow-y-auto py-1">
                        {items.map((p) => (
                            <DropdownMenuItem
                                key={p.radicado}
                                asChild
                                className="cursor-pointer rounded-none px-4 py-2.5"
                            >
                                <Link
                                    href={admin.pqrs.show(p.radicado)}
                                    className="flex flex-col items-start gap-0.5"
                                >
                                    <span className="flex w-full items-center justify-between gap-2">
                                        <span className="font-mono text-xs font-bold">
                                            {p.radicado}
                                        </span>
                                        {p.due_at && (
                                            <span
                                                className={cn(
                                                    'flex items-center gap-1 text-[11px]',
                                                    p.overdue
                                                        ? 'font-bold text-destructive'
                                                        : 'text-muted-foreground',
                                                )}
                                            >
                                                <Clock className="size-3" />
                                                {p.overdue
                                                    ? 'Vencida'
                                                    : formatDate(p.due_at)}
                                            </span>
                                        )}
                                    </span>
                                    <span className="line-clamp-1 text-sm">
                                        {p.subject}
                                    </span>
                                    <span className="line-clamp-1 text-xs text-muted-foreground">
                                        {p.requester_name}
                                    </span>
                                </Link>
                            </DropdownMenuItem>
                        ))}
                    </div>
                )}

                <DropdownMenuSeparator className="my-0" />
                <DropdownMenuItem asChild className="rounded-none px-4 py-3">
                    <Link
                        href={admin.pqrs.index({
                            query: { assigned: 'me', open: 1 },
                        })}
                        className="w-full cursor-pointer justify-center text-sm font-bold"
                    >
                        Ver todas mis PQRS abiertas
                    </Link>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
