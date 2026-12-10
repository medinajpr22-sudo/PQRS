import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, ClipboardCopy, Paperclip, Save, X } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import PqrsRegistrationController from '@/actions/App/Http/Controllers/Tenant/Admin/PqrsRegistrationController';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/pqrs/page-header';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { formatFileSize } from '@/lib/format';
import { describeLimits, pickFiles } from '@/lib/upload-limits';
import type { UploadRules } from '@/lib/upload-limits';
import { cn } from '@/lib/utils';
import admin from '@/routes/tenant/admin';
import type { Catalogs, Option } from '@/types';

type Classification = {
    value: string;
    label: string;
    type: string;
    risk: string | null;
    /** ¿Se muestra en el portal? (las demás solo llegan por otros medios). */
    portal: boolean;
};

type Props = {
    sedes: { value: number; label: string }[];
    channels: Option[];
    classifications: Classification[];
    documentTypes: Option[];
    patientDocumentTypes: Option[];
    regimes: Option[];
    healthData: boolean;
    services: string[];
    catalogs: Catalogs;
    attachmentRules: UploadRules;
    maxFiles: number;
};

type FormData = {
    sede_id: string;
    channel: string;
    received_at: string;
    anonymous: boolean;
    requester_name: string;
    requester_document_type: string;
    requester_document: string;
    requester_phone: string;
    requester_email: string;
    affected_name: string;
    affected_document_type: string;
    affected_document: string;
    affected_phone: string;
    affected_email: string;
    eps: string;
    health_regime: string;
    service: string;
    classification: string;
    description: string;
    complaint_area: string;
    complaint_reason: string;
    claim_reason: string;
    quality_attribute: string;
    action_taken: string;
    response_at: string;
    attachments: File[];
};

/** Fecha y hora local para <input type="datetime-local"> (YYYY-MM-DDTHH:mm). */
function nowLocal(): string {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());

    return d.toISOString().slice(0, 16);
}

/**
 * «Registrar PQRSF»: las que llegan por buzón, correo o radicado escrito.
 * Bloques del formato FO-127, con campos que aparecen según lo elegido.
 */
