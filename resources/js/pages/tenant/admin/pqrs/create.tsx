import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    Building2,
    CalendarClock,
    CheckCircle2,
    ClipboardCheck,
    EyeOff,
    FilePlus2,
    FolderOpen,
    Hash,
    HeartPulse,
    Hourglass,
    IdCard,
    Inbox,
    ListChecks,
    Mail,
    MessageSquareText,
    Phone,
    Save,
    ShieldPlus,
    Siren,
    Stethoscope,
    Tag,
    UserRound,
    Users,
    MapPin,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import PqrsRegistrationController from '@/actions/App/Http/Controllers/Tenant/Admin/PqrsRegistrationController';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/pqrs/page-header';
import {
    CatalogSelect,
    ChoiceCard,
    Field,
    FieldGroup,
    FileDrop,
    LiveSummary,
    StepPanel,
    Stepper,
    SummaryCard,
    SwitchRow,
} from '@/components/pqrs/register-wizard';
import type { WizardStep } from '@/components/pqrs/register-wizard';
import { ChannelIcon, TypeIcon } from '@/components/pqrs/type-icon';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { NO_CITY, useSedeByCity } from '@/hooks/use-sede-by-city';
import type { SedeOption } from '@/hooks/use-sede-by-city';
import { describeLimits, pickFiles } from '@/lib/upload-limits';
import type { UploadRules } from '@/lib/upload-limits';
import admin from '@/routes/tenant/admin';
import type { Catalogs, Option } from '@/types';

type Classification = {
    value: string;
    label: string;
    type: string;
    type_label: string;
    risk: string | null;
    risk_label: string | null;
    /** ¿Se muestra en el portal? (las demás solo llegan por otros medios). */
    portal: boolean;
    /** Plazo de respuesta: «15 días hábiles», «24 horas»… */
    sla: string;
};

type Props = {
    sedes: SedeOption[];
    channels: Option[];
    classifications: Classification[];
    documentTypes: Option[];
    patientDocumentTypes: Option[];
    regimes: Option[];
    healthData: boolean;
    services: string[];
    catalogs: Catalogs;
    /** Motivo de reclamo → atributo de la calidad que le corresponde. */
    qualityByReason?: Record<string, string>;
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
    /** true = se cierra ya con la respuesta dada; false = queda abierta. */
    close_now: boolean;
    action_taken: string;
    response_at: string;
    attachments: File[];
};

type Errors = Record<string, string | undefined>;

const STEPS: WizardStep[] = [
    { title: 'Recepción', text: 'Dónde, cómo y cuándo llegó', icon: Inbox },
    {
        title: 'Peticionario y paciente',
        text: 'Quién radica y a quién atienden',
        icon: Users,
    },
    {
        title: 'Detalle de la PQRSF',
        text: 'Tipo, motivo y comentario',
        icon: MessageSquareText,
    },
    {
        title: 'Confirmación',
        text: 'Revisar y generar el radicado',
        icon: ClipboardCheck,
    },
];

/** Paso en el que se corrige cada campo (los demás son del paso 2). */
const STEP_OF: Record<string, number> = {
    sede_id: 1,
    channel: 1,
    received_at: 1,
    classification: 3,
    type: 3,
    risk_level: 3,
    description: 3,
    complaint_area: 3,
    complaint_reason: 3,
    claim_reason: 3,
    quality_attribute: 3,
    attachments: 3,
    close_now: 4,
    action_taken: 4,
    response_at: 4,
};

const stepOf = (field: string) => STEP_OF[field.split('.')[0]] ?? 2;

/** Fecha y hora local para <input type="datetime-local"> (YYYY-MM-DDTHH:mm). */
function nowLocal(): string {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());

    return d.toISOString().slice(0, 16);
}

