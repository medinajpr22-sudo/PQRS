import { Head, router } from '@inertiajs/react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { BarList } from '@/components/pqrs/charts';
import { PageHeader } from '@/components/pqrs/page-header';
import { StatCard } from '@/components/pqrs/stat-card';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { formatNumber } from '@/lib/format';
import admin from '@/routes/tenant/admin';
import type { Option } from '@/types';

type Item = { label: string; value: number };

type Summary = {
    total: number;
    classifications: Item[];
    status: Item[];
    on_time: Item[];
    channels: Item[];
    sedes: {
        name: string;
        total: number;
        open: number;
        closed: number;
        on_time: number;
        late: number;
    }[];
};

const pct = (value: number, total: number) =>
    total > 0 ? `${((value / total) * 100).toFixed(1).replace('.', ',')} %` : '—';

/**
 * Informe mensual de gestión de PQRSF (formato FO-127): las mismas tablas
 * de la hoja «INFORME POR SEDE» y la descarga del Excel con el formato.
 */
type Filters = { type: string; channel: string; anonymous: string };

type FilterOptions = {
    types: Option[];
    channels: Option[];
    anonymous: Option[];
};

/** Solo los valores con algo (la URL queda limpia). */
const compact = (query: Record<string, string>) =>
    Object.fromEntries(Object.entries(query).filter(([, v]) => v !== ''));

