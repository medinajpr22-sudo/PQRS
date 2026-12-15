import { Form, Head, usePage } from '@inertiajs/react';
import { FileText, Info, Paperclip, Send, X } from 'lucide-react';
import { useRef, useState } from 'react';
import PqrsSubmissionController from '@/actions/App/Http/Controllers/Tenant/PqrsSubmissionController';
import InputError from '@/components/input-error';
import { DynamicField, Required } from '@/components/portal/dynamic-field';
import { NotARobot } from '@/components/portal/not-a-robot';
import { PortalCard } from '@/components/portal/portal-card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { slaText, useLocale, useT } from '@/i18n';
import { formatFileSize } from '@/lib/format';
import { describeLimits, pickFiles } from '@/lib/upload-limits';
import type { UploadRules } from '@/lib/upload-limits';
import type { FormSchema, Option, RiskLevelOption } from '@/types';

type Props = {
    schema: FormSchema;
    documentTypes: Option[];
    /** Documento que aparece elegido (depende del país de la empresa). */
    defaultDocumentType?: string;
    patientDocumentTypes: Option[];
    healthRegimes: Option[];
    attachmentRules: UploadRules;
    initialType: string | null;
    sedes: { value: number; label: string }[];
    riskLevels: RiskLevelOption[];
    initialRisk: string | null;
    captcha: boolean;
};

