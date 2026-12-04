import { Link, usePage, usePoll } from '@inertiajs/react';
import { Bell, CheckCircle2, Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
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

/** Cada cuánto se refresca la campana (solo sus props, sin recargar la página). */
const REFRESH_MS = 60_000;

function readSeen(key: string): string[] {
    try {
        const raw = window.localStorage.getItem(key);
        const parsed: unknown = raw ? JSON.parse(raw) : [];

        return Array.isArray(parsed)
            ? parsed.filter((v): v is string => typeof v === 'string')
            : [];
    } catch {
        return [];
    }
}

function writeSeen(key: string, ids: string[]): void {
    try {
        window.localStorage.setItem(key, JSON.stringify(ids));
    } catch {
        // Navegador sin almacenamiento: la campana sigue funcionando sin recordar.
    }
}

/**
 * Campana del panel de la empresa.
 *
 * El número son las PQRSF abiertas asignadas al usuario que todavía no ha
 * visto: al abrir el menú se marcan como vistas y el número desaparece.
 * Vuelve a salir cuando le asignan una nueva. (Lo visto se recuerda en
 * este navegador.)
 */
export function NotificationsBell() {
    const { myOpenPqrs, myOpenPqrsIds, myOpenPqrsList, tenant, auth } =
        usePage().props;
    const total = myOpenPqrs ?? 0;
    const ids = myOpenPqrsIds ?? [];
    const items = myOpenPqrsList ?? [];

    const storageKey = `pqrs-bell-seen:${tenant?.id ?? ''}:${auth.user?.id ?? ''}`;
    const [seen, setSeen] = useState<string[]>([]);
    // Las que eran nuevas al abrir el menú (para resaltarlas mientras está abierto).
    const [newOnOpen, setNewOnOpen] = useState<string[]>([]);

    useEffect(() => {
        setSeen(readSeen(storageKey));
    }, [storageKey]);

    const unseen = ids.filter((id) => !seen.includes(id));
    const badge = unseen.length;

    usePoll(
        REFRESH_MS,
        { only: ['myOpenPqrs', 'myOpenPqrsIds', 'myOpenPqrsList'] },
        { keepAlive: false },
    );

    const onOpenChange = (open: boolean) => {
        if (!open) {
            setNewOnOpen([]);

            return;
        }

        setNewOnOpen(unseen);
        // Se guardan solo las abiertas actuales: las cerradas salen solas.
        writeSeen(storageKey, ids);
        setSeen(ids);
    };

    return (
        <DropdownMenu onOpenChange={onOpenChange}>
            <DropdownMenuTrigger
                className="relative flex size-10 items-center justify-center rounded-full border bg-background transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={
                    badge
                        ? `Tienes ${badge} PQRSF nuevas asignadas`
                        : 'Notificaciones'
                }
                title="Mis PQRSF abiertas"
            >
                <Bell className="size-4" />
                {badge > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                        {badge > 99 ? '99+' : badge}
                    </span>
                )}
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-80 rounded-xl p-0">
                <DropdownMenuLabel className="flex items-center justify-between px-4 py-3">
                    <span className="text-sm font-bold">Mis PQRSF abiertas</span>
                    <span className="text-xs text-muted-foreground">
                        {total}
                    </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="my-0" />

                {items.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-muted-foreground">
                        <CheckCircle2 className="size-6" />
                        No tienes PQRSF abiertas asignadas.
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
                                        <span className="flex items-center gap-1.5 font-mono text-xs font-bold">
                                            {newOnOpen.includes(p.radicado) && (
                                                <span
                                                    className="size-2 rounded-full bg-primary"
                                                    aria-label="Nueva"
                                                />
                                            )}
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
                        Ver todas mis PQRSF abiertas
                    </Link>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