export default function Reports({
    month,
    monthLabel,
    sede,
    sedes,
    filters,
    filterOptions,
    summary,
}: {
    month: string;
    monthLabel: string;
    sede: string;
    sedes: Option[];
    filters: Filters;
    filterOptions: FilterOptions;
    summary: Summary;
}) {
    const query = { month, sede, ...filters };

    const apply = (next: Partial<typeof query>) => {
        router.get(
            admin.reports.index.url({ query: compact({ ...query, ...next }) }),
            {},
            { preserveScroll: true, replace: true },
        );
    };

    // El Excel sale con los mismos filtros que se ven en pantalla.
    const downloadUrl = admin.reports.fo127.url({ query: compact(query) });
    const filtered =
        filters.type !== '' || filters.channel !== '' || filters.anonymous !== '';
    const answered = summary.on_time.reduce((sum, i) => sum + i.value, 0);
    const onTime = summary.on_time.find((i) => i.label === 'SI')?.value ?? 0;
    const open = summary.status.find((i) => i.label === 'ABIERTO')?.value ?? 0;

    return (
        <>
            <Head title="Informe mensual FO-127" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    icon={FileSpreadsheet}
                    title="Informe mensual"
                    description="Informe consolidado de gestión PQRS-F (FO-127): todas las PQRSF recibidas en el mes, del portal y de los demás canales."
                    actions={
                        <Button
                            asChild
                            className="h-11 rounded-xl px-5 font-bold shadow-md"
                        >
                            <a href={downloadUrl}>
                                <Download />
                                Descargar FO-127
                            </a>
                        </Button>
                    }
                />

                <Card className="py-4">
                    <CardContent className="flex flex-wrap items-end gap-4">
                        <label className="grid gap-1.5 text-sm font-medium">
                            Mes
                            <Input
                                type="month"
                                value={month}
                                onChange={(e) =>
                                    e.target.value &&
                                    apply({ month: e.target.value })
                                }
                                className="w-48"
                            />
                        </label>
                        <label className="grid gap-1.5 text-sm font-medium">
                            Tipo
                            <NativeSelect
                                value={filters.type}
                                onChange={(e) =>
                                    apply({ type: e.target.value })
                                }
                                className="w-48"
                            >
                                <option value="">Todos los tipos</option>
                                {filterOptions.types.map((o) => (
                                    <option key={o.value} value={o.value}>
                                        {o.label}
                                    </option>
                                ))}
                            </NativeSelect>
                        </label>
                        <label className="grid gap-1.5 text-sm font-medium">
                            Canal
                            <NativeSelect
                                value={filters.channel}
                                onChange={(e) =>
                                    apply({ channel: e.target.value })
                                }
                                className="w-52"
                            >
                                <option value="">Todos los canales</option>
                                {filterOptions.channels.map((o) => (
                                    <option key={o.value} value={o.value}>
                                        {o.label}
                                    </option>
                                ))}
                            </NativeSelect>
                        </label>
                        <label className="grid gap-1.5 text-sm font-medium">
                            Anónimas
                            <NativeSelect
                                value={filters.anonymous}
                                onChange={(e) =>
                                    apply({ anonymous: e.target.value })
                                }
                                className="w-56"
                            >
                                <option value="">Anónimas y con datos</option>
                                {filterOptions.anonymous.map((o) => (
                                    <option key={o.value} value={o.value}>
                                        {o.label}
                                    </option>
                                ))}
                            </NativeSelect>
                        </label>
                        {filtered && (
                            <Button
                                variant="ghost"
                                onClick={() =>
                                    apply({ type: '', channel: '', anonymous: '' })
                                }
                            >
                                Quitar filtros
                            </Button>
                        )}
                        {sedes.length > 0 && (
                            <label className="grid gap-1.5 text-sm font-medium">
                                Sede
                                <NativeSelect
                                    value={sede}
                                    onChange={(e) =>
                                        apply({ sede: e.target.value })
                                    }
                                    className="w-56"
                                >
                                    <option value="">
                                        Todas las sedes (nacional)
                                    </option>
                                    {sedes.map((s) => (
                                        <option key={s.value} value={s.value}>
                                            {s.label}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </label>
                        )}
                        <p className="flex items-center gap-2 pb-2 text-sm text-muted-foreground">
                            <FileSpreadsheet className="size-4" />
                            El Excel trae el registro consolidado y la hoja
                            «Informe por sede» con sus gráficas; en ella se
                            cambia la sede desde la lista.
                        </p>
                    </CardContent>
                </Card>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard
                        label={`Total de comentarios · ${monthLabel}`}
                        value={formatNumber(summary.total)}
                    />
                    <StatCard
                        label="Abiertas"
                        value={formatNumber(open)}
                        tone={open > 0 ? 'warning' : 'default'}
                    />
                    <StatCard
                        label="Contestadas en el tiempo establecido"
                        value={pct(onTime, answered)}
                        hint={`${formatNumber(onTime)} de ${formatNumber(answered)}`}
                        tone="success"
                    />
                    <StatCard
                        label="Sedes con PQRSF"
                        value={formatNumber(summary.sedes.length)}
                    />
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                    <SummaryCard
                        title="Tipo de comentario"
                        items={summary.classifications}
                    />
                    <SummaryCard
                        title="Estado de la PQRS-F"
                        items={summary.status}
                    />
                    <SummaryCard
                        title="PQRS-F contestadas en el tiempo establecido"
                        description="Abiertas y aún en plazo no cuentan (en el Excel: «NO REFIERE»)."
                        items={summary.on_time}
                    />
                    <SummaryCard
                        title="Canal de recepción de la PQRS-F"
                        items={summary.channels}
                    />
                </div>

                {summary.sedes.length > 1 && (
                    <Card className="gap-0 py-0">
                        <CardHeader className="border-b py-5">
                            <CardTitle>Por sede</CardTitle>
                        </CardHeader>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-left text-xs text-muted-foreground uppercase">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">
                                            Sede
                                        </th>
                                        <th className="px-4 py-3 text-right font-medium">
                                            Total
                                        </th>
                                        <th className="px-4 py-3 text-right font-medium">
                                            Abiertas
                                        </th>
                                        <th className="px-4 py-3 text-right font-medium">
                                            Cerradas
                                        </th>
                                        <th className="px-4 py-3 text-right font-medium">
                                            A tiempo
                                        </th>
                                        <th className="px-4 py-3 text-right font-medium">
                                            Fuera de tiempo
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y tabular-nums">
                                    {summary.sedes.map((s) => (
                                        <tr key={s.name}>
                                            <td className="px-4 py-2.5 font-medium">
                                                {s.name}
                                            </td>
                                            <td className="px-4 py-2.5 text-right">
                                                {s.total}
                                            </td>
                                            <td className="px-4 py-2.5 text-right">
                                                {s.open}
                                            </td>
                                            <td className="px-4 py-2.5 text-right">
                                                {s.closed}
                                            </td>
                                            <td className="px-4 py-2.5 text-right">
                                                {pct(s.on_time, s.on_time + s.late)}
                                            </td>
                                            <td
                                                className={
                                                    s.late > 0
                                                        ? 'px-4 py-2.5 text-right font-medium text-red-600 dark:text-red-400'
                                                        : 'px-4 py-2.5 text-right'
                                                }
                                            >
                                                {s.late}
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

function SummaryCard({
    title,
    description,
    items,
}: {
    title: string;
    description?: string;
    items: Item[];
}) {
    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-base">{title}</CardTitle>
                {description && (
                    <CardDescription>{description}</CardDescription>
                )}
            </CardHeader>
            <CardContent>
                <BarList data={items} emptyText="Sin PQRSF en este mes" />
            </CardContent>
        </Card>
    );
}

Reports.layout = {
    breadcrumbs: [
        { title: 'Resumen', href: admin.dashboard() },
        { title: 'Informe mensual', href: admin.reports.index() },
    ],
};
