import { Plus, Trash2, Wand2 } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import type {
    Catalogs,
    CatalogTemplate,
    ClaimReasonGroup,
    Sla,
    SlaUnit,
    SlaUnitOption,
} from '@/types';

type Errors = Record<string, string | undefined>;

const toLines = (text: string) =>
    text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

/** Primer error cuya llave empieza por `prefix` (p. ej. «catalogs.eps»). */
export function errorFor(errors: Errors, prefix: string): string | undefined {
    return Object.entries(errors).find(([k]) => k.startsWith(prefix))?.[1];
}

/** Lista editable como texto: una opción por línea. */
export function LinesField({
    id,
    label,
    help,
    value,
    onChange,
    error,
    rows = 5,
    placeholder,
}: {
    id: string;
    label: string;
    help?: string;
    value: string[];
    onChange: (items: string[]) => void;
    error?: string;
    rows?: number;
    placeholder?: string;
}) {
    // El texto se guarda aparte para no borrar las líneas vacías mientras se escribe.
    const [text, setText] = useState(value.join('\n'));
    const [synced, setSynced] = useState(value);

    // Si la lista cambia desde afuera (p. ej. «Cargar plantilla»), se actualiza el texto.
    if (synced !== value && toLines(text).join('\n') !== value.join('\n')) {
        setSynced(value);
        setText(value.join('\n'));
    }

    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>
                {label}
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                    ({value.length})
                </span>
            </Label>
            <Textarea
                id={id}
                rows={rows}
                value={text}
                placeholder={placeholder}
                onChange={(e) => {
                    setText(e.target.value);
                    const items = toLines(e.target.value);
                    setSynced(items);
                    onChange(items);
                }}
            />
            {help && <p className="text-xs text-muted-foreground">{help}</p>}
            <InputError message={error} />
        </div>
    );
}

/** Cantidad + unidad del plazo de respuesta (horas, días hábiles, días calendario). */
export function SlaInput({
    value,
    unit,
    units,
    onChange,
    label,
    error,
}: {
    value: number;
    unit: SlaUnit;
    units: SlaUnitOption[];
    onChange: (sla: Sla) => void;
    label: string;
    error?: string;
}) {
    return (
        <div className="grid gap-1">
            <div className="flex items-center gap-2">
                <Input
                    type="number"
                    min={1}
                    max={unit === 'hours' ? 720 : 120}
                    value={value}
                    onChange={(e) =>
                        onChange({ value: Number(e.target.value), unit })
                    }
                    aria-label={`${label}: cantidad`}
                    className="w-20"
                />
                <NativeSelect
                    value={unit}
                    onChange={(e) =>
                        onChange({ value, unit: e.target.value as SlaUnit })
                    }
                    aria-label={`${label}: unidad`}
                    className="w-40"
                >
                    {units.map((u) => (
                        <option key={u.value} value={u.value}>
                            {u.label}
                        </option>
                    ))}
                </NativeSelect>
            </div>
            <InputError message={error} />
        </div>
    );
}

/**
 * Catálogos de la gestión de PQRSF: áreas y motivos de queja, motivos de
 * reclamo agrupados, atributos de calidad y EPS.
 */
