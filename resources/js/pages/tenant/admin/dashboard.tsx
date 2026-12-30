import { Head, Link, usePage } from '@inertiajs/react';
import {
    AlarmClock,
    AlertTriangle,
    ArrowRight,
    BellRing,
    Building2,
    CalendarDays,
    ChartColumn,
    ChartPie,
    CheckCircle2,
    FilePlus2,
    Heart,
    Inbox,
    ListChecks,
    PartyPopper,
    Timer,
    TrendingDown,
    TrendingUp,
} from 'lucide-react';
import { BarList, MonthlyTrendChart } from '@/components/pqrs/charts';
import { DueDate, DueLight } from '@/components/pqrs/due-date';
import { SectionTitle } from '@/components/pqrs/section-title';
import { StatCard } from '@/components/pqrs/stat-card';
import { StatusBadge } from '@/components/pqrs/status-badge';
import { TypeIcon } from '@/components/pqrs/type-icon';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { formatNumber } from '@/lib/format';
import admin from '@/routes/tenant/admin';
import type { PqrsListItem, PqrsStatus } from '@/types';

/** monthlyTrend, bySede y urgent llegan vacíos (null) para los agentes. */
type Props = {
    stats: {
        total: number;
        open: number;
        overdue: number;
        due_soon: number;
        this_month: number;
        previous_month: number;
        compliments_this_month: number;
        on_time_rate: number | null;
        avg_response_days: number | null;
    };
    monthlyTrend:
        | {
              month: string;
              total: number;
              complaints: number;
              compliments: number;
              other: number;
          }[]
        | null;
    byType: { key: string; label: string; total: number }[];
    byStatus: { key: PqrsStatus; label: string; total: number }[];
    bySede:
        | {
              id: number | null;
              name: string;
              total: number;
              open: number;
              overdue: number;
          }[]
        | null;
    urgent: PqrsListItem[] | null;
};

