import { Head, useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import CatalogController from '@/actions/App/Http/Controllers/Tenant/Admin/CatalogController';
import {
    CatalogsEditor,
    LinesField,
    SlaInput,
    TemplateButton,
    errorFor,
} from '@/components/pqrs/catalogs-editor';
import { PageHeader } from '@/components/pqrs/page-header';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import admin from '@/routes/tenant/admin';
import type {
    Catalogs,
    CatalogTemplate,
    Sla,
    SlaUnit,
    SlaUnitOption,
} from '@/types';

type Settings = {
    types: {
        key: string;
        label: string;
        enabled: boolean;
        sla_days: number;
        sla_unit: SlaUnit;
    }[];
    risk_sla: Record<string, Sla>;
    services: string[];
    catalogs: Catalogs;
};

/**
 * Catálogos y plazos que ajusta el administrador de la empresa: plazo de
 * respuesta de cada clasificación, programas de atención y las listas de
 * la gestión (áreas, motivos, atributos de calidad, EPS).
 */
export default function CatalogsPage({
    settings,
    riskLevels,
    slaUnits,
    template,
}: {
    settings: Settings;
    riskLevels: { value: string; label: string }[];
    slaUnits: SlaUnitOption[];
    template: CatalogTemplate;
}) {
    const form = useForm<Settings>(settings);
    const { data, setData, processing, isDirty } = form;
    const err = form.errors as Record<string, string | undefined>;

    const save = () =>
        form.submit(CatalogController.update(), { preserveScroll: true });

    return (
        <>
            <Head title="Catálogos y plazos" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Catálogos y plazos"
                    description="Plazos de respuesta por clasificación y las listas que se usan para clasificar las PQRSF."
                    actions={
                        <div className="flex flex-wrap gap-2">
                            <TemplateButton
                                template={template}
                                catalogs={data.catalogs}
                                services={data.services}
                                onApply={(catalogs, services) =>
                                    setData((prev) => ({
                                        ...prev,
                                        catalogs,
                                        services,
                                    }))
                                }
                            />
                            <Button
                                onClick={save}
                                disabled={processing || !isDirty}
                            >
                                {processing ? <Spinner /> : <Save />}
                                Guardar
                            </Button>
                        </div>
                    }
                />

                <Card>
                    <CardHeader>
                        <CardTitle>Plazos de respuesta</CardTitle>
                        <CardDescription>
                            La fecha límite se calcula sola al radicar, según
                            la clasificación. Los cambios aplican a las PQRSF
                            nuevas.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-x-8 gap-y-3 lg:grid-cols-2">
                        {data.types.map((type, i) => (
                            <div
                                key={type.key}
                                className={cn(
                                    'flex flex-wrap items-center justify-between gap-2 border-b pb-3 last:border-0',
                                    !type.enabled && 'opacity-70',
                                )}
                            >
                                <span className="text-sm font-medium">
                                    {type.label}
                                    {!type.enabled && (
                                        <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                            (no se muestra en el portal)
                                        </span>
                                    )}
                                </span>
                                <SlaInput
                                    value={type.sla_days}
                                    unit={type.sla_unit}
                                    units={slaUnits}
                                    label={`Plazo de ${type.label}`}
                                    error={err[`types.${i}.sla_days`]}
                                    onChange={(sla) =>
                                        setData(
                                            'types',
                                            data.types.map((t, j) =>
                                                j === i
                                                    ? {
                                                          ...t,
                                                          sla_days: sla.value,
                                                          sla_unit: sla.unit,
                                                      }
                                                    : t,
                                            ),
                                        )
                                    }
                                />
                            </div>
                        ))}
                        {riskLevels.map((level) => {
                            const sla = data.risk_sla[level.value];

                            return (
                                sla && (
                                    <div
                                        key={level.value}
                                        className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 last:border-0"
                                    >
                                        <span className="text-sm font-medium">
                                            Reclamo · {level.label}
                                        </span>
                                        <SlaInput
                                            value={sla.value}
                                            unit={sla.unit}
                                            units={slaUnits}
                                            label={`Plazo de ${level.label}`}
                                            error={
                                                err[
                                                    `risk_sla.${level.value}.value`
                                                ]
                                            }
                                            onChange={(next) =>
                                                setData('risk_sla', {
                                                    ...data.risk_sla,
                                                    [level.value]: next,
                                                })
                                            }
                                        />
                                    </div>
                                )
                            );
                        })}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Programas de atención</CardTitle>
                        <CardDescription>
                            Servicios que presta la empresa. El ciudadano elige
                            el que recibió.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <LinesField
                            id="services"
                            label="Programas"
                            value={data.services}
                            onChange={(items) => setData('services', items)}
                            error={errorFor(err, 'services')}
                            placeholder={
                                'Hemodiálisis\nDiálisis peritoneal\nNefroprevención\nConsulta externa'
                            }
                        />
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Catálogos de gestión</CardTitle>
                        <CardDescription>
                            Una opción por línea. «Cargar plantilla de salud»
                            solo llena las listas que estén vacías.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <CatalogsEditor
                            value={data.catalogs}
                            onChange={(catalogs) =>
                                setData('catalogs', catalogs)
                            }
                            errors={err}
                        />
                    </CardContent>
                </Card>

                <div className="flex justify-end">
                    <Button onClick={save} disabled={processing || !isDirty}>
                        {processing ? <Spinner /> : <Save />}
                        Guardar cambios
                    </Button>
                </div>
            </div>
        </>
    );
}

CatalogsPage.layout = {
    breadcrumbs: [
        { title: 'Resumen', href: admin.dashboard() },
        { title: 'Catálogos y plazos', href: admin.catalogs.edit() },
    ],
};
