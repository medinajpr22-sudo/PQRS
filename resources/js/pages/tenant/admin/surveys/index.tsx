import { Head, Link, router } from '@inertiajs/react';
import {
    Download,
    HeartHandshake,
    MessageSquareText,
    Pill,
    QrCode,
    Scale,
    Smile,
    ThumbsUp,
    TriangleAlert,
    Users,
} from 'lucide-react';
import { BarList } from '@/components/pqrs/charts';
import { PageHeader } from '@/components/pqrs/page-header';
import { StatCard } from '@/components/pqrs/stat-card';
import { SurveyQrCodes } from '@/components/surveys/survey-qr-codes';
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
import { formatDateTime, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import admin from '@/routes/tenant/admin';
import type {
    Option,
    SurveyCustomResult,
    SurveyKpis,
    SurveyLink,
    SurveyObservation,
    SurveySedeRanking,
} from '@/types';

type SurveyScaleResult = {
    key: string;
    label: string;
    count: number;
    options: { label: string; value: number }[];
};

type Filters = {
    from: string;
    to: string;
    sede: string;
    eps: string;
    program: string;
};

type Props = {
    filters: Filters;
    options: { sedes: Option[]; eps: string[]; programs: string[] };
    kpis: SurveyKpis;
    /** Niveles de la experiencia global (con su texto si la escala tiene textos). */
    distribution: { value: number; count: number; label?: string }[];
    /** Respuestas por opción de las demás preguntas base con escala con textos. */
    scales?: SurveyScaleResult[];
    ranking: SurveySedeRanking[];
    observations: SurveyObservation[];
    custom: SurveyCustomResult[];
    enabled: boolean;
    publicUrl: string;
    title: string;
    /** Solo el administrador cambia las preguntas y descarga el Excel. */
    canManage: boolean;
    /** Enlace y QR de las sedes del agente (vacío para el administrador). */
    links: SurveyLink[];
};

const SCALE: Record<number, string> = {
    5: 'Muy buena',
    4: 'Buena',
    3: 'Regular',
    2: 'Mala',
    1: 'Muy mala',
};

const pct = (value: number | null) =>
    value === null ? '—' : `${String(value).replace('.', ',')} %`;

const avg = (value: number | null) =>
    value === null ? '—' : `${value.toFixed(1).replace('.', ',')} / 5`;

const nps = (value: number | null) =>
    value === null ? '—' : value > 0 ? `+${value}` : String(value);

/** Color según qué tan bueno es el % de satisfacción. */
function satisfactionTone(value: number | null): 'default' | 'success' | 'warning' | 'danger' {
    if (value === null) return 'default';
    if (value >= 90) return 'success';
    if (value >= 75) return 'warning';

    return 'danger';
}

/**
 * Tablero de la encuesta de satisfacción: indicadores, ranking de sedes y
 * observaciones recientes, con filtros de fechas, sede, EPS y programa.
 */
export default function SurveyDashboard({
    filters,
    options,
    kpis,
    distribution,
    scales = [],
    ranking,
    observations,
    custom,
    enabled,
    publicUrl,
    title,
    canManage,
    links,
}: Props) {
    // Texto de cada nivel de la experiencia: el de la escala de la empresa, si tiene.
    const experienceLabel = (value: number) =>
        distribution.find((d) => d.value === value)?.label ?? SCALE[value] ?? String(value);

    const apply = (next: Partial<Filters>) => {
        const query = { ...filters, ...next };

        router.get(
            admin.surveys.index.url({
                query: Object.fromEntries(
                    Object.entries(query).filter(([, v]) => v !== ''),
                ),
            }),
            {},
            { preserveScroll: true, preserveState: true, replace: true },
        );
    };

    const exportUrl = admin.surveys.export.url({
        query: Object.fromEntries(
            Object.entries(filters).filter(([, v]) => v !== ''),
        ),
    });

    const filtered = filters.sede !== '' || filters.eps !== '' || filters.program !== '';

    return (
        <>
            <Head title="Encuestas de satisfacción" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    icon={Smile}
                    title="Encuestas de satisfacción"
                    description={
                        canManage
                            ? 'Lo que responden los pacientes en la encuesta pública (enlace o QR de cada sede).'
                            : options.sedes.length === 0
                              ? 'Aún no tienes una sede asignada.'
                              : `Lo que responden los pacientes de ${options.sedes.map((o) => o.label).join(', ')}.`
                    }
                    actions={
                        canManage && (
                        <div className="flex flex-wrap gap-2">
                            <Button variant="outline" asChild>
                                <Link href={admin.surveys.edit.url()}>
                                    <QrCode />
                                    Preguntas y QR
                                </Link>
                            </Button>
                            <Button asChild>
                                <a href={exportUrl}>
                                    <Download />
                                    Descargar Excel
                                </a>
                            </Button>
                        </div>
                        )
                    }
                />

                {!enabled && (
                    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
                        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                        <p>
                            La encuesta está <strong>apagada</strong>: el enlace{' '}
                            <span className="font-mono">{publicUrl}</span> no
                            recibe respuestas.{' '}
                            {canManage ? (
                                <>
                                    Actívala en{' '}
                                    <Link href={admin.surveys.edit.url()} className="font-medium underline">
                                        Preguntas y QR
                                    </Link>
                                    .
                                </>
                            ) : (
                                'Pídele al administrador de la empresa que la active.'
                            )}
                        </p>
                    </div>
                )}

                <Card className="py-4">
                    <CardContent className="flex flex-wrap items-end gap-4">
                        <label className="grid gap-1.5 text-sm font-medium">
                            Desde
                            <Input
                                type="date"
                                value={filters.from}
                                max={filters.to}
                                onChange={(e) => e.target.value && apply({ from: e.target.value })}
                                className="w-40"
                            />
                        </label>
                        <label className="grid gap-1.5 text-sm font-medium">
                            Hasta
                            <Input
                                type="date"
                                value={filters.to}
                                min={filters.from}
                                onChange={(e) => e.target.value && apply({ to: e.target.value })}
                                className="w-40"
                            />
                        </label>
                        {options.sedes.length > (canManage ? 0 : 1) && (
                            <FilterSelect
                                label="Sede"
                                value={filters.sede}
                                all="Todas las sedes"
                                options={options.sedes}
                                onChange={(sede) => apply({ sede })}
                            />
                        )}
                        <FilterSelect
                            label="EPS"
                            value={filters.eps}
                            all="Todas las EPS"
                            options={options.eps.map((e) => ({ value: e, label: e }))}
                            onChange={(eps) => apply({ eps })}
                        />
                        {options.programs.length > 0 && (
                            <FilterSelect
                                label="Programa"
                                value={filters.program}
                                all="Todos los programas"
                                options={options.programs.map((p) => ({ value: p, label: p }))}
                                onChange={(program) => apply({ program })}
                            />
                        )}
                        {filtered && (
                            <Button
                                variant="ghost"
                                onClick={() => apply({ sede: '', eps: '', program: '' })}
                            >
                                Quitar filtros
                            </Button>
                        )}
                    </CardContent>
                </Card>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
                    <StatCard
                        label="Encuestas respondidas"
                        value={formatNumber(kpis.total)}
                        icon={Users}
                    />
                    <StatCard
                        label="Satisfacción global"
                        value={pct(kpis.satisfaction)}
                        hint="Muy buena + Buena en la experiencia general"
                        icon={Smile}
                        tone={satisfactionTone(kpis.satisfaction)}
                    />
                    <StatCard
                        label="NPS (recomendación)"
                        value={nps(kpis.nps)}
                        hint={
                            kpis.nps === null
                                ? 'De -100 a +100'
                                : `Recomendaría ${pct(kpis.would_recommend)} · promotores ${pct(kpis.promoters)} · detractores ${pct(kpis.detractors)}`
                        }
                        icon={ThumbsUp}
                        tone={kpis.nps === null ? 'default' : kpis.nps >= 50 ? 'success' : kpis.nps >= 0 ? 'warning' : 'danger'}
                    />
                    <StatCard
                        label="Conocen derechos y deberes"
                        value={pct(kpis.rights)}
                        icon={Scale}
                    />
                    <StatCard
                        label="Humanización"
                        value={avg(kpis.humanization)}
                        hint={`Programa de humanización: ${avg(kpis.humanization_program)}`}
                        icon={HeartHandshake}
                    />
                    <StatCard
                        label="Servicio farmacéutico"
                        value={avg(kpis.pharmacy)}
                        hint="Sin contar «No aplica»"
                        icon={Pill}
                    />
                </div>

                <div className="grid gap-6 xl:grid-cols-5">
                    <Card className="xl:col-span-2">
                        <CardHeader>
                            <CardTitle className="text-base">Experiencia general</CardTitle>
                            <CardDescription>
                                Cuántos eligieron cada nivel de la escala.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <BarList
                                data={distribution.map((d) => ({
                                    label: d.label ?? SCALE[d.value] ?? String(d.value),
                                    value: d.count,
                                }))}
                                emptyText="Sin encuestas en este periodo"
                            />
                        </CardContent>
                    </Card>

                    {canManage ? (
                        <Card className="gap-0 py-0 xl:col-span-3">
                            <CardHeader className="border-b py-5">
                                <CardTitle className="text-base">Ranking de sedes por satisfacción</CardTitle>
                                <CardDescription>
                                    Con los filtros de fechas, EPS y programa.
                                </CardDescription>
                            </CardHeader>
                            {ranking.length === 0 ? (
                                <p className="py-10 text-center text-sm text-muted-foreground">
                                    Sin encuestas en este periodo
                                </p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead className="bg-muted/50 text-left text-xs text-muted-foreground uppercase">
                                            <tr>
                                                <th className="px-4 py-3 font-medium">#</th>
                                                <th className="px-4 py-3 font-medium">Sede</th>
                                                <th className="px-4 py-3 font-medium">Satisfacción</th>
                                                <th className="px-4 py-3 text-right font-medium">NPS</th>
                                                <th className="px-4 py-3 text-right font-medium">Derechos</th>
                                                <th className="px-4 py-3 text-right font-medium">Farmacia</th>
                                                <th className="px-4 py-3 text-right font-medium">Encuestas</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y tabular-nums">
                                            {ranking.map((s, i) => (
                                                <tr key={s.sede_id ?? 'none'}>
                                                    <td className="px-4 py-2.5 text-muted-foreground">{i + 1}</td>
                                                    <td className="px-4 py-2.5 font-medium">{s.name}</td>
                                                    <td className="min-w-44 px-4 py-2.5">
                                                        <div className="flex items-center gap-2">
                                                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                                                                <div
                                                                    className={cn(
                                                                        'h-full rounded-full',
                                                                        (s.satisfaction ?? 0) >= 90
                                                                            ? 'bg-emerald-500'
                                                                            : (s.satisfaction ?? 0) >= 75
                                                                              ? 'bg-amber-500'
                                                                              : 'bg-red-500',
                                                                    )}
                                                                    style={{ width: `${s.satisfaction ?? 0}%` }}
                                                                />
                                                            </div>
                                                            <span className="w-14 text-right">{pct(s.satisfaction)}</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-2.5 text-right">{nps(s.nps)}</td>
                                                    <td className="px-4 py-2.5 text-right">{pct(s.rights)}</td>
                                                    <td className="px-4 py-2.5 text-right">{avg(s.pharmacy)}</td>
                                                    <td className="px-4 py-2.5 text-right">{formatNumber(s.total)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </Card>
                    ) : (
                        <div className="xl:col-span-3">
                            <SurveyQrCodes links={links} title={title} enabled={enabled} />
                        </div>
                    )}
                </div>

                {scales.length > 0 && (
                    <div className="grid gap-6 lg:grid-cols-2">
                        {scales.map((q) => (
                            <Card key={q.key}>
                                <CardHeader>
                                    <CardTitle className="text-base">{q.label}</CardTitle>
                                    <CardDescription>
                                        {formatNumber(q.count)} respuestas por opción
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <BarList data={q.options} emptyText="Sin respuestas en este periodo" />
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}

                {custom.length > 0 && (
                    <div className="grid gap-6 lg:grid-cols-2">
                        {custom.map((q) => (
                            <CustomResult key={q.key} result={q} />
                        ))}
                    </div>
                )}

                <Card className="gap-0 py-0">
                    <CardHeader className="border-b py-5">
                        <CardTitle className="flex items-center gap-2 text-base">
                            <MessageSquareText className="size-4" />
                            Observaciones recientes
                        </CardTitle>
                        <CardDescription>
                            Las últimas {observations.length > 0 ? observations.length : ''} que dejaron los pacientes{canManage ? ' (el Excel las trae todas)' : ''}.
                        </CardDescription>
                    </CardHeader>
                    {observations.length === 0 ? (
                        <p className="py-10 text-center text-sm text-muted-foreground">
                            Nadie ha dejado observaciones en este periodo.
                        </p>
                    ) : (
                        <ul className="divide-y">
                            {observations.map((o) => (
                                <li key={o.id} className="space-y-1.5 px-5 py-4">
                                    <p className="text-sm whitespace-pre-line">{o.text}</p>
                                    <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                        <span>{formatDateTime(o.created_at)}</span>
                                        {o.sede && <span>{o.sede}</span>}
                                        {o.eps && <span>EPS {o.eps}</span>}
                                        {o.program && <span>{o.program}</span>}
                                        {o.experience !== null && (
                                            <span
                                                className={cn(
                                                    'font-medium',
                                                    o.experience >= 4
                                                        ? 'text-emerald-600'
                                                        : o.experience === 3
                                                          ? 'text-amber-600'
                                                          : 'text-red-600',
                                                )}
                                            >
                                                Experiencia: {experienceLabel(o.experience)}
                                            </span>
                                        )}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    )}
                </Card>
            </div>
        </>
    );
}

function FilterSelect({
    label,
    value,
    all,
    options,
    onChange,
}: {
    label: string;
    value: string;
    all: string;
    options: Option[];
    onChange: (value: string) => void;
}) {
    return (
        <label className="grid gap-1.5 text-sm font-medium">
            {label}
            <NativeSelect
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="w-52"
            >
                <option value="">{all}</option>
                {options.map((o) => (
                    <option key={String(o.value)} value={String(o.value)}>
                        {o.label}
                    </option>
                ))}
            </NativeSelect>
        </label>
    );
}

function CustomResult({ result }: { result: SurveyCustomResult }) {
    let body;

    switch (result.type) {
        case 'rating':
            body = (
                <div className="space-y-4">
                    <p className="text-sm">
                        <span className="text-2xl font-semibold tabular-nums">{avg(result.average ?? null)}</span>
                        <span className="ml-2 text-muted-foreground">
                            · satisfechos {pct(result.satisfaction ?? null)}
                        </span>
                    </p>
                    {result.options && <BarList data={result.options} emptyText="Sin respuestas" />}
                </div>
            );
            break;
        case 'nps':
            body = (
                <div className="space-y-4">
                    <p className="text-2xl font-semibold tabular-nums">NPS {nps(result.nps ?? null)}</p>
                    {result.options && <BarList data={result.options} emptyText="Sin respuestas" />}
                </div>
            );
            break;
        case 'yes_no':
            body = <p className="text-2xl font-semibold tabular-nums">{pct(result.yes ?? null)} <span className="text-sm font-normal text-muted-foreground">respondió «Sí»</span></p>;
            break;
        case 'choice':
            body = <BarList data={result.options ?? []} emptyText="Sin respuestas" />;
            break;
        default:
            body =
                (result.recent ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">Sin respuestas</p>
                ) : (
                    <ul className="space-y-2 text-sm">
                        {(result.recent ?? []).map((text, i) => (
                            <li key={i} className="rounded-lg bg-muted/50 px-3 py-2 whitespace-pre-line">
                                {text}
                            </li>
                        ))}
                    </ul>
                );
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-base">{result.label}</CardTitle>
                <CardDescription>
                    Pregunta propia · {formatNumber(result.count)} respuestas
                </CardDescription>
            </CardHeader>
            <CardContent>{body}</CardContent>
        </Card>
    );
}

SurveyDashboard.layout = {
    breadcrumbs: [
        { title: 'Resumen', href: admin.dashboard() },
        { title: 'Encuestas', href: admin.surveys.index() },
    ],
};