export function CatalogsEditor({
    value,
    onChange,
    errors,
}: {
    value: Catalogs;
    onChange: (catalogs: Catalogs) => void;
    errors: Errors;
}) {
    const set = <K extends keyof Catalogs>(key: K, items: Catalogs[K]) =>
        onChange({ ...value, [key]: items });

    const setGroup = (index: number, patch: Partial<ClaimReasonGroup>) =>
        set(
            'claim_reasons',
            value.claim_reasons.map((g, i) =>
                i === index ? { ...g, ...patch } : g,
            ),
        );

    return (
        <div className="grid gap-6">
            <div className="grid gap-6 md:grid-cols-2">
                <LinesField
                    id="catalog-complaint-areas"
                    label="Áreas a las que va dirigida una queja"
                    value={value.complaint_areas}
                    onChange={(items) => set('complaint_areas', items)}
                    error={errorFor(errors, 'catalogs.complaint_areas')}
                    placeholder={'Recepción\nEnfermería\nMédicos'}
                />
                <LinesField
                    id="catalog-complaint-reasons"
                    label="Motivos de queja"
                    value={value.complaint_reasons}
                    onChange={(items) => set('complaint_reasons', items)}
                    error={errorFor(errors, 'catalogs.complaint_reasons')}
                    placeholder="Trato irrespetuoso y poco humanizado"
                />
            </div>

            <div className="grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <p className="text-sm font-medium">
                            Motivos de reclamo (por grupo)
                        </p>
                        <p className="text-xs text-muted-foreground">
                            Aplican a todos los reclamos. El nombre del
                            grupo es su atributo de calidad: al elegir el
                            motivo, el atributo se llena solo.
                        </p>
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                            set('claim_reasons', [
                                ...value.claim_reasons,
                                { group: 'Nuevo grupo', items: [] },
                            ])
                        }
                    >
                        <Plus />
                        Agregar grupo
                    </Button>
                </div>
                {value.claim_reasons.length === 0 && (
                    <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
                        Sin motivos de reclamo.
                    </p>
                )}
                <div className="grid gap-3 md:grid-cols-2">
                    {value.claim_reasons.map((group, i) => (
                        <div key={i} className="grid gap-2 rounded-lg border p-3">
                            <div className="flex items-center gap-2">
                                <Input
                                    value={group.group}
                                    onChange={(e) =>
                                        setGroup(i, { group: e.target.value })
                                    }
                                    aria-label="Nombre del grupo"
                                    className="font-medium"
                                />
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Quitar el grupo ${group.group}`}
                                    onClick={() =>
                                        set(
                                            'claim_reasons',
                                            value.claim_reasons.filter(
                                                (_, j) => j !== i,
                                            ),
                                        )
                                    }
                                >
                                    <Trash2 />
                                </Button>
                            </div>
                            <InputError
                                message={
                                    errors[`catalogs.claim_reasons.${i}.group`]
                                }
                            />
                            <LinesField
                                id={`catalog-claim-${i}`}
                                label="Motivos"
                                value={group.items}
                                onChange={(items) => setGroup(i, { items })}
                                error={errorFor(
                                    errors,
                                    `catalogs.claim_reasons.${i}.items`,
                                )}
                                rows={4}
                            />
                        </div>
                    ))}
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                <LinesField
                    id="catalog-quality"
                    label="Atributos de la calidad"
                    help="Se marcan en quejas y reclamos (formato FO-127)."
                    value={value.quality_attributes}
                    onChange={(items) => set('quality_attributes', items)}
                    error={errorFor(errors, 'catalogs.quality_attributes')}
                    placeholder={'Accesibilidad\nOportunidad\nSeguridad'}
                />
                <LinesField
                    id="catalog-eps"
                    label="EPS"
                    help="Revísala contra el listado vigente de la Supersalud."
                    value={value.eps}
                    onChange={(items) => set('eps', items)}
                    error={errorFor(errors, 'catalogs.eps')}
                    rows={8}
                />
            </div>
        </div>
    );
}

/**
 * Carga la plantilla de salud en las listas vacías (no pisa lo que ya
 * escribió la empresa).
 */
export function TemplateButton({
    template,
    catalogs,
    services,
    onApply,
}: {
    template: CatalogTemplate;
    catalogs: Catalogs;
    services: string[];
    onApply: (catalogs: Catalogs, services: string[]) => void;
}) {
    const pick = <T,>(current: T[], fallback: T[]) =>
        current.length > 0 ? current : fallback;

    return (
        <Button
            type="button"
            variant="outline"
            onClick={() =>
                onApply(
                    {
                        complaint_areas: pick(
                            catalogs.complaint_areas,
                            template.complaint_areas,
                        ),
                        complaint_reasons: pick(
                            catalogs.complaint_reasons,
                            template.complaint_reasons,
                        ),
                        claim_reasons: pick(
                            catalogs.claim_reasons,
                            template.claim_reasons,
                        ),
                        quality_attributes: pick(
                            catalogs.quality_attributes,
                            template.quality_attributes,
                        ),
                        eps: pick(catalogs.eps, template.eps),
                    },
                    pick(services, template.services),
                )
            }
        >
            <Wand2 />
            Cargar plantilla de salud
        </Button>
    );
}