/** «2026-12-29T09:48» → «29 dic 2026 · 09:48». */
function showLocal(value: string): string {
    if (!value) {
        return '—';
    }

    const [date, time] = value.split('T');
    const [y, m, d] = date.split('-').map(Number);
    const day = new Intl.DateTimeFormat('es', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(new Date(y, m - 1, d));

    return `${day} · ${time}`;
}

const labelOf = (options: Option[], value: string) =>
    options.find((o) => String(o.value) === value)?.label ?? '—';

/**
 * «Registrar PQRSF»: las que llegan por buzón, correo o radicado escrito.
 * Asistente de 4 pasos con los bloques del formato FO-127; cada paso revisa
 * lo obligatorio antes de seguir y el servidor valida todo al registrar.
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
    qualityByReason = {},
    attachmentRules,
    maxFiles,
}: Props) {
    const blank = (): FormData => ({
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
        close_now: false,
        action_taken: '',
        response_at: '',
        attachments: [],
    });
    const form = useForm<FormData>(blank());
    const { data, setData, processing } = form;
    const [step, setStep] = useState(1);
    const [completed, setCompleted] = useState(0);
    const [type, setType] = useState('');
    const [samePerson, setSamePerson] = useState(true);
    const [problems, setProblems] = useState<Errors>({});
    const [fileProblem, setFileProblem] = useState<string>();
    const [registered, setRegistered] = useState<string | null>(null);
    const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
    const formRef = useRef<HTMLFormElement>(null);
    const movedAt = useRef(0);

    const patientDocs = new Set(patientDocumentTypes.map((d) => d.value));
    // El paciente es quien radica: sus datos se copian al enviar.
    const copiesRequester = healthData && !data.anonymous && samePerson;
    const err: Errors = {
        ...(form.errors as Errors),
        ...problems,
    };

    const chosen = classifications.find((c) => c.value === data.classification);
    const typeCards = classifications.filter(
        (c, i, all) => all.findIndex((o) => o.type === c.type) === i,
    );
    const risks = classifications.filter(
        (c) => c.type === type && c.risk !== null,
    );
    const isQueja = type === 'queja';
    const isReclamo = type === 'reclamo';
    const isFelicitacion = type === 'felicitacion';
    const claimReasons = catalogs.claim_reasons.filter(
        (g) => g.items.length > 0,
    );
    // El atributo de la calidad sale del motivo del reclamo (si lo tiene).
    const derivedAttribute = isReclamo
        ? (qualityByReason[data.claim_reason] ?? null)
        : null;

    const clear = (...fields: string[]) => {
        setProblems((prev) =>
            Object.fromEntries(
                Object.entries(prev).filter(([k]) => !fields.includes(k)),
            ),
        );
        form.clearErrors(...(fields as (keyof FormData)[]));
    };

    /** Cambia un campo y le quita el error. */
    const set = <K extends keyof FormData>(field: K, value: FormData[K]) => {
        setData((prev) => ({ ...prev, [field]: value }));
        clear(field);
    };

    const chooseType = (next: string) => {
        const options = classifications.filter((c) => c.type === next);
        setType(next);
        set(
            'classification',
            options.length === 1 && options[0].risk === null
                ? options[0].value
                : '',
        );
        clear('classification', 'type', 'risk_level');
    };

    const toggleSamePerson = (same: boolean) => {
        setSamePerson(same);
        clear(
            'requester_document_type',
            'requester_document',
            'affected_document_type',
            'affected_document',
        );

        // P. ej. NIT: sirve para quien radica, pero no para un paciente.
        if (same && !patientDocs.has(data.requester_document_type)) {
            set('requester_document_type', '');
        }
    };

    /** Lo obligatorio de un paso (las mismas reglas del servidor). */
    const check = (n: number): Errors => {
        const found: Errors = {};
        const need = (field: keyof FormData, message: string) => {
            if (String(data[field] ?? '').trim() === '') {
                found[field] = message;
            }
        };
        const email = (field: 'requester_email' | 'affected_email') => {
            if (data[field] && !/^\S+@\S+\.\S+$/.test(data[field].trim())) {
                found[field] = 'Escribe un correo válido.';
            }
        };

        if (n === 1) {
            if (sedes.length > 0) {
                need('sede_id', 'Selecciona la sede.');
            }

            need('channel', 'Selecciona el canal de presentación.');
            need('received_at', 'Indica la fecha y hora de recibido.');

            if (data.received_at > nowLocal()) {
                found.received_at = 'La fecha de recibido no puede ser futura.';
            }
        }

        if (n === 2) {
            if (!data.anonymous) {
                need(
                    'requester_name',
                    'Escribe el nombre de quien radica o márcala como anónima.',
                );
                email('requester_email');

                if (copiesRequester) {
                    need(
                        'requester_document_type',
                        'Selecciona el documento: también es el del paciente.',
                    );
                }

                if (
                    data.requester_document_type !== '' &&
                    data.requester_document_type !== 'NR'
                ) {
                    need(
                        'requester_document',
                        'Escribe el número de identificación.',
                    );
                }

                if (healthData) {
                    if (!samePerson) {
                        need(
                            'affected_document_type',
                            'Selecciona el documento del paciente.',
                        );
                        email('affected_email');

                        if (data.affected_document_type !== 'NR') {
                            need(
                                'affected_document',
                                'Escribe el número de identificación.',
                            );
                        }
                    }

                    need('eps', 'Selecciona la EPS.');
                    need('health_regime', 'Selecciona el régimen.');
                }
            }

            if (services.length > 0) {
                need('service', 'Selecciona el programa de atención.');
            }
        }

        if (n === 3) {
            if (!data.classification) {
                found.classification = isReclamo
                    ? 'Selecciona el nivel de riesgo del reclamo.'
                    : 'Selecciona el tipo de solicitud.';
            }

            if (isQueja && catalogs.complaint_areas.length > 0) {
                need('complaint_area', 'Selecciona el área.');
            }

            if (isQueja && catalogs.complaint_reasons.length > 0) {
                need('complaint_reason', 'Selecciona el motivo de la queja.');
            }

            if (isReclamo && claimReasons.length > 0) {
                need('claim_reason', 'Selecciona el motivo del reclamo.');
            }

            if (
                isReclamo &&
                !derivedAttribute &&
                catalogs.quality_attributes.length > 0
            ) {
                need('quality_attribute', 'Selecciona el atributo.');
            }

            if (data.description.trim().length < 10) {
                found.description =
                    'Describe la solicitud (mínimo 10 caracteres).';
            }
        }

        if (n === 4 && data.close_now) {
            if (data.action_taken.trim().length < 5) {
                found.action_taken =
                    'Para cerrar el caso escribe la acción tomada.';
            }

            need('response_at', 'Indica cuándo se le respondió al usuario.');

            if (data.response_at && data.response_at < data.received_at) {
                found.response_at =
                    'La fecha de respuesta no puede ser anterior a la de recibido.';
            } else if (data.response_at > nowLocal()) {
                found.response_at =
                    'La fecha de respuesta no puede ser futura.';
            }
        }

        return found;
    };

    const show = (next: number) => {
        movedAt.current = Date.now();
        setStep(next);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    /** Deja a la vista el primer campo con error. */
    const reveal = (next: number, message: string) => {
        setStep(next);
        // Arriba: abajo taparía el botón «Siguiente paso».
        toast.error(message, { position: 'top-center' });
        setTimeout(() => {
            formRef.current
                ?.querySelector('[aria-invalid="true"], [data-invalid="true"]')
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 50);
    };

    /** Avanza hasta un paso si los anteriores están completos. */
    const goTo = (target: number) => {
        for (let n = step; n < target; n++) {
            const found = check(n);

            if (Object.keys(found).length > 0) {
                setProblems(found);
                reveal(n, 'Completa los campos marcados.');

                return;
            }
        }

        setProblems({});
        setCompleted((prev) => Math.max(prev, target - 1));
        show(target);
    };

    const send = () => {
        for (let n = 1; n <= STEPS.length; n++) {
            const found = check(n);

            if (Object.keys(found).length > 0) {
                setProblems(found);
                reveal(n, 'Completa los campos marcados.');

                return;
            }
        }

        form.transform((values) => ({
            ...values,
            // Lo que se escribió antes de marcarla como anónima no se envía.
            ...(values.anonymous && {
                requester_name: '',
                requester_document_type: '',
                requester_document: '',
                requester_phone: '',
                requester_email: '',
            }),
            ...(copiesRequester && {
                affected_name: values.requester_name,
                affected_document_type: values.requester_document_type,
                affected_document: values.requester_document,
                affected_phone: values.requester_phone,
                affected_email: values.requester_email,
            }),
        }));
        form.post(PqrsRegistrationController.store.url(), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: (page) => {
                const flash = page.flash as
                    | { registered?: string; registeredEmail?: string | null }
                    | undefined;
                setRegistered(flash?.registered ?? null);
                setRegisteredEmail(flash?.registeredEmail ?? null);
                restart();
            },
            onError: (errors) => {
                reveal(
                    Math.min(...Object.keys(errors).map(stepOf)),
                    'Revisa los campos marcados.',
                );
            },
        });
    };

    const restart = () => {
        setData(blank());
        form.clearErrors();
        setProblems({});
        setFileProblem(undefined);
        setType('');
        setSamePerson(true);
        setCompleted(0);
        show(1);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();

        // Un doble clic en «Siguiente» no debe registrar sin revisar.
        if (processing || Date.now() - movedAt.current < 600) {
            return;
        }

        if (step < STEPS.length) {
            goTo(step + 1);
        } else {
            send();
        }
    };

    const documentError =
        err.requester_document_type ??
        (copiesRequester ? err.affected_document_type : undefined);
    const numberError =
        err.requester_document ??
        (copiesRequester ? err.affected_document : undefined);
    const typeError = err.classification ?? err.type ?? err.risk_level;

    return (
        <>
            <Head title="Registrar PQRSF" />

            <form
                ref={formRef}
                onSubmit={submit}
                className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 md:p-6"
                noValidate
            >
                <PageHeader
                    icon={FilePlus2}
                    title="Registrar PQRSF"
                    description="Para las que llegan por buzón de sugerencias, correo electrónico o radicado escrito. Completa los 4 pasos."
                    actions={
                        <Button variant="outline" asChild>
                            <Link href={admin.pqrs.index()}>
                                <ArrowLeft />
                                Volver
                            </Link>
                        </Button>
                    }
                />

                <div className="grid flex-1 content-start gap-6 xl:grid-cols-[18rem_minmax(0,1fr)]">
                    <aside className="grid content-start gap-4 self-start xl:sticky xl:top-24">
                        <Stepper
                            steps={STEPS}
                            current={step}
                            completed={completed}
                            onSelect={goTo}
                        />
                        <LiveSummary
                            rows={[
                                {
                                    icon: Building2,
                                    label: 'Sede',
                                    value:
                                        sedes.find(
                                            (s) =>
                                                String(s.value) ===
                                                data.sede_id,
                                        )?.label ?? '',
                                },
                                {
                                    icon: Inbox,
                                    label: 'Canal',
                                    value:
                                        channels.find(
                                            (c) => c.value === data.channel,
                                        )?.label ?? '',
                                },
                                {
                                    icon: UserRound,
                                    label: 'Peticionario',
                                    value: data.anonymous
                                        ? 'Anónimo'
                                        : data.requester_name,
                                },
                                {
                                    icon: Tag,
                                    label: 'Tipo',
                                    value: chosen?.label ?? '',
                                },
                                {
                                    icon: Hourglass,
                                    label: 'Plazo de respuesta',
                                    value: chosen?.sla ?? '',
                                },
                            ]}
                        />
                    </aside>
                    <div className="flex min-w-0 flex-col gap-6">
                        {step === 1 && (
                            <StepPanel
                                step={1}
                                total={STEPS.length}
                                icon={Inbox}
                                title="Ubicación y recepción"
                                description="El plazo de respuesta se cuenta desde la fecha y hora de recibido."
                            >
                                <div
                                    className="grid gap-2"
                                    data-invalid={
                                        err.channel ? true : undefined
                                    }
                                >
                                    <p className="text-sm font-medium">
                                        Canal de presentación{' '}
                                        <span
                                            className="text-destructive"
                                            aria-hidden="true"
                                        >
                                            *
                                        </span>
                                    </p>
                                    <div
                                        role="radiogroup"
                                        aria-label="Canal de presentación"
                                        className="grid gap-3 sm:grid-cols-3"
                                    >
                                        {channels.map((c) => (
                                            <ChoiceCard
                                                key={c.value}
                                                selected={
                                                    data.channel === c.value
                                                }
                                                onSelect={() =>
                                                    set(
                                                        'channel',
                                                        String(c.value),
                                                    )
                                                }
                                                className="flex items-center gap-3 p-4 pr-9 text-left"
                                            >
                                                <span
                                                    aria-hidden
                                                    className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-(--panel-tint) text-(--panel-ink)"
                                                >
                                                    <ChannelIcon
                                                        channel={String(
                                                            c.value,
                                                        )}
                                                        className="size-5.5"
                                                    />
                                                </span>
                                                <span className="text-sm leading-tight font-semibold">
                                                    {c.label}
                                                </span>
                                            </ChoiceCard>
                                        ))}
                                    </div>
                                    <InputError message={err.channel} />
                                </div>
                                <div className="grid gap-5 md:grid-cols-2">
                                    <SedeFields
                                        sedes={sedes}
                                        value={data.sede_id}
                                        onChange={(id) => set('sede_id', id)}
                                        error={err.sede_id}
                                    />
                                    <Field
                                        label="Fecha y hora de apertura o recibido"
                                        error={err.received_at}
                                        hint="Se llena sola con la hora actual. Cámbiala si el buzón se abrió o el escrito llegó antes."
                                        required
                                    >
                                        <Input
                                            type="datetime-local"
                                            className="w-full"
                                            value={data.received_at}
                                            max={nowLocal()}
                                            onChange={(e) =>
                                                set(
                                                    'received_at',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </Field>
                                </div>
                            </StepPanel>
                        )}

                        {step === 2 && (
                            <StepPanel
                                step={2}
                                total={STEPS.length}
                                icon={Users}
                                title="Datos del peticionario y paciente"
                                description="Solo aparecen los campos que se necesitan según quién radica."
                            >
                                <SwitchRow
                                    checked={data.anonymous}
                                    onChange={(v) => {
                                        set('anonymous', v);
                                        setProblems({});
                                    }}
                                    title="Anónimo (no se identificó)"
                                    description={`No se piden datos del peticionario${healthData ? ' ni del paciente' : ''}. La respuesta se consulta en el portal con el radicado.`}
                                    icon={<EyeOff />}
                                />

                                {!data.anonymous && (
                                    <FieldGroup
                                        icon={UserRound}
                                        title="Quién radica"
                                    >
                                        <div className="grid gap-5 md:grid-cols-2">
                                            <Field
                                                icon={UserRound}
                                                label="Nombre y apellido"
                                                error={err.requester_name}
                                                required
                                                className="md:col-span-2"
                                            >
                                                <Input
                                                    value={data.requester_name}
                                                    maxLength={150}
                                                    placeholder="Ej. María Fernanda Gómez"
                                                    onChange={(e) =>
                                                        set(
                                                            'requester_name',
                                                            e.target.value,
                                                        )
                                                    }
                                                />
                                            </Field>
                                            <Field
                                                icon={IdCard}
                                                label="Tipo de documento"
                                                error={documentError}
                                                required={copiesRequester}
                                            >
                                                <NativeSelect
                                                    value={
                                                        data.requester_document_type
                                                    }
                                                    onChange={(e) => {
                                                        set(
                                                            'requester_document_type',
                                                            e.target.value,
                                                        );
                                                        clear(
                                                            'affected_document_type',
                                                            'requester_document',
                                                        );
                                                    }}
                                                >
                                                    <option value="">
                                                        {copiesRequester
                                                            ? 'Selecciona…'
                                                            : 'Sin documento'}
                                                    </option>
                                                    {documentTypes
                                                        .filter(
                                                            (d) =>
                                                                !copiesRequester ||
                                                                patientDocs.has(
                                                                    d.value,
                                                                ),
                                                        )
                                                        .map((d) => (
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
                                                icon={Hash}
                                                label="Número de identificación"
                                                error={numberError}
                                                required={
                                                    data.requester_document_type !==
                                                        '' &&
                                                    data.requester_document_type !==
                                                        'NR'
                                                }
                                            >
                                                <Input
                                                    value={
                                                        data.requester_document
                                                    }
                                                    maxLength={30}
                                                    disabled={
                                                        data.requester_document_type ===
                                                            '' ||
                                                        data.requester_document_type ===
                                                            'NR'
                                                    }
                                                    onChange={(e) => {
                                                        set(
                                                            'requester_document',
                                                            e.target.value,
                                                        );
                                                        clear(
                                                            'affected_document',
                                                        );
                                                    }}
                                                />
                                            </Field>
                                            <Field
                                                icon={Phone}
                                                label="Teléfono"
                                                error={err.requester_phone}
                                            >
                                                <Input
                                                    type="tel"
                                                    value={data.requester_phone}
                                                    maxLength={30}
                                                    placeholder="Ej. 310 456 7890"
                                                    onChange={(e) =>
                                                        set(
                                                            'requester_phone',
                                                            e.target.value,
                                                        )
                                                    }
                                                />
                                            </Field>
                                            <Field
                                                icon={Mail}
                                                label="Correo electrónico"
                                                error={err.requester_email}
                                                hint="Si lo deja, recibe el radicado y la respuesta por correo."
                                            >
                                                <Input
                                                    type="email"
                                                    value={data.requester_email}
                                                    maxLength={150}
                                                    placeholder="Ej. maria@correo.com"
                                                    onChange={(e) =>
                                                        set(
                                                            'requester_email',
                                                            e.target.value,
                                                        )
                                                    }
                                                />
                                            </Field>
                                        </div>
                                    </FieldGroup>
                                )}

                                {healthData && !data.anonymous && (
                                    <div className="border-t pt-7">
                                        <SwitchRow
                                            checked={samePerson}
                                            onChange={toggleSamePerson}
                                            title="El paciente afectado es la misma persona que radica"
                                            description="Desactívalo si un familiar, acudiente o tercero presenta la solicitud."
                                            icon={<HeartPulse />}
                                        />
                                    </div>
                                )}

                                {((healthData && !data.anonymous) ||
                                    services.length > 0) && (
                                    <FieldGroup
                                        icon={Stethoscope}
                                        title={
                                            healthData &&
                                            !data.anonymous &&
                                            !samePerson
                                                ? 'Datos del usuario o paciente afectado'
                                                : 'Datos de la atención'
                                        }
                                    >
                                        <div className="grid gap-5 md:grid-cols-2">
                                            {healthData &&
                                                !data.anonymous &&
                                                !samePerson && (
                                                    <>
                                                        <Field
                                                            icon={UserRound}
                                                            label="Nombre y apellido del paciente"
                                                            error={
                                                                err.affected_name
                                                            }
                                                            className="md:col-span-2"
                                                        >
                                                            <Input
                                                                value={
                                                                    data.affected_name
                                                                }
                                                                maxLength={150}
                                                                onChange={(e) =>
                                                                    set(
                                                                        'affected_name',
                                                                        e.target
                                                                            .value,
                                                                    )
                                                                }
                                                            />
                                                        </Field>
                                                        <Field
                                                            icon={IdCard}
                                                            label="Tipo de documento"
                                                            error={
                                                                err.affected_document_type
                                                            }
                                                            required
                                                        >
                                                            <NativeSelect
                                                                value={
                                                                    data.affected_document_type
                                                                }
                                                                onChange={(
                                                                    e,
                                                                ) => {
                                                                    set(
                                                                        'affected_document_type',
                                                                        e.target
                                                                            .value,
                                                                    );
                                                                    clear(
                                                                        'affected_document',
                                                                    );
                                                                }}
                                                            >
                                                                <option value="">
                                                                    Selecciona…
                                                                </option>
                                                                {patientDocumentTypes.map(
                                                                    (d) => (
                                                                        <option
                                                                            key={
                                                                                d.value
                                                                            }
                                                                            value={
                                                                                d.value
                                                                            }
                                                                        >
                                                                            {
                                                                                d.label
                                                                            }
                                                                        </option>
                                                                    ),
                                                                )}
                                                            </NativeSelect>
                                                        </Field>
                                                        <Field
                                                            icon={Hash}
                                                            label="Número de identificación"
                                                            error={
                                                                err.affected_document
                                                            }
                                                            required={
                                                                data.affected_document_type !==
                                                                'NR'
                                                            }
                                                        >
                                                            <Input
                                                                value={
                                                                    data.affected_document
                                                                }
                                                                maxLength={30}
                                                                disabled={
                                                                    data.affected_document_type ===
                                                                    'NR'
                                                                }
                                                                onChange={(e) =>
                                                                    set(
                                                                        'affected_document',
                                                                        e.target
                                                                            .value,
                                                                    )
                                                                }
                                                            />
                                                        </Field>
                                                        <Field
                                                            icon={Phone}
                                                            label="Teléfono"
                                                            error={
                                                                err.affected_phone
                                                            }
                                                        >
                                                            <Input
                                                                type="tel"
                                                                value={
                                                                    data.affected_phone
                                                                }
                                                                maxLength={30}
                                                                onChange={(e) =>
                                                                    set(
                                                                        'affected_phone',
                                                                        e.target
                                                                            .value,
                                                                    )
                                                                }
                                                            />
                                                        </Field>
                                                        <Field
                                                            icon={Mail}
                                                            label="Correo electrónico"
                                                            error={
                                                                err.affected_email
                                                            }
                                                        >
                                                            <Input
                                                                type="email"
                                                                value={
                                                                    data.affected_email
                                                                }
                                                                maxLength={150}
                                                                onChange={(e) =>
                                                                    set(
                                                                        'affected_email',
                                                                        e.target
                                                                            .value,
                                                                    )
                                                                }
                                                            />
                                                        </Field>
                                                    </>
                                                )}
                                            {healthData && !data.anonymous && (
                                                <>
                                                    <Field
                                                        icon={ShieldPlus}
                                                        label="EPS"
                                                        error={err.eps}
                                                        required
                                                    >
                                                        <CatalogSelect
                                                            items={catalogs.eps}
                                                            value={data.eps}
                                                            placeholder="Nombre de la EPS o «No refiere»"
                                                            onChange={(v) =>
                                                                set('eps', v)
                                                            }
                                                        />
                                                    </Field>
                                                    <Field
                                                        icon={ListChecks}
                                                        label="Régimen"
                                                        error={
                                                            err.health_regime
                                                        }
                                                        required
                                                    >
                                                        <NativeSelect
                                                            value={
                                                                data.health_regime
                                                            }
                                                            onChange={(e) =>
                                                                set(
                                                                    'health_regime',
                                                                    e.target
                                                                        .value,
                                                                )
                                                            }
                                                        >
                                                            <option value="">
                                                                Selecciona…
                                                            </option>
                                                            {regimes.map(
                                                                (r) => (
                                                                    <option
                                                                        key={
                                                                            r.value
                                                                        }
                                                                        value={
                                                                            r.value
                                                                        }
                                                                    >
                                                                        {
                                                                            r.label
                                                                        }
                                                                    </option>
                                                                ),
                                                            )}
                                                        </NativeSelect>
                                                    </Field>
                                                </>
                                            )}
                                            {services.length > 0 && (
                                                <Field
                                                    icon={Stethoscope}
                                                    label="Programa de atención"
                                                    error={err.service}
                                                    required
                                                    className="md:col-span-2"
                                                >
                                                    <CatalogSelect
                                                        items={services}
                                                        value={data.service}
                                                        onChange={(v) =>
                                                            set('service', v)
                                                        }
                                                    />
                                                </Field>
                                            )}
                                        </div>
                                    </FieldGroup>
                                )}
                            </StepPanel>
                        )}

                        {step === 3 && (
                            <StepPanel
                                step={3}
                                total={STEPS.length}
                                icon={MessageSquareText}
                                title="Detalle de la PQRSF"
                                description="Clasifica la solicitud y describe lo que pidió o contó el usuario."
                            >
                                <div
                                    className="grid gap-2"
                                    data-invalid={typeError ? true : undefined}
                                >
                                    <p className="text-sm font-medium">
                                        Tipo de solicitud{' '}
                                        <span
                                            className="text-destructive"
                                            aria-hidden="true"
                                        >
                                            *
                                        </span>
                                    </p>
                                    <div
                                        role="radiogroup"
                                        aria-label="Tipo de solicitud"
                                        className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
                                    >
                                        {typeCards.map((c) => (
                                            <ChoiceCard
                                                key={c.type}
                                                selected={type === c.type}
                                                onSelect={() =>
                                                    chooseType(c.type)
                                                }
                                                className="flex flex-col items-center gap-2 px-2 py-4 text-center"
                                            >
                                                <TypeIcon
                                                    type={c.type}
                                                    className="size-11"
                                                />
                                                <span className="text-sm leading-tight font-semibold">
                                                    {c.type_label}
                                                </span>
                                                <span className="text-xs text-muted-foreground">
                                                    {c.risk
                                                        ? 'Según el riesgo'
                                                        : c.sla}
                                                </span>
                                            </ChoiceCard>
                                        ))}
                                    </div>

                                    {risks.length > 0 && (
                                        <div className="mt-3 grid gap-3 rounded-xl border bg-muted/40 p-4">
                                            <p className="flex items-center gap-1.5 text-sm font-semibold">
                                                <Siren className="size-4 text-rose-600 dark:text-rose-400" />
                                                Nivel de riesgo del reclamo{' '}
                                                <span
                                                    className="text-destructive"
                                                    aria-hidden="true"
                                                >
                                                    *
                                                </span>
                                            </p>
                                            <div
                                                role="radiogroup"
                                                aria-label="Nivel de riesgo"
                                                className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
                                            >
                                                {risks.map((c) => (
                                                    <ChoiceCard
                                                        key={c.value}
                                                        selected={
                                                            data.classification ===
                                                            c.value
                                                        }
                                                        onSelect={() => {
                                                            set(
                                                                'classification',
                                                                c.value,
                                                            );
                                                            clear(
                                                                'type',
                                                                'risk_level',
                                                            );
                                                        }}
                                                        className="pr-8 text-left"
                                                    >
                                                        <span className="block text-sm leading-tight font-semibold">
                                                            {c.risk_label}
                                                        </span>
                                                        <span className="mt-1 block text-xs text-muted-foreground">
                                                            {c.sla}
                                                        </span>
                                                    </ChoiceCard>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    <InputError message={typeError} />
                                </div>

                                {isQueja && (
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Field
                                            icon={Building2}
                                            label="Área a la que va dirigida"
                                            error={err.complaint_area}
                                            required={
                                                catalogs.complaint_areas
                                                    .length > 0
                                            }
                                        >
                                            <CatalogSelect
                                                items={catalogs.complaint_areas}
                                                value={data.complaint_area}
                                                onChange={(v) =>
                                                    set('complaint_area', v)
                                                }
                                            />
                                        </Field>
                                        <Field
                                            icon={Tag}
                                            label="Motivo principal de la queja"
                                            error={err.complaint_reason}
                                            required={
                                                catalogs.complaint_reasons
                                                    .length > 0
                                            }
                                        >
                                            <CatalogSelect
                                                items={
                                                    catalogs.complaint_reasons
                                                }
                                                value={data.complaint_reason}
                                                onChange={(v) =>
                                                    set('complaint_reason', v)
                                                }
                                            />
                                        </Field>
                                    </div>
                                )}

                                {isReclamo && (
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Field
                                            icon={Tag}
                                            label="Motivo principal del reclamo"
                                            error={err.claim_reason}
                                            required={claimReasons.length > 0}
                                        >
                                            {claimReasons.length > 0 ? (
                                                <NativeSelect
                                                    value={data.claim_reason}
                                                    onChange={(e) => {
                                                        const reason =
                                                            e.target.value;
                                                        setData((prev) => ({
                                                            ...prev,
                                                            claim_reason:
                                                                reason,
                                                            quality_attribute:
                                                                qualityByReason[
                                                                    reason
                                                                ] ??
                                                                prev.quality_attribute,
                                                        }));
                                                        clear(
                                                            'claim_reason',
                                                            'quality_attribute',
                                                        );
                                                    }}
                                                >
                                                    <option value="">
                                                        Selecciona…
                                                    </option>
                                                    {claimReasons.map((g) => (
                                                        <optgroup
                                                            key={g.group}
                                                            label={g.group}
                                                        >
                                                            {g.items.map(
                                                                (item) => (
                                                                    <option
                                                                        key={
                                                                            item
                                                                        }
                                                                        value={
                                                                            item
                                                                        }
                                                                    >
                                                                        {item}
                                                                    </option>
                                                                ),
                                                            )}
                                                        </optgroup>
                                                    ))}
                                                </NativeSelect>
                                            ) : (
                                                <Input
                                                    value={data.claim_reason}
                                                    maxLength={150}
                                                    onChange={(e) =>
                                                        set(
                                                            'claim_reason',
                                                            e.target.value,
                                                        )
                                                    }
                                                />
                                            )}
                                        </Field>
                                        <Field
                                            icon={ListChecks}
                                            label="Atributo de la calidad"
                                            error={err.quality_attribute}
                                            required={
                                                catalogs.quality_attributes
                                                    .length > 0
                                            }
                                            hint={
                                                derivedAttribute
                                                    ? 'Se llena según el motivo del reclamo.'
                                                    : 'Solo aplica a los reclamos.'
                                            }
                                        >
                                            {derivedAttribute ? (
                                                <Input
                                                    value={derivedAttribute}
                                                    readOnly
                                                />
                                            ) : (
                                                <CatalogSelect
                                                    items={
                                                        catalogs.quality_attributes
                                                    }
                                                    value={
                                                        data.quality_attribute
                                                    }
                                                    onChange={(v) =>
                                                        set(
                                                            'quality_attribute',
                                                            v,
                                                        )
                                                    }
                                                />
                                            )}
                                        </Field>
                                    </div>
                                )}

                                <Field
                                    label="Resumen del comentario"
                                    error={err.description}
                                    hint={`${data.description.length.toLocaleString('es-CO')} de 5.000 caracteres`}
                                    required
                                >
                                    <Textarea
                                        rows={5}
                                        value={data.description}
                                        maxLength={5000}
                                        placeholder="Lo que escribió o dijo el usuario, con sus palabras."
                                        onChange={(e) =>
                                            set('description', e.target.value)
                                        }
                                    />
                                </Field>

                                <FileDrop
                                    files={data.attachments}
                                    accept={attachmentRules.mimes
                                        .map((m) => `.${m}`)
                                        .join(',')}
                                    hint={`P. ej. el escrito escaneado. Hasta ${maxFiles} archivos · ${describeLimits(attachmentRules)}`}
                                    error={
                                        fileProblem ??
                                        Object.entries(err).find(([k]) =>
                                            k.startsWith('attachments'),
                                        )?.[1]
                                    }
                                    onPick={(picked) => {
                                        const result = pickFiles(
                                            data.attachments,
                                            picked,
                                            attachmentRules,
                                            maxFiles,
                                        );
                                        set('attachments', result.files);
                                        setFileProblem(result.problems[0]);
                                    }}
                                    onRemove={(index) => {
                                        set(
                                            'attachments',
                                            data.attachments.filter(
                                                (_, i) => i !== index,
                                            ),
                                        );
                                        setFileProblem(undefined);
                                    }}
                                />
                            </StepPanel>
                        )}

                        {step === 4 && (
                            <StepPanel
                                step={4}
                                total={STEPS.length}
                                icon={ClipboardCheck}
                                title="Confirmación"
                                description="Revisa la información antes de generar el número de radicado."
                            >
                                <div className="flex items-center gap-4 rounded-xl bg-(--panel-tint) p-4 text-sm">
                                    <span className="panel-tile flex size-11 shrink-0 items-center justify-center rounded-xl">
                                        <Hourglass className="size-5" />
                                    </span>
                                    <div>
                                        <p className="text-base font-bold">
                                            Plazo de respuesta: {chosen?.sla}
                                        </p>
                                        <p>
                                            Se cuenta desde que se recibió (
                                            {showLocal(data.received_at)}).
                                        </p>
                                    </div>
                                </div>

                                <div className="grid gap-4 md:grid-cols-2">
                                    <SummaryCard
                                        title="Recepción"
                                        icon={Inbox}
                                        onEdit={() => goTo(1)}
                                        rows={[
                                            [
                                                'Sede',
                                                sedes.find(
                                                    (s) =>
                                                        String(s.value) ===
                                                        data.sede_id,
                                                )?.label ?? '—',
                                            ],
                                            [
                                                'Canal',
                                                labelOf(channels, data.channel),
                                            ],
                                            [
                                                'Recibida',
                                                showLocal(data.received_at),
                                            ],
                                        ]}
                                    />
                                    <SummaryCard
                                        title="Peticionario y paciente"
                                        icon={Users}
                                        onEdit={() => goTo(2)}
                                        rows={[
                                            [
                                                'Peticionario',
                                                data.anonymous
                                                    ? 'Anónimo'
                                                    : data.requester_name,
                                            ],
                                            ...(data.anonymous
                                                ? []
                                                : ([
                                                      [
                                                          'Correo',
                                                          data.requester_email ||
                                                              'Sin correo',
                                                      ],
                                                  ] as [string, string][])),
                                            ...(healthData && !data.anonymous
                                                ? ([
                                                      [
                                                          'Paciente',
                                                          samePerson
                                                              ? 'La misma persona'
                                                              : data.affected_name ||
                                                                data.affected_document ||
                                                                'No refiere',
                                                      ],
                                                      ['EPS', data.eps],
                                                      [
                                                          'Régimen',
                                                          labelOf(
                                                              regimes,
                                                              data.health_regime,
                                                          ),
                                                      ],
                                                  ] as [string, string][])
                                                : []),
                                            ...(services.length > 0
                                                ? ([
                                                      [
                                                          'Programa',
                                                          data.service,
                                                      ],
                                                  ] as [string, string][])
                                                : []),
                                        ]}
                                    />
                                    <SummaryCard
                                        title="Detalle de la PQRSF"
                                        icon={MessageSquareText}
                                        onEdit={() => goTo(3)}
                                        className="md:col-span-2"
                                        rows={[
                                            ['Tipo', chosen?.label ?? '—'],
                                            ...(isQueja
                                                ? ([
                                                      [
                                                          'Área',
                                                          data.complaint_area ||
                                                              '—',
                                                      ],
                                                      [
                                                          'Motivo',
                                                          data.complaint_reason ||
                                                              '—',
                                                      ],
                                                  ] as [string, string][])
                                                : []),
                                            ...(isReclamo
                                                ? ([
                                                      [
                                                          'Motivo',
                                                          data.claim_reason ||
                                                              '—',
                                                      ],
                                                      [
                                                          'Atributo de la calidad',
                                                          derivedAttribute ||
                                                              data.quality_attribute ||
                                                              '—',
                                                      ],
                                                  ] as [string, string][])
                                                : []),
                                            [
                                                'Adjuntos',
                                                data.attachments.length === 0
                                                    ? 'Ninguno'
                                                    : data.attachments
                                                          .map((f) => f.name)
                                                          .join(', '),
                                            ],
                                        ]}
                                    >
                                        <p className="mt-3 max-h-60 overflow-y-auto rounded-lg border bg-card p-3 text-sm break-words whitespace-pre-line">
                                            {data.description}
                                        </p>
                                    </SummaryCard>
                                </div>

                                <div className="grid gap-4 border-t pt-6">
                                    <div className="flex items-center gap-2.5">
                                        <CalendarClock className="size-5 text-(--panel-ink)" />
                                        <div>
                                            <h3 className="font-bold">
                                                Gestión y cierre
                                            </h3>
                                            <p className="text-sm text-muted-foreground">
                                                Déjala abierta para gestionarla
                                                después, o ciérrala si al
                                                usuario ya se le respondió.
                                            </p>
                                        </div>
                                    </div>
                                    <div
                                        role="radiogroup"
                                        aria-label="Estado del caso al registrarlo"
                                        className="grid gap-3 md:grid-cols-2"
                                    >
                                        {[
                                            {
                                                value: false,
                                                title: 'Dejar abierta',
                                                icon: FolderOpen,
                                                text: 'Queda «En trámite» con su plazo para gestionarla y cerrarla después.',
                                            },
                                            {
                                                value: true,
                                                title: 'Cerrar con respuesta',
                                                icon: CheckCircle2,
                                                text: 'Ya se le respondió al usuario: registra la acción tomada y la fecha real.',
                                            },
                                        ].map((option) => (
                                            <ChoiceCard
                                                key={String(option.value)}
                                                selected={
                                                    data.close_now ===
                                                    option.value
                                                }
                                                onSelect={() => {
                                                    set(
                                                        'close_now',
                                                        option.value,
                                                    );
                                                    clear(
                                                        'action_taken',
                                                        'response_at',
                                                    );
                                                }}
                                                className="p-4 pr-9 text-left"
                                            >
                                                <span className="flex items-center gap-2 font-semibold">
                                                    <option.icon className="size-5 text-(--panel-ink)" />
                                                    {option.title}
                                                </span>
                                                <span className="mt-1 block text-sm text-muted-foreground">
                                                    {option.text}
                                                </span>
                                            </ChoiceCard>
                                        ))}
                                    </div>
                                    {data.close_now && (
                                        <Field
                                            label="Fecha y hora de respuesta al usuario"
                                            error={err.response_at}
                                            required
                                        >
                                            <Input
                                                type="datetime-local"
                                                className="w-full md:max-w-sm"
                                                value={data.response_at}
                                                min={data.received_at}
                                                max={nowLocal()}
                                                onChange={(e) =>
                                                    set(
                                                        'response_at',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        </Field>
                                    )}
                                    <Field
                                        label={
                                            data.close_now
                                                ? 'Acción tomada: resumen concreto de la solución y respuesta'
                                                : 'Gestión inicial (opcional)'
                                        }
                                        error={err.action_taken}
                                        required={data.close_now}
                                        hint={
                                            !data.close_now
                                                ? 'Queda como nota interna en el historial. La respuesta y el cierre se registran después, desde el detalle de la PQRSF.'
                                                : isFelicitacion
                                                  ? `En felicitaciones basta con indicar cómo se agradeció o a quién se le comunicó.${data.requester_email ? ` Este texto se le envía por correo a ${data.requester_email}.` : ''}`
                                                  : data.requester_email
                                                    ? `Describe la acción concreta (qué se hizo, quién, cuándo). Este texto se le envía por correo a ${data.requester_email}.`
                                                    : 'Describe la acción concreta (qué se hizo, quién, cuándo). Evita frases genéricas como «se dio respuesta».'
                                        }
                                    >
                                        <Textarea
                                            rows={4}
                                            value={data.action_taken}
                                            maxLength={5000}
                                            onChange={(e) =>
                                                set(
                                                    'action_taken',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </Field>
                                </div>
                            </StepPanel>
                        )}

                        <div className="sticky bottom-4 z-10 mt-auto flex items-center justify-between gap-3 rounded-2xl border bg-card p-3 shadow-lg">
                            {step > 1 ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={processing}
                                    onClick={() => goTo(step - 1)}
                                >
                                    <ArrowLeft />
                                    Anterior
                                </Button>
                            ) : (
                                <Button type="button" variant="ghost" asChild>
                                    <Link href={admin.pqrs.index()}>
                                        Cancelar
                                    </Link>
                                </Button>
                            )}
                            <p className="hidden text-sm text-muted-foreground sm:block">
                                Los campos con{' '}
                                <span className="text-destructive">*</span> son
                                obligatorios
                            </p>
                            <Button
                                type="submit"
                                disabled={processing}
                                className="h-11 rounded-xl px-6 font-bold"
                            >
                                {step < STEPS.length ? (
                                    <>
                                        Siguiente paso
                                        <ArrowRight />
                                    </>
                                ) : (
                                    <>
                                        {processing ? <Spinner /> : <Save />}
                                        Registrar PQRSF
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>
                </div>
            </form>

            <Dialog
                open={registered !== null}
                onOpenChange={(open) => !open && setRegistered(null)}
            >
                <DialogContent className="rounded-2xl p-6 text-center sm:max-w-md sm:p-8">
                    <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                        <CheckCircle2 className="size-8" />
                    </span>
                    <div>
                        <DialogTitle className="text-xl">
                            PQRSF registrada con éxito
                        </DialogTitle>
                        <DialogDescription className="mt-1.5">
                            Ya quedó en el listado, con su radicado y su plazo.
                        </DialogDescription>
                    </div>
                    <div className="rounded-xl border bg-muted/40 p-4">
                        <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                            Número de radicado
                        </p>
                        <p className="mt-1 text-2xl font-bold tracking-tight break-words">
                            {registered}
                        </p>
                    </div>
                    <p className="text-sm text-muted-foreground">
                        {registeredEmail
                            ? `Se le envía un correo a ${registeredEmail}. Puede tardar unos minutos.`
                            : 'No se envió correo: no se escribió el correo del peticionario.'}
                    </p>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                        <Button
                            type="button"
                            onClick={() => setRegistered(null)}
                        >
                            Registrar otra
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href={admin.pqrs.show(registered ?? '-')}>
                                Ver la solicitud
                            </Link>
                        </Button>
                    </div>
                    <Link
                        href={admin.pqrs.index()}
                        className="text-sm font-medium text-muted-foreground hover:underline"
                    >
                        Volver a solicitudes
                    </Link>
                </DialogContent>
            </Dialog>
        </>
    );
}

RegisterPqrs.layout = {
    breadcrumbs: [
        { title: 'Resumen', href: admin.dashboard() },
        { title: 'Solicitudes PQRSF', href: admin.pqrs.index() },
        { title: 'Registrar', href: admin.pqrs.create() },
    ],
};

/** Ciudad y luego sede, como en el portal público. */
function SedeFields({
    sedes,
    value,
    onChange,
    error,
}: {
    sedes: SedeOption[];
    value: string;
    onChange: (value: string) => void;
    error?: string;
}) {
    const picker = useSedeByCity(sedes, value, onChange);

    return (
        <>
            {picker.usesCities && (
                <Field
                    icon={MapPin}
                    label="Ciudad"
                    error={
                        error && picker.needsCity
                            ? 'Selecciona la ciudad.'
                            : undefined
                    }
                    required
                >
                    <NativeSelect
                        value={picker.city}
                        onChange={(e) => picker.chooseCity(e.target.value)}
                    >
                        <option value="">Selecciona una ciudad</option>
                        {picker.cities.map((c) => (
                            <option key={c} value={c}>
                                {c === NO_CITY ? 'Otras sedes' : c}
                            </option>
                        ))}
                    </NativeSelect>
                </Field>
            )}
            <Field
                icon={Building2}
                label="Sede"
                error={picker.needsCity ? undefined : error}
                required={sedes.length > 0}
            >
                <NativeSelect
                    value={picker.sede}
                    onChange={(e) => picker.chooseSede(e.target.value)}
                    disabled={sedes.length === 0 || picker.needsCity}
                >
                    <option value="">
                        {sedes.length === 0
                            ? 'La empresa no tiene sedes'
                            : picker.needsCity
                              ? 'Primero elige la ciudad'
                              : 'Selecciona una sede'}
                    </option>
                    {picker.options.map((s) => (
                        <option key={s.value} value={s.value}>
                            {s.label}
                        </option>
                    ))}
                </NativeSelect>
            </Field>
        </>
    );
}
