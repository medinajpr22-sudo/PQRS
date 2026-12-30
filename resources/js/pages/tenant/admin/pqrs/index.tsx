import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    BellRing,
    CircleCheck,
    Download,
    FilePlus2,
    Files,
    Inbox,
    Search,
    UserCheck,
    UserX,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { DueDate, DueLight, DueLightLegend } from '@/components/pqrs/due-date';
import { EmptyState } from '@/components/pqrs/empty-state';
import { PageHeader } from '@/components/pqrs/page-header';
import { Pagination } from '@/components/pqrs/pagination';
import { StatCard } from '@/components/pqrs/stat-card';
import {
    OverdueBadge,
    RiskBadge,
    StatusBadge,
} from '@/components/pqrs/status-badge';
import { ChannelIcon, TypeIcon } from '@/components/pqrs/type-icon';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { formatDate, formatHours, initials } from '@/lib/format';
import { filtersToQuery, hasActiveFilters } from '@/lib/pqrs-filters';
import admin from '@/routes/tenant/admin';
import type {
    Option,
    Paginated,
    PqrsFilterValues,
    PqrsListItem,
    StaffOption,
} from '@/types';

type Props = {
    pqrs: Paginated<PqrsListItem>;
    filters: PqrsFilterValues;
    statuses: Option[];
    types: Option[];
    staff: StaffOption[];
    sedes: Option[];
    counts: { all: number; mine: number; none: number };
    /** Canales de presentación (portal, buzón, correo, escrito). */
    channels?: Option[];
    /** Niveles de riesgo de los reclamos (vacío si la empresa no los usa). */
    riskLevels?: Option[];
    /** Abiertas en plazo, por vencer y vencidas (semáforo). */
    dueCounts?: Record<'on_time' | 'due_soon' | 'overdue', number>;
    canExport: boolean;
    /** Puede registrar PQRSF que llegan por buzón, correo o escrito. */
    canRegister?: boolean;
};

/** Semáforo: abiertas en plazo, por vencer y vencidas. */
const DUE_CARDS = [
    {
        value: 'on_time',
        label: 'En plazo',
        icon: CircleCheck,
        tone: 'success',
    },
    {
        value: 'due_soon',
        label: 'Por vencer',
        icon: BellRing,
        tone: 'warning',
    },
    {
        value: 'overdue',
        label: 'Vencidas',
        icon: AlertTriangle,
        tone: 'danger',
    },
] as const;

