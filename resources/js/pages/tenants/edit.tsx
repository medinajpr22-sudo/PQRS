import { Head } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpRight,
    CalendarDays,
    ClipboardList,
    Download,
    FileSpreadsheet,
    Inbox,
    Palette,
    Settings2,
    Mail,
    Smile,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { StatCard } from '@/components/pqrs/stat-card';
import { SurveyEditor } from '@/components/surveys/survey-editor';
import { CompanyMessages } from '@/components/tenants/company-messages';
import type { CompanyMessagesProps } from '@/components/tenants/company-messages';
import { SurveyQrCodes } from '@/components/surveys/survey-qr-codes';
import { TenantStatusBadge } from '@/components/pqrs/status-badge';
import { CompanyUsers } from '@/components/tenants/company-users';
import type { CompanyDirectory } from '@/components/tenants/company-users';
import { DangerZone } from '@/components/tenants/danger-zone';
import { FormBuilder } from '@/components/tenants/form-builder';
import { GeneralForm } from '@/components/tenants/general-form';
import { TenantAvatar } from '@/components/tenants/tenant-avatar';
import { ThemeEditor } from '@/components/tenants/theme-editor';
import type { FontOption } from '@/components/tenants/theme-editor';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import tenants from '@/routes/tenants';
import type {
    CatalogTemplate,
    FormSchema,
    LoginMethodOption,
    PqrsStats,
    RoleOption,
    SlaUnitOption,
    SurveyEditorProps,
    TenantSummary,
    TenantTheme,
} from '@/types';

type Props = {
    tenant: TenantSummary & {
        theme: TenantTheme;
        form_schema: FormSchema;
        stats: PqrsStats;
    };
    plans: string[];
    /** Colores que trae cada plan. */
    planColors?: Record<string, string[]>;
    fonts: FontOption[];
    locales?: { value: string; label: string }[];
    directory?: CompanyDirectory | null;
    roles?: RoleOption[];
    loginMethods?: LoginMethodOption[];
    microsoftLogin?: boolean;
    slaUnits?: SlaUnitOption[];
    riskLevels?: { value: string; label: string }[];
    catalogTemplate?: CatalogTemplate;
    /** Pestaña «Encuesta» (null si la base de la empresa no responde). */
    survey?: SurveyEditorProps | null;
    /** Pestaña «Informes»: tipos, canales y anónimas para filtrar. */
    reportFilters?: ReportFilterOptions;
    /** Pestaña «Correos y plantillas» (solo el super administrador). */
    messages?: CompanyMessagesProps;
};

type Tab =
    | 'general'
    | 'users'
    | 'design'
    | 'form'
    | 'messages'
    | 'survey'
    | 'reports';

const TABS: { key: Tab; label: string; icon: typeof Palette }[] = [
    { key: 'general', label: 'General', icon: Settings2 },
    { key: 'users', label: 'Usuarios y sedes', icon: Users },
    { key: 'design', label: 'Diseño del portal', icon: Palette },
    { key: 'form', label: 'Formulario PQRSF', icon: ClipboardList },
    { key: 'messages', label: 'Correos y plantillas', icon: Mail },
    { key: 'survey', label: 'Encuesta', icon: Smile },
    { key: 'reports', label: 'Informes', icon: FileSpreadsheet },
];

function initialTab(): Tab {
    if (typeof window === 'undefined') {
        return 'general';
    }

    const hash = window.location.hash.replace('#', '');

    return (['general', 'users', 'design', 'form', 'messages', 'survey', 'reports'] as Tab[]).includes(hash as Tab)
        ? (hash as Tab)
        : 'general';
}

