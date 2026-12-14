import { Head, Link } from '@inertiajs/react';
import {
    AlarmClock,
    AlertTriangle,
    ArrowRight,
    CheckCircle2,
    Inbox,
    Timer,
} from 'lucide-react';
import { BarList, MonthlyTrendChart } from '@/components/pqrs/charts';
import { DueDate, DueLight } from '@/components/pqrs/due-date';
import { PageHeader } from '@/components/pqrs/page-header';
import { StatCard } from '@/components/pqrs/stat-card';
import { StatusBadge } from '@/components/pqrs/status-badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { formatNumber } from '@/lib/format';
import admin from '@/routes/tenant/admin';
import type { PqrsListItem, PqrsStatus } from '@/types';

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
    monthlyTrend: {
        month: string;
        total: number;
        complaints: number;
        compliments: number;
        other: number;
    }[];
    byType: { key: string; label: string; total: number }[];
    byStatus: { key: PqrsStatus; label: string; total: number }[];
    bySede: {
        id: number | null;
        name: string;
        total: number;
        open: number;
        overdue: number;
    }[];
    urgent: PqrsListItem[];
};

export default function TenantDashboard({
    stats,
    byType,
    byStatus,
    bySede,
    urgent,
    monthlyTrend,
}: Props) {
    const monthChange = stats.this_month - stats.previous_month;
    const monthChangePercent =
        stats.previous_month > 0
            ? Math.round((monthChange / stats.previous_month) * 100)
            : null;

    return (
        <>
            <Head title="Resumen" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Resumen"
                    description="Indicadores de gestión y evolución de las PQRSF recibidas."
                    actions={
                        <Button asChild>
                            <Link href={admin.pqrs.index()}>
                                <Inbox />
                                Ver solicitudes
                            </Link>
                        </Button>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard
                        label="Abiertas"
                        value={formatNumber(stats.open)}
                        hint="Radicadas o en trámite"
                        icon={Inbox}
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
                    <Card className="lg:col-span-2">
                        <CardHeader>
                            <CardTitle>Comportamiento de las PQRSF</CardTitle>
                            <CardDescription>
                                Solicitudes recibidas por mes durante el último
                                año. Compara quejas y reclamos, felicitaciones y
                                otras solicitudes.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <MonthlyTrendChart data={monthlyTrend} />
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Este mes</CardTitle>
                            <CardDescription>
                                Frente al mes anterior
                            </CardDescription>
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
                                <p className="text-sm text-muted-foreground">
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
                </div>

                <div className="grid gap-4 lg:grid-cols-3">
                    <Card className="gap-0 py-0 lg:col-span-2">
                        <CardHeader className="flex flex-row items-center justify-between border-b py-5">
                            <div className="space-y-1.5">
                                <CardTitle>Requieren atención</CardTitle>
                                <CardDescription>
                                    Solicitudes abiertas ordenadas por fecha de
                                    vencimiento
                                </CardDescription>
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
                            <p className="px-6 py-12 text-center text-sm text-muted-foreground">
                                ¡Todo al día! No hay solicitudes abiertas.
                            </p>
                        ) : (
                            <ul className="divide-y">
                                {urgent.map((p) => (
                                    <li key={p.id}>
                                        <Link
                                            href={admin.pqrs.show(p.radicado)}
                                            className="flex items-center gap-4 px-6 py-3 transition-colors hover:bg-muted/40"
                                        >
                                            <DueLight pqrs={p} />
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
                        <Card>
                            <CardHeader>
                                <CardTitle>Por tipo</CardTitle>
                                <CardDescription>
                                    Histórico total
                                </CardDescription>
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
                                <CardTitle>Por estado</CardTitle>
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
                    </div>
                </div>

                {bySede.length > 0 && (
                    <Card className="gap-0 py-0">
                        <CardHeader className="py-4">
                            <CardTitle>Por sede</CardTitle>
                            <CardDescription>
                                Solo las sedes que puedes ver.
                            </CardDescription>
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

TenantDashboard.layout = {
    breadcrumbs: [{ title: 'Resumen', href: admin.dashboard() }],
};