export default function PqrsIndex({
    pqrs,
    filters,
    statuses,
    types,
    staff,
    sedes,
    counts,
    channels = [],
    riskLevels = [],
    dueCounts,
    canExport,
    canRegister = false,
}: Props) {
    const isMine = filters.assigned === 'me';
    const [search, setSearch] = useState(filters.search);

    const apply = (next: Partial<PqrsFilterValues>) => {
        router.get(
            admin.pqrs.index.url({
                query: filtersToQuery({ ...filters, search, ...next }),
            }),
            {},
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
    };

    const hasFilters = hasActiveFilters(filters);
    const due = filters.due || (filters.overdue ? 'overdue' : '');

    return (
        <>
            <Head title={isMine ? 'Mis PQRSF' : 'Solicitudes PQRSF'} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    icon={isMine ? UserCheck : Inbox}
                    title={isMine ? 'Mis PQRSF' : 'Solicitudes PQRSF'}
                    description={
                        isMine
                            ? 'Solicitudes de las que eres responsable.'
                            : 'Busca, filtra y gestiona las solicitudes radicadas.'
                    }
                    actions={
                        <div className="flex flex-wrap gap-2">
                            {canRegister && (
                                <Button
                                    asChild
                                    className="h-11 rounded-xl px-5 font-bold shadow-sm"
                                >
                                    <Link href={admin.pqrs.create()}>
                                        <FilePlus2 />
                                        Registrar PQRSF
                                    </Link>
                                </Button>
                            )}
                            {canExport && (
                                <Button
                                    asChild
                                    variant="outline"
                                    className="h-11 rounded-xl bg-card px-5 font-bold"
                                >
                                    {/* Descarga lo que se ve: con los mismos filtros. */}
                                    <a
                                        href={admin.pqrs.export.url({
                                            query: filtersToQuery(filters),
                                        })}
                                    >
                                        <Download />
                                        Descargar Excel
                                    </a>
                                </Button>
                            )}
                        </div>
                    }
                />

                {/* Las cifras también filtran: un clic muestra solo esas. */}
                <div
                    role="group"
                    aria-label="Filtros rápidos"
                    className="grid grid-cols-2 gap-3 md:grid-cols-3 min-[1400px]:grid-cols-6"
                >
                    <StatCard
                        label="Todas"
                        value={counts.all}
                        icon={Files}
                        active={!filters.assigned && !due}
                        onClick={() =>
                            apply({ assigned: '', due: '', overdue: false })
                        }
                    />
                    <StatCard
                        label="Mis PQRSF"
                        value={counts.mine}
                        icon={UserCheck}
                        tone="brand"
                        active={isMine}
                        onClick={() => apply({ assigned: isMine ? '' : 'me' })}
                    />
                    <StatCard
                        label="Sin responsable"
                        value={counts.none}
                        icon={UserX}
                        active={filters.assigned === 'none'}
                        onClick={() =>
                            apply({
                                assigned:
                                    filters.assigned === 'none' ? '' : 'none',
                            })
                        }
                    />
                    {dueCounts &&
                        DUE_CARDS.map((card) => (
                            <StatCard
                                key={card.value}
                                label={card.label}
                                value={dueCounts[card.value]}
                                icon={card.icon}
                                tone={card.tone}
                                active={due === card.value}
                                onClick={() =>
                                    apply({
                                        due:
                                            due === card.value
                                                ? ''
                                                : card.value,
                                        overdue: false,
                                    })
                                }
                            />
                        ))}
                </div>

                <Card className="gap-0 py-0">
                    <div className="grid gap-3 border-b p-4">
                        <form
                            className="relative"
                            role="search"
                            onSubmit={(e) => {
                                e.preventDefault();
                                apply({ search });
                            }}
                        >
                            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Buscar por radicado, nombre, correo, documento o asunto…"
                                className="h-11 rounded-xl pl-10"
                            />
                        </form>
                        <div className="grid grid-cols-2 items-center gap-3 max-sm:[&>*]:w-full sm:flex sm:flex-wrap [&_button]:rounded-lg [&_select]:rounded-lg">
                            <NativeSelect
                                aria-label="Estado"
                                value={filters.status ?? ''}
                                onChange={(e) =>
                                    apply({ status: e.target.value })
                                }
                                className="w-40"
                            >
                                <option value="">Todos los estados</option>
                                {statuses.map((s) => (
                                    <option key={s.value} value={s.value}>
                                        {s.label}
                                    </option>
                                ))}
                            </NativeSelect>
                            <NativeSelect
                                aria-label="Clasificación"
                                value={filters.type ?? ''}
                                onChange={(e) =>
                                    apply({
                                        type: e.target.value,
                                        risk:
                                            e.target.value === 'reclamo'
                                                ? filters.risk
                                                : '',
                                    })
                                }
                                className="w-44"
                            >
                                <option value="">
                                    Todas las clasificaciones
                                </option>
                                {types.map((t) => (
                                    <option key={t.value} value={t.value}>
                                        {t.label}
                                    </option>
                                ))}
                            </NativeSelect>
                            {riskLevels.length > 0 &&
                                (filters.type === 'reclamo' ||
                                    !!filters.risk) && (
                                    <NativeSelect
                                        aria-label="Nivel de riesgo"
                                        value={filters.risk ?? ''}
                                        onChange={(e) =>
                                            apply({
                                                risk: e.target.value,
                                                type: 'reclamo',
                                            })
                                        }
                                        className="w-40"
                                    >
                                        <option value="">Todo riesgo</option>
                                        {riskLevels.map((r) => (
                                            <option
                                                key={r.value}
                                                value={r.value}
                                            >
                                                {r.label}
                                            </option>
                                        ))}
                                    </NativeSelect>
                                )}
                            {channels.length > 0 && (
                                <NativeSelect
                                    aria-label="Canal"
                                    value={filters.channel ?? ''}
                                    onChange={(e) =>
                                        apply({ channel: e.target.value })
                                    }
                                    className="w-44"
                                >
                                    <option value="">Todos los canales</option>
                                    {channels.map((c) => (
                                        <option key={c.value} value={c.value}>
                                            {c.label}
                                        </option>
                                    ))}
                                </NativeSelect>
                            )}
                            {sedes.length > 0 && (
                                <NativeSelect
                                    aria-label="Sede"
                                    value={filters.sede ?? ''}
                                    onChange={(e) =>
                                        apply({ sede: e.target.value })
                                    }
                                    className="w-44"
                                >
                                    <option value="">
                                        {sedes.length > 1
                                            ? 'Todas mis sedes'
                                            : 'Mi sede'}
                                    </option>
                                    {sedes.map((s) => (
                                        <option key={s.value} value={s.value}>
                                            {s.label}
                                        </option>
                                    ))}
                                </NativeSelect>
                            )}
                            <NativeSelect
                                aria-label="Responsable"
                                value={filters.assigned ?? ''}
                                onChange={(e) =>
                                    apply({ assigned: e.target.value })
                                }
                                className="w-44"
                            >
                                <option value="">Todos los responsables</option>
                                <option value="me">Asignadas a mí</option>
                                <option value="none">Sin responsable</option>
                                {staff.map((s) => (
                                    <option
                                        key={s.value}
                                        value={String(s.value)}
                                    >
                                        {s.label}
                                    </option>
                                ))}
                            </NativeSelect>
                            <Input
                                type="date"
                                aria-label="Recibidas desde"
                                title="Recibidas desde"
                                value={filters.from}
                                max={filters.to || undefined}
                                onChange={(e) =>
                                    apply({ from: e.target.value })
                                }
                                className="w-38"
                            />
                            <span className="text-sm text-muted-foreground max-sm:hidden">
                                a
                            </span>
                            <Input
                                type="date"
                                aria-label="Recibidas hasta"
                                title="Recibidas hasta"
                                value={filters.to}
                                min={filters.from || undefined}
                                onChange={(e) => apply({ to: e.target.value })}
                                className="w-38"
                            />
                            {!dueCounts && (
                                <div className="flex items-center gap-2">
                                    <Checkbox
                                        id="overdue"
                                        checked={filters.overdue}
                                        onCheckedChange={(v) =>
                                            apply({ overdue: v === true })
                                        }
                                    />
                                    <Label htmlFor="overdue">
                                        Solo vencidas
                                    </Label>
                                </div>
                            )}
                            <div className="flex items-center gap-2">
                                <Checkbox
                                    id="open"
                                    checked={!!filters.open}
                                    onCheckedChange={(v) =>
                                        apply({ open: v === true })
                                    }
                                />
                                <Label htmlFor="open">Solo abiertas</Label>
                            </div>
                            {hasFilters && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                        setSearch('');
                                        router.get(admin.pqrs.index.url());
                                    }}
                                >
                                    <X />
                                    Limpiar
                                </Button>
                            )}
                        </div>
                    </div>

                    <DueLightLegend className="border-b px-4 py-2.5" />

                    {/* Ancho fijo: la tabla nunca pasa del ancho de la tarjeta (sin
                        barra lateral). Las columnas aparecen según el espacio; en
                        pantallas angostas el solicitante y el canal van bajo el
                        radicado, y el vencimiento bajo el estado. */}
                    {pqrs.data.length === 0 && (
                        <EmptyState
                            title={
                                hasFilters
                                    ? 'No hay solicitudes con estos filtros'
                                    : 'Aún no hay solicitudes'
                            }
                            text={
                                hasFilters
                                    ? 'Prueba con otros filtros o mira todas las solicitudes.'
                                    : 'Las que se radiquen en el portal o registres aquí aparecerán en esta lista.'
                            }
                        >
                            {hasFilters && (
                                <Button variant="outline" asChild>
                                    <Link href={admin.pqrs.index()}>
                                        <Files />
                                        Ver todas
                                    </Link>
                                </Button>
                            )}
                            {canRegister && (
                                <Button asChild>
                                    <Link href={admin.pqrs.create()}>
                                        <FilePlus2 />
                                        Registrar PQRSF
                                    </Link>
                                </Button>
                            )}
                        </EmptyState>
                    )}
                    <div
                        className={
                            pqrs.data.length === 0 ? 'hidden' : '@container'
                        }
                    >
                        <table className="w-full table-fixed text-sm">
                            <thead className="bg-muted/50 text-left text-xs text-muted-foreground uppercase">
                                <tr>
                                    <th className="py-3 pr-3 pl-4 font-medium @3xl:w-60">
                                        Radicado
                                    </th>
                                    <th className="hidden px-3 py-3 font-medium @3xl:table-cell">
                                        Solicitante
                                    </th>
                                    <th className="hidden w-36 px-3 py-3 font-medium @3xl:table-cell">
                                        Canal
                                    </th>
                                    <th className="w-36 px-3 py-3 font-medium">
                                        Estado
                                    </th>
                                    <th className="hidden w-36 px-3 py-3 font-medium @5xl:table-cell">
                                        Responsable
                                    </th>
                                    <th className="hidden w-36 px-3 py-3 font-medium @6xl:table-cell">
                                        Recibida
                                    </th>
                                    <th className="hidden w-24 px-3 py-3 font-medium @7xl:table-cell">
                                        Abierta
                                    </th>
                                    <th className="hidden w-36 px-3 py-3 font-medium @3xl:table-cell @7xl:w-52">
                                        Vence
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {pqrs.data.map((p) => (
                                    <tr
                                        key={p.id}
                                        className="cursor-pointer transition-colors hover:bg-muted/40"
                                        onClick={() =>
                                            router.visit(
                                                admin.pqrs.show.url(p.radicado),
                                            )
                                        }
                                    >
                                        <td className="py-3 pr-3 pl-4">
                                            <div className="flex items-start gap-3">
                                                <span className="relative">
                                                    <TypeIcon type={p.type} />
                                                    <DueLight
                                                        pqrs={p}
                                                        className="absolute -top-1 -right-1 ring-2 ring-card"
                                                    />
                                                </span>
                                                <div className="min-w-0">
                                                    <Link
                                                        href={admin.pqrs.show(
                                                            p.radicado,
                                                        )}
                                                        className="font-mono text-xs font-semibold break-words hover:underline"
                                                        onClick={(e) =>
                                                            e.stopPropagation()
                                                        }
                                                    >
                                                        {p.radicado}
                                                    </Link>
                                                    <p className="text-xs break-words text-muted-foreground">
                                                        {p.type_label}
                                                        {' · '}
                                                        {p.sede?.name ??
                                                            'Sin sede'}
                                                    </p>
                                                    <p className="truncate text-xs text-muted-foreground @3xl:hidden">
                                                        {p.requester_name}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground @3xl:hidden">
                                                        Canal:{' '}
                                                        {p.channel_label ?? '—'}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="hidden px-3 py-3 @3xl:table-cell">
                                            <div className="flex items-center gap-3">
                                                <span
                                                    aria-hidden
                                                    className="hidden size-8 shrink-0 items-center justify-center rounded-full bg-(--panel-tint) text-[11px] font-bold text-(--panel-ink) @5xl:flex"
                                                >
                                                    {initials(p.requester_name)}
                                                </span>
                                                <div className="min-w-0">
                                                    <p
                                                        className="truncate font-medium"
                                                        title={
                                                            p.requester_email ??
                                                            undefined
                                                        }
                                                    >
                                                        {p.requester_name}
                                                    </p>
                                                    <p
                                                        className="truncate text-xs text-muted-foreground"
                                                        title={p.subject}
                                                    >
                                                        {p.subject}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="hidden px-3 py-3 @3xl:table-cell">
                                            <span className="flex items-center gap-2">
                                                <ChannelIcon
                                                    channel={p.channel}
                                                    className="text-(--panel-ink)"
                                                />
                                                {p.channel_label ?? '—'}
                                            </span>
                                        </td>
                                        <td className="px-3 py-3">
                                            <div className="flex flex-col items-start gap-1">
                                                <StatusBadge
                                                    status={p.status}
                                                    label={p.status_label}
                                                />
                                                {p.is_overdue && (
                                                    <OverdueBadge />
                                                )}
                                                {p.risk_level && (
                                                    <RiskBadge
                                                        level={p.risk_level}
                                                        label={
                                                            p.risk_label ?? ''
                                                        }
                                                        className="whitespace-normal"
                                                    />
                                                )}
                                                <DueDate
                                                    dueAt={p.due_at}
                                                    overdue={p.is_overdue}
                                                    open={
                                                        p.status ===
                                                            'radicada' ||
                                                        p.status ===
                                                            'en_tramite'
                                                    }
                                                    className="text-xs @3xl:hidden"
                                                />
                                            </div>
                                        </td>
                                        <td className="hidden px-3 py-3 @5xl:table-cell">
                                            <p
                                                title={p.assignee?.name}
                                                className={
                                                    p.assignee
                                                        ? 'line-clamp-3 break-words'
                                                        : 'truncate text-muted-foreground'
                                                }
                                            >
                                                {p.assignee?.name ??
                                                    'Sin asignar'}
                                            </p>
                                        </td>
                                        <td className="hidden px-3 py-3 tabular-nums @6xl:table-cell">
                                            {formatDate(
                                                p.received_at ?? p.created_at,
                                            )}
                                        </td>
                                        <td className="hidden px-3 py-3 whitespace-nowrap tabular-nums @7xl:table-cell">
                                            {p.hours_open !== undefined && (
                                                <span
                                                    title={
                                                        p.answered_on_time ===
                                                        false
                                                            ? 'Respondida fuera del plazo'
                                                            : p.answered_on_time
                                                              ? 'Respondida dentro del plazo'
                                                              : 'Tiempo desde que se recibió'
                                                    }
                                                    className={
                                                        p.answered_on_time ===
                                                        false
                                                            ? 'text-red-600 dark:text-red-400'
                                                            : p.due_state ===
                                                                'done'
                                                              ? 'text-muted-foreground'
                                                              : ''
                                                    }
                                                >
                                                    {formatHours(p.hours_open)}
                                                </span>
                                            )}
                                        </td>
                                        <td className="hidden px-3 py-3 @3xl:table-cell">
                                            <DueDate
                                                dueAt={p.due_at}
                                                overdue={p.is_overdue}
                                                open={
                                                    p.status === 'radicada' ||
                                                    p.status === 'en_tramite'
                                                }
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <Pagination page={pqrs} noun="solicitudes" />
                </Card>
            </div>
        </>
    );
}

PqrsIndex.layout = {
    breadcrumbs: [
        { title: 'Resumen', href: admin.dashboard() },
        { title: 'Solicitudes', href: admin.pqrs.index() },
    ],
};