export default function EditTenant({
    tenant,
    plans,
    planColors,
    fonts,
    locales = [],
    directory = null,
    roles = [],
    loginMethods = [],
    microsoftLogin = false,
    slaUnits = [],
    riskLevels = [],
    catalogTemplate,
    survey = null,
    reportFilters,
    messages,
}: Props) {
    const [tab, setTab] = useState<Tab>(initialTab);

    const selectTab = (next: Tab) => {
        setTab(next);
        window.history.replaceState(window.history.state, '', `#${next}`);
    };

    return (
        <>
            <Head title={tenant.name} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="flex items-center gap-4">
                        <TenantAvatar
                            name={tenant.name}
                            color={tenant.theme.primary_color}
                            logoUrl={tenant.theme.logo_url}
                            className="size-14 text-base"
                        />
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-2xl font-semibold tracking-tight">
                                    {tenant.name}
                                </h1>
                                <TenantStatusBadge status={tenant.status} />
                            </div>
                            <p className="text-sm text-muted-foreground">
                                <span className="font-mono">
                                    {tenant.domains[0]}
                                </span>
                                {tenant.nit && <> · NIT {tenant.nit}</>}
                                <span className="capitalize">
                                    {' '}
                                    · Plan {tenant.plan}
                                </span>
                            </p>
                        </div>
                    </div>
                    {tenant.portal_url && (
                        <div className="flex gap-2">
                            <Button variant="outline" asChild>
                                <a
                                    href={`${tenant.portal_url}/admin`}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    Panel de la empresa
                                    <ArrowUpRight />
                                </a>
                            </Button>
                            <Button asChild>
                                <a
                                    href={tenant.portal_url}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    Ver portal
                                    <ArrowUpRight />
                                </a>
                            </Button>
                        </div>
                    )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard
                        label="PQRSF totales"
                        value={formatNumber(tenant.stats.total)}
                        icon={Inbox}
                    />
                    <StatCard
                        label="Este mes"
                        value={formatNumber(tenant.stats.this_month)}
                        icon={CalendarDays}
                    />
                    <StatCard
                        label="Abiertas"
                        value={formatNumber(tenant.stats.open)}
                        icon={ClipboardList}
                        tone="warning"
                    />
                    <StatCard
                        label="Vencidas"
                        value={formatNumber(tenant.stats.overdue)}
                        icon={AlertTriangle}
                        tone={tenant.stats.overdue > 0 ? 'danger' : 'success'}
                    />
                </div>

                <div className="border-b">
                    <nav className="-mb-px flex gap-1 overflow-x-auto">
                        {TABS.map((t) => (
                            <button
                                key={t.key}
                                type="button"
                                onClick={() => selectTab(t.key)}
                                className={cn(
                                    'flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors',
                                    tab === t.key
                                        ? 'border-foreground text-foreground'
                                        : 'border-transparent text-muted-foreground hover:text-foreground',
                                )}
                            >
                                <t.icon className="size-4" />
                                {t.label}
                            </button>
                        ))}
                    </nav>
                </div>

                {tab === 'general' && (
                    <div className="max-w-4xl space-y-6">
                        <GeneralForm
                            tenant={tenant}
                            plans={plans}
                            planColors={planColors}
                            locales={locales}
                        />
                        <DangerZone tenant={tenant} />
                    </div>
                )}

                {tab === 'users' && (
                    <CompanyUsers
                        tenantId={tenant.id}
                        directory={directory}
                        roles={roles}
                        loginMethods={loginMethods}
                        microsoftLogin={microsoftLogin}
                    />
                )}

                {tab === 'design' && (
                    <ThemeEditor
                        tenantId={tenant.id}
                        tenantName={tenant.name}
                        theme={tenant.theme}
                        fonts={fonts}
                    />
                )}

                {tab === 'messages' &&
                    (messages ? (
                        <CompanyMessages
                            tenantId={tenant.id}
                            companyName={tenant.name}
                            {...messages}
                        />
                    ) : null)}

                {tab === 'reports' && (
                    <MonthlyReport
                        tenantId={tenant.id}
                        sedes={directory?.sedeOptions ?? []}
                        options={reportFilters}
                    />
                )}

                {tab === 'survey' &&
                    (survey ? (
                        <div className="grid gap-6 2xl:grid-cols-5">
                            <div className="2xl:col-span-3">
                                <SurveyEditor
                                    survey={survey.survey}
                                    defaults={survey.defaults}
                                    maxCustom={survey.maxCustom}
                                    submitUrl={tenants.survey.update.url(tenant.id)}
                                />
                            </div>
                            <div className="2xl:col-span-2">
                                <SurveyQrCodes
                                    links={survey.links}
                                    title={survey.survey.title}
                                    enabled={survey.survey.enabled}
                                />
                            </div>
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            No se pudo leer la base de datos de la empresa.
                        </p>
                    ))}

                {tab === 'form' && (
                    <div className="max-w-5xl">
                        <FormBuilder
                            tenantId={tenant.id}
                            schema={tenant.form_schema}
                            slaUnits={slaUnits}
                            riskLevels={riskLevels}
                            template={catalogTemplate}
                            radicadoPrefix={tenant.radicado_prefix}
                        />
                    </div>
                )}
            </div>
        </>
    );
}

EditTenant.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Empresas', href: tenants.index() },
    ],
};