export default function CreatePqrs({
    schema,
    documentTypes,
    defaultDocumentType = 'CC',
    patientDocumentTypes,
    healthRegimes,
    attachmentRules,
    initialType,
    sedes,
    riskLevels,
    initialRisk,
    captcha,
}: Props) {
    const t = useT();
    // «Respuesta: hasta N días»: solo si la empresa lo activa.
    const showResponseTime =
        usePage().props.tenant?.theme.show_response_time === true;
    const locale = useLocale();
    const [files, setFiles] = useState<File[]>([]);
    // Archivos que no se agregaron (muy pesados, de otro tipo…) y por qué.
    const [fileProblems, setFileProblems] = useState<string[]>([]);
    const fileInput = useRef<HTMLInputElement>(null);
    const defaultType =
        schema.types.find((t) => t.key === initialType)?.key ??
        (schema.types.length === 1 ? schema.types[0].key : undefined);
    const [selectedType, setSelectedType] = useState(defaultType);
    const asksRisk = riskLevels.length > 0 && selectedType === 'reclamo';
    // '1': el solicitante es el afectado; '0': lo radica por otra persona.
    const [isAffected, setIsAffected] = useState<string | null>(null);
    // Radicar sin nombre ni documento (correo opcional).
    const [anonymous, setAnonymous] = useState(false);
    // El teclado del celular depende del documento: el pasaporte lleva letras.
    const [requesterDocType, setRequesterDocType] =
        useState(defaultDocumentType);
    const [affectedDocType, setAffectedDocType] =
        useState(defaultDocumentType);
    // «Hoy» en Colombia (como lo valida el servidor), aunque el navegador esté en otra zona.
    const today = new Date().toLocaleDateString('en-CA', {
        timeZone: 'America/Bogota',
    });

    const syncFiles = (next: File[]) => {
        setFiles(next);

        if (fileInput.current) {
            const transfer = new DataTransfer();
            next.forEach((f) => transfer.items.add(f));
            fileInput.current.files = transfer.files;
        }
    };

    const fieldError = (errors: Record<string, string>, key: string) =>
        errors[`fields.${key}`];

    const attachmentError = (errors: Record<string, string>) =>
        errors.attachments ??
        Object.entries(errors).find(([k]) => k.startsWith('attachments.'))?.[1];

    let step = 2;
    const showPatient = schema.health_data && !anonymous;
    const patientStep = showPatient ? ++step : undefined;
    const fieldsStep = schema.fields.length > 0 ? ++step : undefined;
    const detailStep = ++step;

    return (
        <>
            <Head title={t('nav.create')} />

            <Form
                {...PqrsSubmissionController.store.form()}
                className="space-y-5"
                options={{ preserveScroll: false }}
                onError={(errors) => {
                    // Lleva al primer campo con error (y lo anuncia el lector
                    // de pantalla); si el error es general, al aviso de arriba.
                    const field = Object.keys(errors).some((k) => k !== 'form')
                        ? document.querySelector<HTMLElement>(
                              '[aria-invalid="true"]',
                          )
                        : null;

                    if (field) {
                        field.scrollIntoView({
                            behavior: 'smooth',
                            block: 'center',
                        });
                        field.focus({ preventScroll: true });
                    } else {
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                }}
            >
                {({ processing, errors }) => (
                    <>
                        {Object.keys(errors).length > 0 && (
                            <div
                                key={Object.keys(errors).join()}
                                role="alert"
                                className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in motion-safe:slide-in-from-top-2"
                            >
                                {errors.form ? (
                                    <p className="font-semibold">
                                        {errors.form}
                                    </p>
                                ) : (
                                    <>
                                        <p className="font-semibold">
                                            {t('form.errors.title')}
                                        </p>
                                        <p>
                                            {t('form.errors.count', {
                                                count: Object.keys(errors)
                                                    .length,
                                            })}
                                        </p>
                                    </>
                                )}
                            </div>
                        )}

                        <PortalCard
                            step={1}
                            title={t('form.type.title')}
                            description={t('form.type.description')}
                        >
                            <div
                                role="radiogroup"
                                className="grid gap-3 sm:grid-cols-2"
                            >
                                {schema.types.map((type) => (
                                    <label
                                        key={type.key}
                                        className="flex cursor-pointer gap-3 rounded-xl border border-zinc-200 p-4 transition-all duration-200 hover:bg-zinc-50 active:scale-[0.99] has-checked:border-(--brand) has-checked:bg-(--brand-soft) has-checked:ring-1 has-checked:ring-(--brand)"
                                    >
                                        <input
                                            type="radio"
                                            name="type"
                                            value={type.key}
                                            defaultChecked={
                                                type.key === defaultType
                                            }
                                            onChange={() =>
                                                setSelectedType(type.key)
                                            }
                                            required
                                            className="mt-1 accent-(--brand)"
                                        />
                                        <span>
                                            <span className="block font-medium">
                                                {type.label}
                                            </span>
                                            <span className="block text-xs text-zinc-500">
                                                {type.description}
                                            </span>
                                            {showResponseTime && (
                                                <span className="mt-1 block text-xs font-medium text-zinc-600">
                                                    {t('form.type.sla', {
                                                        time: slaText(
                                                            t,
                                                            type.sla_days,
                                                            type.sla_unit,
                                                        ),
                                                    })}
                                                </span>
                                            )}
                                        </span>
                                    </label>
                                ))}
                            </div>
                            <InputError
                                message={errors.type}
                                className="mt-2"
                            />
                            {asksRisk && (
                                <fieldset className="portal-expand mt-6">
                                    <legend className="font-bold">
                                        {t('form.risk.title')}
                                    </legend>
                                    <p className="text-sm text-zinc-500">
                                        {t('form.risk.hint')}
                                    </p>
                                    <div className="mt-3 grid gap-3 md:grid-cols-3">
                                        {riskLevels.map((level) => (
                                            <label
                                                key={level.value}
                                                className="flex cursor-pointer gap-3 rounded-xl border border-zinc-200 p-4 transition-all duration-200 hover:bg-zinc-50 active:scale-[0.99] has-checked:border-(--brand) has-checked:bg-(--brand-soft) has-checked:ring-1 has-checked:ring-(--brand)"
                                            >
                                                <input
                                                    type="radio"
                                                    name="risk_level"
                                                    value={level.value}
                                                    defaultChecked={
                                                        level.value ===
                                                        initialRisk
                                                    }
                                                    required
                                                    className="mt-1 accent-(--brand)"
                                                />
                                                <span>
                                                    <span className="block text-sm font-bold">
                                                        {level.label}
                                                    </span>
                                                    <span className="block text-sm font-medium">
                                                        {level.title}
                                                    </span>
                                                    <span className="mt-1 block text-xs text-zinc-500">
                                                        {level.description}
                                                    </span>
                                                </span>
                                            </label>
                                        ))}
                                    </div>
                                    <InputError
                                        message={errors.risk_level}
                                        className="mt-2"
                                    />
                                </fieldset>
                            )}
                            {sedes.length > 0 && (
                                <div className="mt-5 grid gap-2 sm:max-w-sm">
                                    <Label htmlFor="sede_id">
                                        {t('form.sede.label')}
                                    </Label>
                                    <NativeSelect
                                        id="sede_id"
                                        name="sede_id"
                                        required
                                        defaultValue={
                                            sedes.length === 1
                                                ? String(sedes[0].value)
                                                : ''
                                        }
                                        aria-invalid={!!errors.sede_id}
                                    >
                                        <option value="" disabled>
                                            {t('form.sede.placeholder')}
                                        </option>
                                        {sedes.map((s) => (
                                            <option
                                                key={s.value}
                                                value={s.value}
                                            >
                                                {s.label}
                                            </option>
                                        ))}
                                    </NativeSelect>
                                    <InputError message={errors.sede_id} />
                                </div>
                            )}
                        </PortalCard>

                        <PortalCard
                            step={2}
                            title={t('form.requester.title')}
                            description={
                                anonymous
                                    ? t('form.requester.description_anonymous')
                                    : t('form.requester.description')
                            }
                        >
                            <label
                                htmlFor="anonymous"
                                className="mb-5 flex cursor-pointer items-start gap-3 rounded-xl border border-dashed p-4 has-data-[state=checked]:border-(--brand) has-data-[state=checked]:bg-(--brand-soft)"
                            >
                                <Checkbox
                                    id="anonymous"
                                    name="anonymous"
                                    value="1"
                                    checked={anonymous}
                                    onCheckedChange={(v) =>
                                        setAnonymous(v === true)
                                    }
                                    className="mt-0.5"
                                />
                                <span className="grid gap-0.5">
                                    <span className="text-sm font-semibold">
                                        {t('form.anonymous.label')}
                                    </span>
                                    <span className="text-xs text-zinc-500">
                                        {t('form.anonymous.help')}
                                    </span>
                                </span>
                            </label>

                            <div className="grid gap-5 sm:grid-cols-2">
                                {!anonymous && (
                                <div className="grid gap-2 sm:col-span-2">
                                    <Label htmlFor="requester_name">
                                        {t('form.requester.name')}
                                        <Required />
                                    </Label>
                                    <Input
                                        id="requester_name"
                                        name="requester_name"
                                        autoComplete="name"
                                        required
                                        aria-invalid={!!errors.requester_name}
                                    />
                                    <InputError
                                        message={errors.requester_name}
                                    />
                                </div>
                                )}

                                {schema.require_document && !anonymous && (
                                    <>
                                        <div className="grid content-start gap-2">
                                            <Label htmlFor="requester_document_type">
                                                {t('form.document.type')}
                                                <Required />
                                            </Label>
                                            <NativeSelect
                                                id="requester_document_type"
                                                name="requester_document_type"
                                                defaultValue={defaultDocumentType}
                                                onChange={(e) =>
                                                    setRequesterDocType(
                                                        e.target.value,
                                                    )
                                                }
                                                required
                                            >
                                                {documentTypes.map((d) => (
                                                    <option
                                                        key={d.value}
                                                        value={d.value}
                                                    >
                                                        {d.label}
                                                    </option>
                                                ))}
                                            </NativeSelect>
                                            <InputError
                                                message={
                                                    errors.requester_document_type
                                                }
                                            />
                                        </div>
                                        <div className="grid content-start gap-2">
                                            <Label htmlFor="requester_document">
                                                {t('form.document.number')}
                                                <Required />
                                            </Label>
                                            <Input
                                                id="requester_document"
                                                name="requester_document"
                                                inputMode={documentKeyboard(
                                                    requesterDocType,
                                                )}
                                                required
                                                aria-invalid={
                                                    !!errors.requester_document
                                                }
                                            />
                                            <InputError
                                                message={
                                                    errors.requester_document
                                                }
                                            />
                                        </div>
                                    </>
                                )}

                                <div className="grid content-start gap-2">
                                    <Label htmlFor="requester_email">
                                        {t('form.email')}
                                        {anonymous ? (
                                            <span className="font-normal text-zinc-500">
                                                {' '}
                                                {t('form.optional')}
                                            </span>
                                        ) : (
                                            <Required />
                                        )}
                                    </Label>
                                    <Input
                                        id="requester_email"
                                        name="requester_email"
                                        type="email"
                                        autoComplete="email"
                                        required={!anonymous}
                                        aria-invalid={!!errors.requester_email}
                                    />
                                    <InputError
                                        message={errors.requester_email}
                                    />
                                </div>
                                <div className="grid content-start gap-2">
                                    <Label htmlFor="requester_phone">
                                        {t('form.phone')}
                                        {schema.require_phone && !anonymous && (
                                            <Required />
                                        )}
                                    </Label>
                                    <Input
                                        id="requester_phone"
                                        name="requester_phone"
                                        type="tel"
                                        autoComplete="tel"
                                        required={
                                            schema.require_phone && !anonymous
                                        }
                                        aria-invalid={!!errors.requester_phone}
                                    />
                                    <InputError
                                        message={errors.requester_phone}
                                    />
                                </div>
                            </div>
                        </PortalCard>

                        {showPatient && (
                            <PortalCard
                                step={patientStep}
                                title={t('form.patient.title')}
                                description={t('form.patient.description')}
                            >
                                <fieldset>
                                    <legend className="text-sm font-medium">
                                        {t('form.patient.who')}
                                        <Required />
                                    </legend>
                                    <div
                                        role="radiogroup"
                                        className="mt-3 grid gap-3 sm:grid-cols-2"
                                    >
                                        {[
                                            {
                                                value: '1',
                                                title: t('form.patient.me'),
                                                text: t('form.patient.me_text'),
                                            },
                                            {
                                                value: '0',
                                                title: t('form.patient.other'),
                                                text: t('form.patient.other_text'),
                                            },
                                        ].map((option) => (
                                            <label
                                                key={option.value}
                                                className="flex cursor-pointer gap-3 rounded-xl border border-zinc-200 p-4 transition-all duration-200 hover:bg-zinc-50 active:scale-[0.99] has-checked:border-(--brand) has-checked:bg-(--brand-soft) has-checked:ring-1 has-checked:ring-(--brand)"
                                            >
                                                <input
                                                    type="radio"
                                                    name="requester_is_affected"
                                                    value={option.value}
                                                    onChange={() =>
                                                        setIsAffected(
                                                            option.value,
                                                        )
                                                    }
                                                    required
                                                    className="mt-1 accent-(--brand)"
                                                />
                                                <span>
                                                    <span className="block font-medium">
                                                        {option.title}
                                                    </span>
                                                    <span className="block text-xs text-zinc-500">
                                                        {option.text}
                                                    </span>
                                                </span>
                                            </label>
                                        ))}
                                    </div>
                                    <InputError
                                        message={errors.requester_is_affected}
                                        className="mt-2"
                                    />
                                </fieldset>

                                {isAffected === '0' && (
                                    <div className="portal-expand mt-5 grid gap-5 sm:grid-cols-2">
                                        <div className="grid gap-2 sm:col-span-2">
                                            <Label htmlFor="affected_name">
                                                {t('form.patient.name')}
                                                <Required />
                                            </Label>
                                            <Input
                                                id="affected_name"
                                                name="affected_name"
                                                required
                                                placeholder={t('form.patient.name_placeholder')}
                                                aria-invalid={
                                                    !!errors.affected_name
                                                }
                                            />
                                            <InputError
                                                message={errors.affected_name}
                                            />
                                        </div>
                                        <div className="grid content-start gap-2">
                                            <Label htmlFor="affected_document_type">
                                                {t('form.document.type')}
                                                <Required />
                                            </Label>
                                            <NativeSelect
                                                id="affected_document_type"
                                                name="affected_document_type"
                                                defaultValue={defaultDocumentType}
                                                required
                                                onChange={(e) =>
                                                    setAffectedDocType(
                                                        e.target.value,
                                                    )
                                                }
                                            >
                                                {patientDocumentTypes.map(
                                                    (d) => (
                                                        <option
                                                            key={d.value}
                                                            value={d.value}
                                                        >
                                                            {d.label}
                                                        </option>
                                                    ),
                                                )}
                                            </NativeSelect>
                                            <InputError
                                                message={
                                                    errors.affected_document_type
                                                }
                                            />
                                        </div>
                                        <div className="grid content-start gap-2">
                                            <Label htmlFor="affected_document">
                                                {t('form.document.number')}
                                                <Required />
                                            </Label>
                                            <Input
                                                id="affected_document"
                                                name="affected_document"
                                                inputMode={documentKeyboard(
                                                    affectedDocType,
                                                )}
                                                required
                                                aria-invalid={
                                                    !!errors.affected_document
                                                }
                                            />
                                            <InputError
                                                message={
                                                    errors.affected_document
                                                }
                                            />
                                        </div>
                                        <div className="grid content-start gap-2">
                                            <Label htmlFor="affected_phone">
                                                {t('form.patient.phone')}
                                            </Label>
                                            <Input
                                                id="affected_phone"
                                                name="affected_phone"
                                                type="tel"
                                                aria-invalid={
                                                    !!errors.affected_phone
                                                }
                                            />
                                            <InputError
                                                message={errors.affected_phone}
                                            />
                                        </div>
                                        <div className="grid content-start gap-2">
                                            <Label htmlFor="affected_email">
                                                {t('form.patient.email')}
                                            </Label>
                                            <Input
                                                id="affected_email"
                                                name="affected_email"
                                                type="email"
                                                aria-invalid={
                                                    !!errors.affected_email
                                                }
                                            />
                                            <InputError
                                                message={errors.affected_email}
                                            />
                                        </div>
                                        <div className="grid content-start gap-2 sm:col-span-2">
                                            <Label htmlFor="requester_relationship">
                                                {t('form.patient.relationship')}
                                            </Label>
                                            <Input
                                                id="requester_relationship"
                                                name="requester_relationship"
                                                maxLength={60}
                                                placeholder={t('form.patient.relationship_placeholder')}
                                                className="sm:max-w-sm"
                                                aria-invalid={
                                                    !!errors.requester_relationship
                                                }
                                            />
                                            <InputError
                                                message={
                                                    errors.requester_relationship
                                                }
                                            />
                                        </div>
                                    </div>
                                )}

                                <div className="mt-5 grid gap-5 border-t pt-5 sm:grid-cols-2">
                                    <div className="grid content-start gap-2">
                                        <Label htmlFor="eps">
                                            {t('form.health.eps')}
                                        </Label>
                                        <Input
                                            id="eps"
                                            name="eps"
                                            maxLength={120}
                                            placeholder={t('form.health.eps_placeholder')}
                                            aria-invalid={!!errors.eps}
                                        />
                                        <InputError message={errors.eps} />
                                    </div>
                                    <div className="grid content-start gap-2">
                                        <Label htmlFor="health_regime">
                                            {t('form.health.regime')}
                                        </Label>
                                        <NativeSelect
                                            id="health_regime"
                                            name="health_regime"
                                            defaultValue=""
                                            aria-invalid={
                                                !!errors.health_regime
                                            }
                                        >
                                            <option value="">
                                                {t('form.health.regime_placeholder')}
                                            </option>
                                            {healthRegimes.map((r) => (
                                                <option
                                                    key={r.value}
                                                    value={r.value}
                                                >
                                                    {r.label}
                                                </option>
                                            ))}
                                        </NativeSelect>
                                        <InputError
                                            message={errors.health_regime}
                                        />
                                    </div>
                                </div>
                            </PortalCard>
                        )}

                        {schema.fields.length > 0 && (
                            <PortalCard
                                step={fieldsStep}
                                title={t('form.extra.title')}
                                description={t('form.extra.description')}
                            >
                                <div className="grid gap-5 sm:grid-cols-2">
                                    {schema.fields.map((field) => (
                                        <DynamicField
                                            key={field.key}
                                            field={field}
                                            error={fieldError(
                                                errors,
                                                field.key,
                                            )}
                                        />
                                    ))}
                                </div>
                            </PortalCard>
                        )}

                        <PortalCard
                            step={detailStep}
                            title={t('form.detail.title')}
                            description={t('form.detail.description')}
                        >
                            <div className="grid gap-5">
                                {(schema.services.length > 0 ||
                                    schema.health_data) && (
                                    <div className="grid gap-5 sm:grid-cols-2">
                                        {schema.services.length > 0 && (
                                            <div className="grid content-start gap-2">
                                                <Label htmlFor="service">
                                                    {t('form.service.label')}
                                                </Label>
                                                <NativeSelect
                                                    id="service"
                                                    name="service"
                                                    defaultValue=""
                                                    aria-invalid={
                                                        !!errors.service
                                                    }
                                                >
                                                    <option value="">
                                                        {t('form.service.placeholder')}
                                                    </option>
                                                    {schema.services.map(
                                                        (service) => (
                                                            <option
                                                                key={service}
                                                                value={service}
                                                            >
                                                                {service}
                                                            </option>
                                                        ),
                                                    )}
                                                </NativeSelect>
                                                <InputError
                                                    message={errors.service}
                                                />
                                            </div>
                                        )}
                                        {schema.health_data && (
                                            <div className="grid content-start gap-2">
                                                <Label htmlFor="attended_on">
                                                    {t('form.health.attended_on')}
                                                </Label>
                                                <Input
                                                    id="attended_on"
                                                    name="attended_on"
                                                    type="date"
                                                    max={today}
                                                    aria-invalid={
                                                        !!errors.attended_on
                                                    }
                                                />
                                                <InputError
                                                    message={errors.attended_on}
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}
                                <div className="grid gap-2">
                                    <Label htmlFor="subject">
                                        {t('form.subject')}
                                        <Required />
                                    </Label>
                                    <Input
                                        id="subject"
                                        name="subject"
                                        maxLength={200}
                                        required
                                        placeholder={t('form.subject_placeholder')}
                                        aria-invalid={!!errors.subject}
                                    />
                                    <InputError message={errors.subject} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="description">
                                        {t('form.description')}
                                        <Required />
                                    </Label>
                                    <Textarea
                                        id="description"
                                        name="description"
                                        rows={6}
                                        minLength={20}
                                        maxLength={5000}
                                        required
                                        placeholder={t('form.description_placeholder')}
                                        aria-invalid={!!errors.description}
                                    />
                                    <InputError message={errors.description} />
                                </div>

                                {schema.allow_attachments && (
                                    <div className="grid gap-2">
                                        <Label>
                                            {t('form.attachments.label')}{' '}
                                            <span className="font-normal text-zinc-500">
                                                {t('form.attachments.max', {
                                                    count: schema.max_attachments,
                                                })}
                                            </span>
                                        </Label>
                                        <input
                                            ref={fileInput}
                                            type="file"
                                            name="attachments[]"
                                            multiple
                                            className="sr-only"
                                            id="attachments"
                                            accept={attachmentRules.mimes
                                                .map((m) => `.${m}`)
                                                .join(',')}
                                            onChange={(e) => {
                                                const picked = pickFiles(
                                                    files,
                                                    Array.from(
                                                        e.target.files ?? [],
                                                    ),
                                                    attachmentRules,
                                                    schema.max_attachments,
                                                    t,
                                                );
                                                setFileProblems(
                                                    picked.problems,
                                                );
                                                syncFiles(picked.files);
                                            }}
                                        />
                                        <label
                                            htmlFor="attachments"
                                            className="group flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed border-zinc-300 px-4 py-6 text-center text-sm transition-colors hover:border-(--brand) hover:bg-(--brand-soft) [input:focus-visible+&]:border-(--brand) [input:focus-visible+&]:ring-2 [input:focus-visible+&]:ring-(--brand)/40"
                                        >
                                            <Paperclip className="size-5 text-zinc-400 transition-transform duration-300 group-hover:-rotate-12 group-hover:text-(--brand)" />
                                            <span className="font-medium">
                                                {t('form.attachments.click')}
                                            </span>
                                            <span className="text-xs text-zinc-500">
                                                {describeLimits(
                                                    attachmentRules,
                                                    t,
                                                )}
                                            </span>
                                        </label>
                                        {files.length > 0 && (
                                            <ul className="divide-y rounded-lg border">
                                                {files.map((file, i) => (
                                                    <li
                                                        key={`${file.name}-${i}`}
                                                        className="portal-expand flex items-center gap-3 px-3 py-2 text-sm"
                                                    >
                                                        <FileText className="size-4 text-zinc-400" />
                                                        <span className="flex-1 truncate">
                                                            {file.name}
                                                        </span>
                                                        <span className="text-xs text-zinc-500">
                                                            {formatFileSize(
                                                                file.size,
                                                            )}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setFileProblems(
                                                                    [],
                                                                );
                                                                syncFiles(
                                                                    files.filter(
                                                                        (
                                                                            _,
                                                                            j,
                                                                        ) =>
                                                                            j !==
                                                                            i,
                                                                    ),
                                                                );
                                                            }}
                                                            className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                                                            aria-label={t('form.attachments.remove', {
                                                                name: file.name,
                                                            })}
                                                        >
                                                            <X className="size-4" />
                                                        </button>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                        {fileProblems.length > 0 && (
                                            <ul
                                                role="alert"
                                                className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
                                            >
                                                {fileProblems.map((problem) => (
                                                    <li key={problem}>
                                                        {problem}
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                        <InputError
                                            message={attachmentError(errors)}
                                        />
                                    </div>
                                )}
                            </div>
                        </PortalCard>

                        <PortalCard>
                            <label
                                htmlFor="privacy"
                                className="flex cursor-pointer items-start gap-3 text-sm"
                            >
                                <Checkbox
                                    id="privacy"
                                    name="privacy"
                                    value="1"
                                    className="mt-0.5"
                                />
                                <span className="text-zinc-700">
                                    {schema.privacy_text}
                                    {schema.privacy_policy_url && (
                                        <>
                                            {' '}
                                            <a
                                                href={schema.privacy_policy_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="font-medium text-(--brand) underline"
                                            >
                                                {t('form.privacy.link')}
                                            </a>
                                        </>
                                    )}
                                    <Required />
                                </span>
                            </label>
                            <InputError
                                message={errors.privacy}
                                className="mt-2"
                            />

                            {/* Aviso de la Supersalud: solo aplica en Colombia. */}
                            {schema.health_data && locale === 'es' && (
                                <p className="mt-5 flex gap-2 rounded-lg bg-zinc-50 p-3 text-xs text-zinc-600">
                                    <Info className="mt-px size-4 shrink-0 text-zinc-400" />
                                    <span>
                                        Si no obtienes respuesta de esta
                                        entidad, puedes presentar tu PQRD ante
                                        la Superintendencia Nacional de Salud
                                        por cualquiera de sus canales:{' '}
                                        <a
                                            href="https://www.supersalud.gov.co"
                                            target="_blank"
                                            rel="noreferrer"
                                            className="font-medium text-(--brand) underline"
                                        >
                                            www.supersalud.gov.co
                                        </a>
                                        .
                                    </span>
                                </p>
                            )}

                            {/* Campo trampa: invisible para las personas; los robots lo llenan. */}
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute -left-[10000px] size-px overflow-hidden"
                            >
                                <label htmlFor="website">
                                    No llenes este campo
                                </label>
                                <input
                                    id="website"
                                    name="website"
                                    type="text"
                                    tabIndex={-1}
                                    autoComplete="off"
                                />
                            </div>

                            {captcha && (
                                <div className="mt-5">
                                    <NotARobot error={errors.altcha} />
                                </div>
                            )}

                            <div className="mt-6 flex flex-col-reverse items-center justify-between gap-3 border-t pt-5 sm:flex-row">
                                <p className="text-xs text-zinc-500">
                                    {t('form.required_before')}{' '}
                                    <span className="text-red-600">*</span>{' '}
                                    {t('form.required_after')}
                                </p>
                                <Button
                                    type="submit"
                                    size="lg"
                                    disabled={processing}
                                    className="group w-full sm:w-auto"
                                >
                                    {processing ? (
                                        <Spinner />
                                    ) : (
                                        <Send className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                    )}
                                    {t('form.submit')}
                                </Button>
                            </div>
                        </PortalCard>
                    </>
                )}
            </Form>
        </>
    );
}

CreatePqrs.layout = {
    active: 'create',
    title: 'form.layout_title',
    description: 'form.layout_description',
};

/**
 * Teclado del celular para el número de documento: el pasaporte lleva
 * letras y el NIT un guion antes del dígito de verificación.
 */
function documentKeyboard(type: string): 'numeric' | 'text' {
    // Pasaporte, NIT y los documentos con letras de otros países.
    return ['PA', 'NIT', 'RG', 'RNE', 'ID', 'DL', 'TAX'].includes(type)
        ? 'text'
        : 'numeric';
}