export default function TenantDashboard({
    stats,
    byType,
    byStatus,
    bySede,
    urgent,
    monthlyTrend,
}: Props) {
    const { auth } = usePage().props;
    const pending = stats.overdue + stats.due_soon;
    const monthChange = stats.this_month - stats.previous_month;
    const monthChangePercent =
        stats.previous_month > 0
            ? Math.round((monthChange / stats.previous_month) * 100)
            : null;

    const typeAndStatus = (
        <>
            <Card>
                <CardHeader>
                    <SectionTitle
                        icon={ChartPie}
                        title="Por tipo"
                        description="Histórico total"
                    />
                </CardHeader>
                <CardContent>
                    <BarList
                        data={byType
                            .map((t) => ({
                                label: t.label,
                                value: t.total,
                            }))
                            .sort((a, b) => b.value - a.value)}
                    />
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <SectionTitle icon={ListChecks} title="Por estado" />
                </CardHeader>
                <CardContent>
                    <ul className="space-y-2">
                        {byStatus.map((s) => (
                            <li key={s.key}>
                                <Link
                                    href={admin.pqrs.index({
                                        query: { status: s.key },
                                    })}
                                    className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-muted"
                                >
                                    <StatusBadge
                                        status={s.key}
                                        label={s.label}
                                    />
                                    <span className="text-sm font-medium tabular-nums">
                                        {formatNumber(s.total)}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </CardContent>
            </Card>
        </>
    );

    return (
        <>
            <Head title="Resumen" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <section className="panel-hero relative overflow-hidden rounded-2xl p-6 md:p-8">
                    <HeroArt />
                    <div className="relative max-w-xl space-y-2">
                        <p className="flex items-center gap-2 text-sm font-medium opacity-90">
                            <CalendarDays className="size-4" />
                            {today()}
                        </p>
                        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
                            Hola, {auth.user.name}
                        </h1>
                        <p className="opacity-95">
                            {pending > 0
                                ? `Tienes ${formatNumber(pending)} ${pending === 1 ? 'solicitud vencida o por vencer' : 'solicitudes vencidas o por vencer'}. Empieza por ${pending === 1 ? 'esa' : 'esas'}.`
                                : stats.open > 0
                                  ? `Todo va en plazo. ${stats.open === 1 ? 'Hay 1 solicitud abierta' : `Hay ${formatNumber(stats.open)} solicitudes abiertas`}.`
                                  : 'No hay solicitudes pendientes.'}
                        </p>
                        <div className="flex flex-wrap gap-2 pt-3">
                            <Button
                                asChild
                                className="h-11 rounded-xl bg-white px-5 font-bold text-zinc-900 hover:bg-white/90"
                            >
                                <Link href={admin.pqrs.index()}>
                                    <Inbox />
                                    Ver solicitudes
                                </Link>
                            </Button>
                            {auth.can_register_pqrs && (
                                <Button
                                    asChild
                                    variant="outline"
                                    className="h-11 rounded-xl border-current bg-transparent px-5 font-bold text-current hover:bg-white/15 hover:text-current dark:bg-transparent"
                                >
                                    <Link href={admin.pqrs.create()}>
                                        <FilePlus2 />
                                        Registrar PQRSF
                                    </Link>
                                </Button>
                            )}
                        </div>
                    </div>
                </section>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard
                        label="Abiertas"
                        value={formatNumber(stats.open)}
                        hint="Radicadas o en trámite"
                        icon={Inbox}
                        tone="brand"
                    />
                    <StatCard
                        label="Por vencer"
                        value={formatNumber(stats.due_soon)}
                        hint="Requieren atención prioritaria"
                        icon={AlarmClock}
                        tone="warning"
                    />
                    <StatCard
                        label="Vencidas"
                        value={formatNumber(stats.overdue)}
                        hint="Fuera del plazo legal"
                        icon={AlertTriangle}
                        tone={stats.overdue > 0 ? 'danger' : 'success'}
                    />
                    <StatCard
                        label="Respondidas a tiempo"
                        value={
                            stats.on_time_rate === null
                                ? '—'
                                : `${stats.on_time_rate}%`
                        }
                        hint={
                            stats.avg_response_days === null
                                ? 'Aún sin respuestas'
                                : `Promedio de respuesta: ${stats.avg_response_days} días`
                        }
                        icon={
                            stats.on_time_rate === null ? Timer : CheckCircle2
                        }
                        tone="success"
                    />
                </div>

                <div className="grid gap-4 lg:grid-cols-3">
                    {monthlyTrend && (
                        <Card className="lg:col-span-2">
                            <CardHeader>
                                <SectionTitle
                                    icon={ChartColumn}
                                    title="Comportamiento de las PQRSF"
                                    description="Recibidas por mes en el último año: quejas y reclamos, felicitaciones y otras."
                                />
                            </CardHeader>
                            <CardContent>
                                <MonthlyTrendChart data={monthlyTrend} />
                            </CardContent>
                        </Card>
                    )}

                    <Card>
                        <CardHeader>
                            <SectionTitle
                                icon={CalendarDays}
                                title="Este mes"
                                description="Frente al mes anterior"
                            />
                        </CardHeader>
                        <CardContent className="space-y-5">
                            <div>
                                <p className="text-sm text-muted-foreground">
                                    PQRSF recibidas
                                </p>
                                <p className="mt-1 text-3xl font-semibold tabular-nums">
                                    {formatNumber(stats.this_month)}
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    {stats.previous_month === 0 ? (
                                        'Sin solicitudes el mes anterior'
                                    ) : (
                                        <>
                                            {monthChange > 0 && (
                                                <TrendingUp className="mr-1 inline size-3.5" />
                                            )}
                                            {monthChange < 0 && (
                                                <TrendingDown className="mr-1 inline size-3.5" />
                                            )}
                                            {monthChange > 0 ? '+' : ''}
                                            {formatNumber(monthChange)}
                                            {monthChangePercent !== null
                                                ? ` (${monthChangePercent > 0 ? '+' : ''}${monthChangePercent} %)`
                                                : ''}
                                            {' frente al mes anterior'}
                                        </>
                                    )}
                                </p>
                            </div>
                            <div className="border-t pt-4">
                                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Heart className="size-4 text-emerald-600 dark:text-emerald-400" />
                                    Felicitaciones recibidas
                                </p>
                                <p className="mt-1 text-2xl font-semibold tabular-nums">
                                    {formatNumber(stats.compliments_this_month)}
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Incluidas en el total mensual
                                </p>
                            </div>
                        </CardContent>
                    </Card>

                    {!urgent && typeAndStatus}
                </div>

                {urgent && (
                    <div className="grid gap-4 lg:grid-cols-3">
                        <Card className="gap-0 py-0 lg:col-span-2">
                            <CardHeader className="flex flex-row items-center justify-between border-b py-5">
                                <div>
                                    <SectionTitle
                                        icon={BellRing}
                                        title="Requieren atención"
                                        description="Abiertas, por fecha de vencimiento"
                                    />
                                </div>
                                <Button variant="ghost" size="sm" asChild>
                                    <Link
                                        href={admin.pqrs.index({
                                            query: { overdue: 1 },
                                        })}
                                    >
                                        Vencidas
                                        <ArrowRight />
                                    </Link>
                                </Button>
                            </CardHeader>
                            {urgent.length === 0 ? (
                                <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
                                    <span className="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                        <PartyPopper className="size-7" />
                                    </span>
                                    <p className="font-bold">¡Todo al día!</p>
                                    <p className="text-sm text-muted-foreground">
                                        No hay solicitudes abiertas.
                                    </p>
                                </div>
                            ) : (
                                <ul className="divide-y">
                                    {urgent.map((p) => (
                                        <li key={p.id}>
                                            <Link
                                                href={admin.pqrs.show(
                                                    p.radicado,
                                                )}
                                                className="flex items-center gap-4 px-6 py-3 transition-colors hover:bg-muted/40"
                                            >
                                                <span className="relative">
                                                    <TypeIcon type={p.type} />
                                                    <DueLight
                                                        pqrs={p}
                                                        className="absolute -top-1 -right-1 ring-2 ring-card"
                                                    />
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <p className="font-mono text-xs text-muted-foreground">
                                                        {p.radicado} ·{' '}
                                                        {p.type_label}
                                                    </p>
                                                    <p className="truncate text-sm font-medium">
                                                        {p.subject}
                                                    </p>
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {p.requester_name}
                                                    </p>
                                                </div>
                                                <StatusBadge
                                                    status={p.status}
                                                    label={p.status_label}
                                                    className="hidden sm:inline-flex"
                                                />
                                                <DueDate
                                                    dueAt={p.due_at}
                                                    overdue={p.is_overdue}
                                                    open
                                                    className="w-32 text-right text-sm"
                                                />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </Card>

                        <div className="grid content-start gap-4">
                            {typeAndStatus}
                        </div>
                    </div>
                )}

                {bySede && bySede.length > 0 && (
                    <Card className="gap-0 py-0">
                        <CardHeader className="py-4">
                            <SectionTitle
                                icon={Building2}
                                title="Por sede"
                                description="Solo las sedes que puedes ver."
                            />
                        </CardHeader>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-left text-xs text-muted-foreground uppercase">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">
                                            Sede
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Abiertas
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Vencidas
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Total
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {bySede.map((s) => (
                                        <tr key={s.id ?? 'none'}>
                                            <td className="px-4 py-3">
                                                <Link
                                                    href={admin.pqrs.index({
                                                        query: {
                                                            sede:
                                                                s.id ?? 'none',
                                                        },
                                                    })}
                                                    className="font-medium hover:underline"
                                                >
                                                    {s.name}
                                                </Link>
                                            </td>
                                            <td className="px-4 py-3 tabular-nums">
                                                {formatNumber(s.open)}
                                            </td>
                                            <td
                                                className={
                                                    s.overdue > 0
                                                        ? 'px-4 py-3 font-medium text-red-600 tabular-nums'
                                                        : 'px-4 py-3 tabular-nums'
                                                }
                                            >
                                                {formatNumber(s.overdue)}
                                            </td>
                                            <td className="px-4 py-3 tabular-nums">
                                                {formatNumber(s.total)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                )}
            </div>
        </>
    );
}

/** «Martes, 29 de diciembre». */
function today(): string {
    const text = new Intl.DateTimeFormat('es-CO', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    }).format(new Date());

    return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Corazón con pulso, a la derecha de la bienvenida (solo adorno). */
function HeroArt() {
    return (
        <svg
            viewBox="0 0 360 200"
            aria-hidden="true"
            fill="none"
            stroke="white"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="pointer-events-none absolute inset-y-0 right-0 hidden h-full lg:block"
        >
            <circle
                cx="250"
                cy="100"
                r="92"
                fill="white"
                fillOpacity=".12"
                stroke="none"
            />
            <circle
                cx="250"
                cy="100"
                r="66"
                fill="white"
                fillOpacity=".16"
                stroke="none"
            />
            <path
                d="M250 142s-42-25-42-54a23 23 0 0 1 42-13 23 23 0 0 1 42 13c0 29-42 54-42 54Z"
                fill="white"
                stroke="none"
            />
            <path
                d="M0 100h150M350 100h-58"
                strokeOpacity=".55"
                strokeWidth="3"
            />
            <path
                d="M214 100h18l8-17 14 34 9-17h23"
                stroke="var(--panel)"
                strokeWidth="5"
            />
        </svg>
    );
}

TenantDashboard.layout = {
    breadcrumbs: [{ title: 'Resumen', href: admin.dashboard() }],
};