/**
 * Pestaña «Informes»: el super administrador descarga el informe mensual
 * FO-127 de la empresa (nacional o de una sede).
 */
type ReportFilterOptions = {
    types: { value: string; label: string }[];
    channels: { value: string; label: string }[];
    anonymous: { value: string; label: string }[];
};

function MonthlyReport({
    tenantId,
    sedes,
    options,
}: {
    tenantId: string;
    sedes: { value: number; label: string }[];
    options?: ReportFilterOptions;
}) {
    const [filters, setFilters] = useState({ type: '', channel: '', anonymous: '' });
    const now = new Date();
    const [month, setMonth] = useState(
        `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
    );
    const [sede, setSede] = useState('');

    const href = tenants.reports.fo127.url(tenantId, {
        query: Object.fromEntries(
            Object.entries({ month, sede, ...filters }).filter(([, v]) => v !== ''),
        ),
    });

    return (
        <Card className="max-w-2xl">
            <CardHeader>
                <CardTitle className="text-base">
                    Informe mensual de PQRSF (FO-127)
                </CardTitle>
                <CardDescription>
                    El mismo Excel que descarga el administrador de la empresa:
                    registro consolidado e informe por sede de las PQRSF
                    recibidas en el mes. Tiene datos de pacientes: guárdalo en
                    un lugar seguro.
                </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-end gap-4">
                <div className="grid gap-2">
                    <Label htmlFor="report-month">Mes</Label>
                    <Input
                        id="report-month"
                        type="month"
                        value={month}
                        onChange={(e) => e.target.value && setMonth(e.target.value)}
                        className="w-44"
                    />
                </div>
                {sedes.length > 0 && (
                    <div className="grid gap-2">
                        <Label htmlFor="report-sede">Sede</Label>
                        <NativeSelect
                            id="report-sede"
                            value={sede}
                            onChange={(e) => setSede(e.target.value)}
                            className="w-56"
                        >
                            <option value="">Todas (nacional)</option>
                            {sedes.map((s) => (
                                <option key={s.value} value={String(s.value)}>
                                    {s.label}
                                </option>
                            ))}
                        </NativeSelect>
                    </div>
                )}
                {options && (
                    <>
                        {(
                            [
                                ['type', 'Tipo', 'Todos los tipos', options.types],
                                ['channel', 'Canal', 'Todos los canales', options.channels],
                                ['anonymous', 'Anónimas', 'Anónimas y con datos', options.anonymous],
                            ] as const
                        ).map(([key, label, all, list]) => (
                            <div key={key} className="grid gap-2">
                                <Label htmlFor={`report-${key}`}>{label}</Label>
                                <NativeSelect
                                    id={`report-${key}`}
                                    value={filters[key]}
                                    onChange={(e) =>
                                        setFilters({ ...filters, [key]: e.target.value })
                                    }
                                    className="w-52"
                                >
                                    <option value="">{all}</option>
                                    {list.map((o) => (
                                        <option key={o.value} value={o.value}>
                                            {o.label}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                        ))}
                    </>
                )}
                <Button asChild>
                    <a href={href}>
                        <Download />
                        Descargar Excel
                    </a>
                </Button>
            </CardContent>
        </Card>
    );
}