export default function RegisterPqrs({
    sedes,
    channels,
    classifications,
    documentTypes,
    patientDocumentTypes,
    regimes,
    healthData,
    services,
    catalogs,
    attachmentRules,
    maxFiles,
}: Props) {
    const form = useForm<FormData>({
        sede_id: sedes.length === 1 ? String(sedes[0].value) : '',
        channel: '',
        received_at: nowLocal(),
        anonymous: false,
        requester_name: '',
        requester_document_type: '',
        requester_document: '',
        requester_phone: '',
        requester_email: '',
        affected_name: '',
        affected_document_type: '',
        affected_document: '',
        affected_phone: '',
        affected_email: '',
        eps: '',
        health_regime: '',
        service: services.length === 1 ? services[0] : '',
        classification: '',
        description: '',
        complaint_area: '',
        complaint_reason: '',
        claim_reason: '',
        quality_attribute: '',
        action_taken: '',
        response_at: '',
        attachments: [],
    });
    const { data, setData, errors, processing } = form;
    const err = errors as Record<string, string | undefined>;
    const [fileProblems, setFileProblems] = useState<string[]>([]);

    const type =
        classifications.find((c) => c.value === data.classification)?.type ??
        '';
    const isQueja = type === 'queja';
    const isReclamo = type === 'reclamo';
    const isFelicitacion = type === 'felicitacion';
    const claimReasons = catalogs.claim_reasons.filter(
        (g) => g.items.length > 0,
    );
    const pendingWithoutDate =
        data.action_taken.trim() !== '' && data.response_at === '';
    const patientDocs = new Set(patientDocumentTypes.map((d) => d.value));

    const copyRequester = () =>
        setData((prev) => ({
            ...prev,
            affected_name: prev.requester_name,
            affected_document_type: patientDocs.has(
                prev.requester_document_type,
            )
                ? prev.requester_document_type
                : prev.affected_document_type,
            affected_document: prev.requester_document,
            affected_phone: prev.requester_phone,
            affected_email: prev.requester_email,
        }));

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post(PqrsRegistrationController.store.url(), {
            forceFormData: true,
            preserveScroll: true,
        });
    };

    const portalTypes = classifications.filter((c) => c.portal);
    const otherTypes = classifications.filter((c) => !c.portal);

    return (
        <>
            <Head title="Registrar PQRSF" />

            <form
                onSubmit={submit}
                className="flex flex-1 flex-col gap-6 p-4 md:p-6"
                noValidate
            >
                <PageHeader
                    title="Registrar PQRSF"
                    description="Para las que llegan por buzón de sugerencias, correo electrónico o radicado escrito. Quedan con las del portal, con su radicado y su plazo."
                    actions={
                        <Button variant="outline" asChild>
                            <Link href={admin.pqrs.index()}>
                                <ArrowLeft />
                                Volver
                            </Link>
                        </Button>
                    }
                />

                <Section
                    step={1}
                    title="Ubicación y recepción"
                    description="El plazo de respuesta se cuenta desde la fecha y hora de recibido."
                >
                    <div className="grid gap-4 md:grid-cols-3">
                        <Field label="Sede" error={err.sede_id} required>
                            <NativeSelect
                                value={data.sede_id}
                                onChange={(e) =>
                                    setData('sede_id', e.target.value)
                                }
                                disabled={sedes.length === 0}
                            >
                                <option value="">
                                    {sedes.length === 0
                                        ? 'La empresa no tiene sedes'
                                        : 'Selecciona…'}
                                </option>
                                {sedes.map((s) => (
                                    <option key={s.value} value={s.value}>
                                        {s.label}
                                    </option>
                                ))}
                            </NativeSelect>
                        </Field>
                        <Field
                            label="Canal de presentación"
                            error={err.channel}
                            required
                        >
                            <NativeSelect
                                value={data.channel}
                                onChange={(e) =>
                                    setData('channel', e.target.value)
                                }
                            >
                                <option value="">Selecciona…</option>
                                {channels.map((c) => (
                                    <option key={c.value} value={c.value}>
                                        {c.label}
                                    </option>
                                ))}
                            </NativeSelect>
                        </Field>
                        <Field
                            label="Fecha y hora de apertura o recibido"
                            error={err.received_at}
                            hint="Se llena sola con la hora actual. Cámbiala si el buzón se abrió o el escrito llegó antes."
                            required
                        >
                            <Input
                                type="datetime-local"
                                value={data.received_at}
                                max={nowLocal()}
                                onChange={(e) =>
                                    setData('received_at', e.target.value)
                                }
                            />
                        </Field>
                    </div>
                </Section>

                <Section step={2} title="Datos del peticionario (quien radica)">
                    <label className="flex w-fit items-center gap-2 text-sm font-medium">
                        <Checkbox
                            checked={data.anonymous}
                            onCheckedChange={(v) =>
                                setData('anonymous', v === true)
                            }
                        />
                        Anónimo (no se identificó)
                    </label>
                    {data.anonymous ? (
                        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                            Sin datos del peticionario
                            {healthData ? ' ni del usuario afectado' : ''}.
                        </p>
                    ) : (
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                            <Field
                                label="Nombre y apellido"
                                error={err.requester_name}
                                required
                                className="lg:col-span-3"
                            >
                                <Input
                                    value={data.requester_name}
                                    maxLength={150}
                                    onChange={(e) =>
                                        setData(
                                            'requester_name',
                                            e.target.value,
                                        )
                                    }
                                />
                            </Field>
                            <Field
                                label="Tipo de documento"
                                error={err.requester_document_type}
                            >
                                <NativeSelect
                                    value={data.requester_document_type}
                                    onChange={(e) =>
                                        setData(
                                            'requester_document_type',
                                            e.target.value,
                                        )
                                    }
                                >
                                    <option value="">Sin documento</option>
                                    {documentTypes.map((d) => (
                                        <option key={d.value} value={d.value}>
                                            {d.label}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </Field>
                            <Field
                                label="Número de identificación"
                                error={err.requester_document}
                            >
                                <Input
                                    value={data.requester_document}
                                    maxLength={30}
                                    disabled={
                                        data.requester_document_type === '' ||
                                        data.requester_document_type === 'NR'
                                    }
                                    onChange={(e) =>
                                        setData(
                                            'requester_document',
                                            e.target.value,
                                        )
                                    }
                                />
                            </Field>
                            <Field label="Teléfono" error={err.requester_phone}>
                                <Input
                                    type="tel"
                                    value={data.requester_phone}
                                    maxLength={30}
                                    onChange={(e) =>
                                        setData(
                                            'requester_phone',
                                            e.target.value,
                                        )
                                    }
                                />
                            </Field>
                            <Field
                                label="Correo electrónico"
                                error={err.requester_email}
                                hint="Si lo deja, recibe el radicado y la respuesta por correo."
                                className="md:col-span-2 lg:col-span-3"
                            >
                                <Input
                                    type="email"
                                    value={data.requester_email}
                                    maxLength={150}
                                    onChange={(e) =>
                                        setData(
                                            'requester_email',
                                            e.target.value,
                                        )
                                    }
                                />
                            </Field>
                        </div>
                    )}
                </Section>

                {(healthData || services.length > 0) && (
                    <Section
                        step={3}
                        title="Datos del usuario o paciente afectado"
                        action={
                            healthData &&
                            !data.anonymous && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={copyRequester}
                                >
                                    <ClipboardCopy />
                                    Copiar datos del peticionario
                                </Button>
                            )
                        }
                    >
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                            {healthData && !data.anonymous && (
                                <>
                                    <Field
                                        label="Nombre y apellido"
                                        error={err.affected_name}
                                        className="lg:col-span-3"
                                    >
                                        <Input
                                            value={data.affected_name}
                                            maxLength={150}
                                            onChange={(e) =>
                                                setData(
                                                    'affected_name',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </Field>
                                    <Field
                                        label="Tipo de documento"
                                        error={err.affected_document_type}
                                        required
                                    >
                                        <NativeSelect
                                            value={data.affected_document_type}
                                            onChange={(e) =>
                                                setData(
                                                    'affected_document_type',
                                                    e.target.value,
                                                )
                                            }
                                        >
                                            <option value="">Selecciona…</option>
                                            {patientDocumentTypes.map((d) => (
                                                <option
                                                    key={d.value}
                                                    value={d.value}
                                                >
                                                    {d.label}
                                                </option>
                                            ))}
                                        </NativeSelect>
                                    </Field>
                                    <Field
                                        label="Número de identificación"
                                        error={err.affected_document}
                                        required={
                                            data.affected_document_type !== 'NR'
                                        }
                                    >
                                        <Input
                                            value={data.affected_document}
                                            maxLength={30}
                                            disabled={
                                                data.affected_document_type ===
                                                'NR'
                                            }
                                            onChange={(e) =>
                                                setData(
                                                    'affected_document',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </Field>
                                    <Field
                                        label="Teléfono"
                                        error={err.affected_phone}
                                    >
                                        <Input
                                            type="tel"
                                            value={data.affected_phone}
                                            maxLength={30}
                                            onChange={(e) =>
                                                setData(
                                                    'affected_phone',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </Field>
                                    <Field
                                        label="Correo electrónico"
                                        error={err.affected_email}
                                        className="md:col-span-2"
                                    >
                                        <Input
                                            type="email"
                                            value={data.affected_email}
                                            maxLength={150}
                                            onChange={(e) =>
                                                setData(
                                                    'affected_email',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </Field>
                                    <Field label="EPS" error={err.eps} required>
                                        {catalogs.eps.length > 0 ? (
                                            <NativeSelect
                                                value={data.eps}
                                                onChange={(e) =>
                                                    setData(
                                                        'eps',
                                                        e.target.value,
                                                    )
                                                }
                                            >
                                                <option value="">
                                                    Selecciona…
                                                </option>
                                                {catalogs.eps.map((eps) => (
                                                    <option
                                                        key={eps}
                                                        value={eps}
                                                    >
                                                        {eps}
                                                    </option>
                                                ))}
                                            </NativeSelect>
                                        ) : (
                                            <Input
                                                value={data.eps}
                                                maxLength={120}
                                                placeholder="Nombre de la EPS o «No refiere»"
                                                onChange={(e) =>
                                                    setData(
                                                        'eps',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        )}
                                    </Field>
                                    <Field
                                        label="Régimen"
                                        error={err.health_regime}
                                        required
                                    >
                                        <NativeSelect
                                            value={data.health_regime}
                                            onChange={(e) =>
                                                setData(
                                                    'health_regime',
                                                    e.target.value,
                                                )
                                            }
                                        >
                                            <option value="">Selecciona…</option>
                                            {regimes.map((r) => (
                                                <option
                                                    key={r.value}
                                                    value={r.value}
                                                >
                                                    {r.label}
                                                </option>
                                            ))}
                                        </NativeSelect>
                                    </Field>
                                </>
                            )}
                            {services.length > 0 && (
                                <Field
                                    label="Programa de atención"
                                    error={err.service}
                                    required
                                >
                                    <NativeSelect
                                        value={data.service}
                                        onChange={(e) =>
                                            setData('service', e.target.value)
                                        }
                                    >
                                        <option value="">Selecciona…</option>
                                        {services.map((s) => (
                                            <option key={s} value={s}>
                                                {s}
                                            </option>
                                        ))}
                                    </NativeSelect>
                                </Field>
                            )}
                        </div>
                    </Section>
                )}

                <Section step={4} title="Clasificación y tipificación">
                    <div className="grid gap-4 md:grid-cols-2">
                        <Field
                            label="Clasificación (tipo de comentario)"
                            error={err.type ?? err.risk_level}
                            hint="La fecha límite de respuesta se calcula sola según la clasificación."
                            required
                        >
                            <NativeSelect
                                value={data.classification}
                                onChange={(e) =>
                                    setData('classification', e.target.value)
                                }
                            >
                                <option value="">Selecciona…</option>
                                <optgroup label="Del portal">
                                    {portalTypes.map((c) => (
                                        <option key={c.value} value={c.value}>
                                            {c.label}
                                        </option>
                                    ))}
                                </optgroup>
                                {otherTypes.length > 0 && (
                                    <optgroup label="Solo por otros medios">
                                        {otherTypes.map((c) => (
                                            <option
                                                key={c.value}
                                                value={c.value}
                                            >
                                                {c.label}
                                            </option>
                                        ))}
                                    </optgroup>
                                )}
                            </NativeSelect>
                        </Field>

                        {isQueja && (
                            <Field
                                label="Área a la que va dirigida"
                                error={err.complaint_area}
                                required={catalogs.complaint_areas.length > 0}
                            >
                                <CatalogSelect
                                    items={catalogs.complaint_areas}
                                    value={data.complaint_area}
                                    onChange={(v) =>
                                        setData('complaint_area', v)
                                    }
                                />
                            </Field>
                        )}

                        {isQueja && (
                            <Field
                                label="Motivo principal de la queja"
                                error={err.complaint_reason}
                                required={catalogs.complaint_reasons.length > 0}
                            >
                                <CatalogSelect
                                    items={catalogs.complaint_reasons}
                                    value={data.complaint_reason}
                                    onChange={(v) =>
                                        setData('complaint_reason', v)
                                    }
                                />
                            </Field>
                        )}

                        {isReclamo && (
                            <Field
                                label="Motivo principal del reclamo"
                                error={err.claim_reason}
                                required={claimReasons.length > 0}
                            >
                                {claimReasons.length > 0 ? (
                                    <NativeSelect
                                        value={data.claim_reason}
                                        onChange={(e) =>
                                            setData(
                                                'claim_reason',
                                                e.target.value,
                                            )
                                        }
                                    >
                                        <option value="">Selecciona…</option>
                                        {claimReasons.map((g) => (
                                            <optgroup
                                                key={g.group}
                                                label={g.group}
                                            >
                                                {g.items.map((item) => (
                                                    <option
                                                        key={item}
                                                        value={item}
                                                    >
                                                        {item}
                                                    </option>
                                                ))}
                                            </optgroup>
                                        ))}
                                    </NativeSelect>
                                ) : (
                                    <Input
                                        value={data.claim_reason}
                                        maxLength={150}
                                        onChange={(e) =>
                                            setData(
                                                'claim_reason',
                                                e.target.value,
                                            )
                                        }
                                    />
                                )}
                            </Field>
                        )}

                        {(isQueja || isReclamo) && (
                            <Field
                                label="Atributo de la calidad"
                                error={err.quality_attribute}
                                required={catalogs.quality_attributes.length > 0}
                            >
                                <CatalogSelect
                                    items={catalogs.quality_attributes}
                                    value={data.quality_attribute}
                                    onChange={(v) =>
                                        setData('quality_attribute', v)
                                    }
                                />
                            </Field>
                        )}

                        <Field
                            label="Resumen del comentario"
                            error={err.description}
                            required
                            className="md:col-span-2"
                        >
                            <Textarea
                                rows={5}
                                value={data.description}
                                maxLength={5000}
                                placeholder="Lo que escribió o dijo el usuario, con sus palabras."
                                onChange={(e) =>
                                    setData('description', e.target.value)
                                }
                            />
                        </Field>

                        <Field
                            label="Archivos (opcional)"
                            error={
                                fileProblems[0] ??
                                Object.entries(err).find(([k]) =>
                                    k.startsWith('attachments'),
                                )?.[1]
                            }
                            hint={`P. ej. el escrito escaneado. Hasta ${maxFiles} archivos · ${describeLimits(attachmentRules)}`}
                            className="md:col-span-2"
                        >
                            <div className="flex flex-wrap items-center gap-2">
                                <Button type="button" variant="outline" asChild>
                                    <label className="cursor-pointer">
                                        <Paperclip />
                                        Adjuntar
                                        <input
                                            type="file"
                                            multiple
                                            className="sr-only"
                                            accept={attachmentRules.mimes
                                                .map((m) => `.${m}`)
                                                .join(',')}
                                            onChange={(e) => {
                                                const { files, problems } =
                                                    pickFiles(
                                                        data.attachments,
                                                        Array.from(
                                                            e.target.files ??
                                                                [],
                                                        ),
                                                        attachmentRules,
                                                        maxFiles,
                                                    );
                                                setData('attachments', files);
                                                setFileProblems(problems);
                                                e.target.value = '';
                                            }}
                                        />
                                    </label>
                                </Button>
                                {data.attachments.map((f, i) => (
                                    <span
                                        key={`${f.name}-${i}`}
                                        className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs"
                                    >
                                        {f.name} · {formatFileSize(f.size)}
                                        <button
                                            type="button"
                                            aria-label={`Quitar ${f.name}`}
                                            onClick={() =>
                                                setData(
                                                    'attachments',
                                                    data.attachments.filter(
                                                        (_, j) => j !== i,
                                                    ),
                                                )
                                            }
                                        >
                                            <X className="size-3" />
                                        </button>
                                    </span>
                                ))}
                            </div>
                        </Field>
                    </div>
                </Section>

                <Section
                    step={5}
                    title="Gestión y cierre (opcional)"
                    description="Si ya se le respondió al usuario, escribe la acción tomada y la fecha real: la PQRSF queda terminada. Si no, déjalo vacío y se gestiona desde su detalle."
                >
                    <div className="grid gap-4 md:grid-cols-[1fr_16rem]">
                        <Field
                            label="Acción tomada: resumen concreto de la solución"
                            error={err.action_taken}
                            hint={
                                isFelicitacion
                                    ? 'En felicitaciones basta con indicar cómo se agradeció o a quién se le comunicó.'
                                    : 'Describe la acción concreta (qué se hizo, quién, cuándo). Evita frases genéricas como «se dio respuesta».'
                            }
                        >
                            <Textarea
                                rows={4}
                                value={data.action_taken}
                                maxLength={5000}
                                onChange={(e) =>
                                    setData('action_taken', e.target.value)
                                }
                            />
                        </Field>
                        <Field
                            label="Fecha y hora de respuesta al usuario"
                            error={err.response_at}
                        >
                            <Input
                                type="datetime-local"
                                value={data.response_at}
                                min={data.received_at}
                                max={nowLocal()}
                                onChange={(e) =>
                                    setData('response_at', e.target.value)
                                }
                            />
                        </Field>
                    </div>
                    {pendingWithoutDate && (
                        <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                            Hay gestión registrada sin fecha de respuesta: se
                            guardará como gestión pendiente y la PQRSF seguirá
                            abierta. Confirma la fecha real si ya se le
                            respondió.
                        </p>
                    )}
                </Section>

                <div className="flex justify-end gap-2">
                    <Button variant="outline" asChild>
                        <Link href={admin.pqrs.index()}>Cancelar</Link>
                    </Button>
                    <Button type="submit" disabled={processing}>
                        {processing ? <Spinner /> : <Save />}
                        Registrar PQRSF
                    </Button>
                </div>
            </form>
        </>
    );
}

function Section({
    step,
    title,
    description,
    action,
    children,
}: {
    step: number;
    title: string;
    description?: string;
    action?: ReactNode;
    children: ReactNode;
}) {
    return (
        <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                        {step}
                    </span>
                    <div className="space-y-1.5">
                        <CardTitle>{title}</CardTitle>
                        {description && (
                            <CardDescription>{description}</CardDescription>
                        )}
                    </div>
                </div>
                {action}
            </CardHeader>
            <CardContent className="grid gap-4">{children}</CardContent>
        </Card>
    );
}

function Field({
    label,
    error,
    hint,
    required = false,
    className,
    children,
}: {
    label: string;
    error?: string;
    hint?: string;
    required?: boolean;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div className={cn('grid content-start gap-2', className)}>
            <Label>
                {label}
                {required && (
                    <span className="text-destructive" aria-hidden="true">
                        {' '}
                        *
                    </span>
                )}
            </Label>
            {children}
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
            <InputError message={error} />
        </div>
    );
}

/** Lista desplegable de un catálogo; texto libre si la empresa no lo llenó. */
function CatalogSelect({
    items,
    value,
    onChange,
}: {
    items: string[];
    value: string;
    onChange: (value: string) => void;
}) {
    if (items.length === 0) {
        return (
            <Input
                value={value}
                maxLength={150}
                onChange={(e) => onChange(e.target.value)}
            />
        );
    }

    return (
        <NativeSelect value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">Selecciona…</option>
            {items.map((item) => (
                <option key={item} value={item}>
                    {item}
                </option>
            ))}
        </NativeSelect>
    );
}

RegisterPqrs.layout = {
    breadcrumbs: [
        { title: 'Resumen', href: admin.dashboard() },
        { title: 'Solicitudes PQRSF', href: admin.pqrs.index() },
        { title: 'Registrar', href: admin.pqrs.create() },
    ],
};
