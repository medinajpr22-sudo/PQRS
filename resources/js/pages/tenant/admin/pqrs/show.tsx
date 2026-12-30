import { Form, Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarDays,
    ClipboardList,
    FileText,
    HeartPulse,
    History,
    ListTree,
    Lock,
    Mail,
    MapPin,
    MessageSquareReply,
    Paperclip,
    Phone,
    RefreshCw,
    Send,
    Sparkles,
    StickyNote,
    Tags,
    Timer,
    Undo2,
    UserCheck,
    UserRound,
    Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import PqrsActivityController from '@/actions/App/Http/Controllers/Tenant/Admin/PqrsActivityController';
import PqrsController from '@/actions/App/Http/Controllers/Tenant/Admin/PqrsController';
import InputError from '@/components/input-error';
import { AttachmentList } from '@/components/pqrs/attachment-list';
import { DueDate } from '@/components/pqrs/due-date';
import { SectionTitle } from '@/components/pqrs/section-title';
import {
    OverdueBadge,
    RiskBadge,
    StatusBadge,
} from '@/components/pqrs/status-badge';
import { ChannelIcon, TypeIcon } from '@/components/pqrs/type-icon';
import { WritingHelp } from '@/components/pqrs/writing-help';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import {
    formatDate,
    formatDateTime,
    formatHours,
} from '@/lib/format';
import { NO_CITY, useSedeByCity } from '@/hooks/use-sede-by-city';
import type { SedeOption } from '@/hooks/use-sede-by-city';
import { responseTemplates, suggestedTemplate } from '@/lib/response-templates';
import type { CompanyTemplate } from '@/lib/response-templates';
import type { ResponseTemplate } from '@/lib/response-templates';
import { describeLimits, pickFiles } from '@/lib/upload-limits';
import type { UploadRules } from '@/lib/upload-limits';
import { cn } from '@/lib/utils';
import admin from '@/routes/tenant/admin';
import type {
    AttachmentItem,
    Option,
    PqrsActivityItem,
    PqrsListItem,
    StaffOption,
    StatusTransition,
} from '@/types';

type Props = {
    /** Plantillas de respuesta rápida de la empresa. */
    companyTemplates?: CompanyTemplate[];
    pqrs: PqrsListItem & {
        channel: string;
        channel_label: string | null;
        /** Cuándo se recibió (el plazo se cuenta desde aquí). */
        received_at: string;
        /** Quién la registró desde el panel (nulo si llegó por el portal). */
        registered_by: string | null;
        management: {
            complaint_area?: string;
            reason_group?: string;
            reason?: string;
            quality_attribute?: string;
        } | null;
        /** Tiene correo o código para entrar a la consulta pública. */
        can_track: boolean;
        /** Al responder se pide la fecha real de respuesta al usuario. */
        asks_response_date: boolean;
        requester_document_type: string | null;
        requester_document_type_label: string | null;
        requester_document: string | null;
        requester_phone: string | null;
        is_anonymous?: boolean;
        health: {
            requester_is_affected: boolean | null;
            relationship: string | null;
            affected_name: string | null;
            affected_document: string | null;
            affected_phone: string | null;
            affected_email: string | null;
            eps: string | null;
            health_regime: string | null;
            service: string | null;
            attended_on: string | null;
        } | null;
        description: string;
        extra_fields: {
            key: string;
            label: string;
            type: string;
            value: unknown;
        }[];
        responded_at: string | null;
        closed_at: string | null;
        /** «24 horas», «15 días hábiles»… */
        sla_label: string | null;
        attachments: AttachmentItem[];
        activities: PqrsActivityItem[];
    };
    transitions: StatusTransition[];
    staff: StaffOption[];
    canAssignOthers: boolean;
    /** Con responsable, solo él o un administrador cambian el estado. */
    canChangeStatus: boolean;
    attachmentRules: UploadRules;
    /** Archivos por respuesta o nota. */
    maxFiles: number;
    /** Falso si su responsable fue desactivado o ya no tiene la sede. */
    assigneeAvailable: boolean;
    sedes: SedeOption[];
    /** Clasificaciones a las que se puede reclasificar («reclamo:vital»…). */
    types: Option[];
    /** Clasificación actual (mismo formato que types). */
    classification?: string;
    /** Listas para tipificar (solo quejas y reclamos). */
    typification?: Typification | null;
};

type Typification = {
    complaint_areas: string[];
    complaint_reasons: string[];
    claim_reasons: { group: string; items: string[] }[];
    quality_attributes: string[];
    /** Motivo de reclamo → atributo de la calidad que le corresponde. */
    quality_by_reason: Record<string, string>;
};

const ACTIVITY: Record<
    PqrsActivityItem['type'],
    { label: string; icon: typeof FileText; className: string }
> = {
    created: {
        label: 'Radicación',
        icon: FileText,
        className: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
    },
    status_changed: {
        label: 'Cambio de estado',
        icon: RefreshCw,
        className: 'bg-muted text-muted-foreground',
    },
    note: {
        label: 'Nota interna',
        icon: StickyNote,
        className:
            'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    },
    response: {
        label: 'Respuesta al ciudadano',
        icon: MessageSquareReply,
        className:
            'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
    },
    assigned: {
        label: 'Asignación',
        icon: UserCheck,
        className:
            'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
    },
    sede_changed: {
        label: 'Traslado de sede',
        icon: MapPin,
        className:
            'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
    },
    type_changed: {
        label: 'Reclasificación',
        icon: Tags,
        className:
            'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    },
};

export default function PqrsShow({
    pqrs,
    transitions,
    staff,
    canAssignOthers,
    canChangeStatus,
    attachmentRules,
    maxFiles,
    assigneeAvailable,
    sedes,
    types,
    classification,
    typification = null,
    companyTemplates = [],
}: Props) {
    const { auth, errors, tenant, name: appName } = usePage().props;
    // Si el responsable actual fue desactivado, igual debe aparecer en la lista.
    const staffOptions: StaffOption[] =
        pqrs.assignee && !staff.some((s) => s.value === pqrs.assignee?.id)
            ? [
                  ...staff,
                  {
                      value: pqrs.assignee.id,
                      label: `${pqrs.assignee.name} (inactivo)`,
                  },
              ]
            : staff;
    const [selectedMode, setMode] = useState<'response' | 'note'>('response');
    const [pending, setPending] = useState<StatusTransition | null>(null);
    const [reason, setReason] = useState('');
    const [saving, setSaving] = useState(false);
    const [confirmTake, setConfirmTake] = useState(false);
    const [fileProblem, setFileProblem] = useState<string | null>(null);
    const [assignOpen, setAssignOpen] = useState(false);
    const isMine = pqrs.assignee?.id === auth.user.id;
    // Un agente solo puede asumir una solicitud libre; el administrador, cualquiera.
    // Libre también si su responsable ya no puede atenderla.
    const canTake =
        !isMine && (!pqrs.assignee || !assigneeAvailable || canAssignOthers);
    const isOpen = pqrs.status === 'radicada' || pqrs.status === 'en_tramite';
    const isClosed = pqrs.status === 'cerrada';
    // Una PQRSF cerrada solo admite notas internas: hay que reabrirla para
    // responder. Se deriva del estado actual para que el formulario cambie
    // apenas se cierra la solicitud, sin recargar la página.
    const mode = isClosed ? 'note' : selectedMode;

    // «Ayuda a redactar»: el mensaje es un campo libre del formulario, así
    // que la plantilla se escribe directo en él y se puede deshacer.
    const bodyRef = useRef<HTMLTextAreaElement>(null);
    const selectAfterPick = useRef<[number, number] | null>(null);
    const [draft, setDraft] = useState<{
        title: string;
        previous: string;
    } | null>(null);
    const templates = useMemo(
        () =>
            responseTemplates(
                {
                    requesterName: pqrs.requester_name,
                    radicado: pqrs.radicado,
                    filedAt: pqrs.created_at,
                    type: pqrs.type,
                    typeLabel: pqrs.type_label,
                    subject: pqrs.subject,
                    companyName: tenant?.name ?? appName,
                    agentName: auth.user.name,
                },
                companyTemplates,
            ),
        [pqrs, tenant, appName, auth.user.name, companyTemplates],
    );
    // Los textos por completar de las tres plantillas: se revisan siempre,
    // no solo los de la última elegida (p. ej. tras «Deshacer» puede volver
    // el texto de otra plantilla, o alguien pegar una).
    const placeholders = useMemo(
        () => [...new Set(templates.flatMap((t) => t.placeholders))],
        [templates],
    );

    // Mientras queden textos [entre corchetes] de una plantilla, el navegador
    // no deja enviar la respuesta (para no mandarle eso al ciudadano). En
    // una nota interna no se exige.
    useEffect(() => {
        if (bodyRef.current) {
            syncPlaceholders(
                bodyRef.current,
                mode === 'response' ? placeholders : [],
            );
        }
    }, [mode, draft, placeholders]);

    const applyTemplate = (template: ResponseTemplate) => {
        const el = bodyRef.current;

        if (!el) {
            return;
        }

        setDraft({
            title: template.title,
            previous: el.value,
        });
        el.value = template.body;

        // Al cerrarse el menú, el primer texto por completar queda
        // seleccionado, listo para escribir encima.
        const first = template.placeholders[0];
        const start = first ? template.body.indexOf(first) : 0;
        selectAfterPick.current = [start, first ? start + first.length : 0];
    };

    const focusTemplate = (): boolean => {
        const el = bodyRef.current;
        const range = selectAfterPick.current;
        selectAfterPick.current = null;

        if (!el || !range) {
            return false;
        }

        el.focus();
        el.setSelectionRange(...range);

        return true;
    };

    const undoTemplate = () => {
        const el = bodyRef.current;

        if (el && draft) {
            el.value = draft.previous;
            el.setCustomValidity('');
            el.focus();
        }

        setDraft(null);
    };

    const changeStatus = (status: string, withReason?: string) => {
        setSaving(true);
        router.patch(
            admin.pqrs.status.url(pqrs.radicado),
            { status, reason: withReason ?? null },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setPending(null);
                    setReason('');
                },
                onFinish: () => setSaving(false),
            },
        );
    };

    const onSelectStatus = (value: string) => {
        const transition = transitions.find((t) => t.value === value);

        if (!transition) {
            return;
        }

        if (transition.requires_reason) {
            setPending(transition);
        } else {
            changeStatus(transition.value);
        }
    };

    const assign = (userId: number | null) =>
        router.patch(
            admin.pqrs.assign.url(pqrs.radicado),
            { assigned_to: userId },
            { preserveScroll: true },
        );

    const attachmentUrl = (id: number) =>
        admin.pqrs.attachments.show({ pqrs: pqrs.radicado, attachment: id })
            .url;
    const previewUrl = (id: number) =>
        admin.pqrs.attachments.preview({ pqrs: pqrs.radicado, attachment: id })
            .url;

    return (
        <>
            <Head title={pqrs.radicado} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <Card className="flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-4">
                        <TypeIcon
                            type={pqrs.type}
                            className="hidden size-14 rounded-2xl sm:flex"
                        />
                        <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="font-mono text-2xl font-semibold tracking-tight">
                                    {pqrs.radicado}
                                </h1>
                                <StatusBadge
                                    status={pqrs.status}
                                    label={pqrs.status_label}
                                />
                                {pqrs.is_overdue && <OverdueBadge />}
                                {pqrs.risk_level && (
                                    <RiskBadge
                                        level={pqrs.risk_level}
                                        label={pqrs.risk_label ?? ''}
                                    />
                                )}
                            </div>
                            <p className="line-clamp-2 break-words text-muted-foreground">
                                <span className="font-semibold text-foreground">
                                    {pqrs.type_label}
                                </span>{' '}
                                · {pqrs.subject}
                            </p>
                            <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                <span className="flex items-center gap-1.5">
                                    <CalendarDays className="size-3.5" />
                                    {formatDateTime(pqrs.received_at)}
                                </span>
                                <span className="flex items-center gap-1.5">
                                    <ChannelIcon
                                        channel={pqrs.channel}
                                        className="size-3.5"
                                    />
                                    {pqrs.channel_label ?? pqrs.channel}
                                </span>
                                <span className="flex items-center gap-1.5">
                                    <MapPin className="size-3.5" />
                                    {pqrs.sede?.name ?? 'Sin sede'}
                                </span>
                            </p>
                        </div>
                    </div>
                    <Button
                        variant="outline"
                        asChild
                        className="self-start sm:self-center"
                    >
                        <Link href={admin.pqrs.index()}>
                            <ArrowLeft />
                            Volver a solicitudes
                        </Link>
                    </Button>
                </Card>

                <Dialog
                    open={pending !== null}
                    onOpenChange={(open) => {
                        if (!open) {
                            setPending(null);
                            setReason('');
                        }
                    }}
                >
                    <DialogContent>
                        <DialogTitle>
                            {isOpen
                                ? 'Cerrar sin respuesta'
                                : 'Reabrir la solicitud'}
                        </DialogTitle>
                        <DialogDescription>
                            El motivo queda en el historial y el ciudadano lo
                            verá en la consulta de su radicado.
                        </DialogDescription>
                        <form
                            className="space-y-3"
                            onSubmit={(e) => {
                                e.preventDefault();

                                if (pending) {
                                    changeStatus(pending.value, reason);
                                }
                            }}
                        >
                            <Textarea
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                rows={4}
                                required
                                minLength={5}
                                placeholder={
                                    isOpen
                                        ? 'Ej.: Solicitud duplicada del radicado …'
                                        : 'Ej.: El ciudadano indica que la respuesta no resolvió su caso.'
                                }
                                aria-invalid={!!errors.reason}
                            />
                            <InputError
                                message={errors.reason ?? errors.status}
                            />
                            <DialogFooter className="gap-2">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={() => setPending(null)}
                                >
                                    Cancelar
                                </Button>
                                <Button type="submit" disabled={saving}>
                                    {saving && <Spinner />}
                                    Confirmar
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                <Dialog open={confirmTake} onOpenChange={setConfirmTake}>
                    <DialogContent>
                        <DialogTitle>¿Quieres ser el responsable?</DialogTitle>
                        <DialogDescription>
                            {pqrs.assignee
                                ? `Esta solicitud está a cargo de ${pqrs.assignee.name}. Para responder, pasará a estar a tu cargo.`
                                : 'Para responder al ciudadano debes ser el responsable de esta solicitud. Quedará a tu cargo y se enviará tu respuesta.'}
                        </DialogDescription>
                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setConfirmTake(false)}
                            >
                                Cancelar
                            </Button>
                            <Button type="submit" form="pqrs-reply">
                                <UserCheck />
                                Ser responsable y enviar
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {canAssignOthers && (
                    <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
                        <DialogContent>
                            <DialogTitle>Asignar a otra persona</DialogTitle>
                            <DialogDescription>
                                Solo aparecen las personas con acceso a la sede
                                de esta solicitud. Recibirán un correo con el
                                aviso.
                            </DialogDescription>
                            <NativeSelect
                                aria-label="Responsable"
                                value={pqrs.assignee?.id ?? ''}
                                onChange={(e) => {
                                    assign(
                                        e.target.value
                                            ? Number(e.target.value)
                                            : null,
                                    );
                                    setAssignOpen(false);
                                }}
                            >
                                <option value="">Sin responsable</option>
                                {staffOptions.map((s) => (
                                    <option key={s.value} value={s.value}>
                                        {s.label}
                                        {s.value === auth.user.id
                                            ? ' (yo)'
                                            : ''}
                                    </option>
                                ))}
                            </NativeSelect>
                        </DialogContent>
                    </Dialog>
                )}

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="space-y-6 lg:col-span-2">
                        <Card>
                            <CardHeader>
                                <SectionTitle
                                    icon={FileText}
                                    title="Descripción de la solicitud"
                                />
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <p className="text-sm leading-relaxed whitespace-pre-line">
                                    {pqrs.description}
                                </p>
                                {pqrs.attachments.length > 0 && (
                                    <div>
                                        <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground uppercase">
                                            <Paperclip className="size-3.5" />
                                            Adjuntos del solicitante
                                        </p>
                                        <AttachmentList
                                            files={pqrs.attachments}
                                            urlFor={attachmentUrl}
                                            previewUrlFor={previewUrl}
                                        />
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <SectionTitle
                                        icon={MessageSquareReply}
                                        title="Gestionar"
                                    />
                                    <div className="flex flex-wrap items-center gap-2">
                                        <div className="inline-flex rounded-lg bg-muted p-1 text-sm max-sm:w-full">
                                            {(
                                                ['response', 'note'] as const
                                            ).map((m) => (
                                                <button
                                                    key={m}
                                                    type="button"
                                                    onClick={() => setMode(m)}
                                                    disabled={
                                                        m === 'response' &&
                                                        isClosed
                                                    }
                                                    title={
                                                        m === 'response' &&
                                                        isClosed
                                                            ? 'Reabre la solicitud para responder'
                                                            : undefined
                                                    }
                                                    className={cn(
                                                        'flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                                                        mode === m
                                                            ? 'bg-background shadow-sm'
                                                            : 'text-muted-foreground hover:text-foreground',
                                                    )}
                                                >
                                                    {m === 'response' ? (
                                                        <MessageSquareReply className="size-4" />
                                                    ) : (
                                                        <Lock className="size-4" />
                                                    )}
                                                    {m === 'response'
                                                        ? 'Responder al ciudadano'
                                                        : 'Nota interna'}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {/* Las dos acciones de todos los días, juntas y a la vista. */}
                                <div className="flex flex-wrap items-center gap-2">
                                    <NativeSelect
                                        aria-label="Cambiar estado"
                                        value=""
                                        disabled={
                                            saving ||
                                            transitions.length === 0 ||
                                            !canChangeStatus
                                        }
                                        title={
                                            canChangeStatus
                                                ? 'Cambiar el estado de la solicitud'
                                                : 'Solo el responsable o un administrador pueden cambiar el estado.'
                                        }
                                        onChange={(e) =>
                                            onSelectStatus(e.target.value)
                                        }
                                        className="h-8 w-56 font-medium"
                                    >
                                        <option value="" disabled>
                                            Cambiar estado…
                                        </option>
                                        {transitions.map((t) => (
                                            <option
                                                key={t.value}
                                                value={t.value}
                                            >
                                                {isClosed &&
                                                t.value === 'en_tramite'
                                                    ? 'Reabrir (En trámite)'
                                                    : t.label}
                                                {t.requires_reason
                                                    ? ' · pide motivo'
                                                    : ''}
                                            </option>
                                        ))}
                                    </NativeSelect>
                                    {mode === 'response' && (
                                        <WritingHelp
                                            templates={templates}
                                            suggested={suggestedTemplate(
                                                pqrs.type,
                                                companyTemplates,
                                            )}
                                            onPick={applyTemplate}
                                            onClosed={focusTemplate}
                                        />
                                    )}
                                </div>
                                {!pending && (
                                    <InputError message={errors.status} />
                                )}
                                <Form
                                    {...PqrsActivityController.store.form(
                                        pqrs.radicado,
                                    )}
                                    id="pqrs-reply"
                                    options={{ preserveScroll: true }}
                                    resetOnSuccess
                                    onSuccess={() => {
                                        setDraft(null);
                                        setFileProblem(null);
                                    }}
                                    onFinish={() => setConfirmTake(false)}
                                    className="space-y-3"
                                >
                                    {({ processing, errors }) => (
                                        <>
                                            <input
                                                type="hidden"
                                                name="type"
                                                value={mode}
                                            />
                                            {mode === 'response' &&
                                                !isMine &&
                                                canTake && (
                                                    <input
                                                        type="hidden"
                                                        name="take"
                                                        value="1"
                                                    />
                                                )}
                                            <Textarea
                                                ref={bodyRef}
                                                name="body"
                                                rows={draft ? 14 : 6}
                                                required
                                                placeholder={
                                                    mode === 'response'
                                                        ? `Cordial saludo, ${pqrs.requester_name}…`
                                                        : 'Escribe una nota visible solo para el equipo…'
                                                }
                                                onInput={(e) => {
                                                    if (mode === 'response') {
                                                        syncPlaceholders(
                                                            e.currentTarget,
                                                            placeholders,
                                                        );
                                                    }
                                                }}
                                                aria-invalid={!!errors.body}
                                            />
                                            {mode === 'response' && draft && (
                                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-800 dark:border-violet-900 dark:bg-violet-950/60 dark:text-violet-200">
                                                    <p className="flex items-center gap-2">
                                                        <Sparkles className="size-4 shrink-0" />
                                                        <span>
                                                            Plantilla «
                                                            {draft.title}».
                                                            Completa o borra los
                                                            textos entre
                                                            [corchetes] antes de
                                                            enviar.
                                                        </span>
                                                    </p>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={undoTemplate}
                                                        className="text-violet-800 hover:bg-violet-100 dark:text-violet-200 dark:hover:bg-violet-900"
                                                    >
                                                        <Undo2 />
                                                        Deshacer
                                                    </Button>
                                                </div>
                                            )}
                                            <InputError message={errors.body} />
                                            {mode === 'response' &&
                                                pqrs.asks_response_date && (
                                                        <div className="grid gap-1.5 sm:max-w-sm">
                                                            <label
                                                                htmlFor="responded-at"
                                                                className="text-sm font-medium"
                                                            >
                                                                Fecha y hora real de respuesta al usuario{' '}
                                                                <span className="text-destructive">*</span>
                                                            </label>
                                                            {/* Al enviar una respuesta, el campo vuelve a quedar vacío. */}
                                                            <Input
                                                                key={pqrs.activities.length}
                                                                id="responded-at"
                                                                type="datetime-local"
                                                                name="responded_at"
                                                                required
                                                                min={toLocalInput(pqrs.received_at)}
                                                                max={toLocalInput(new Date())}
                                                                placeholder="Elige la fecha y la hora"
                                                                className="h-11 rounded-xl"
                                                                aria-invalid={!!errors.responded_at}
                                                            />
                                                            <p className="text-xs text-muted-foreground">
                                                                Cuándo se le respondió. Si le respondes en este momento, elige «Ahora».
                                                            </p>
                                                            <InputError message={errors.responded_at} />
                                                        </div>
                                                    )}
                                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                                <div className="space-y-1">
                                                    <input
                                                        type="file"
                                                        name="attachments[]"
                                                        multiple
                                                        accept={attachmentRules.mimes
                                                            .map((m) => `.${m}`)
                                                            .join(',')}
                                                        onChange={(e) => {
                                                            // El navegador no deja enviar mientras
                                                            // haya un archivo que el servidor rechazaría.
                                                            const { problems } =
                                                                pickFiles(
                                                                    [],
                                                                    Array.from(
                                                                        e.target
                                                                            .files ??
                                                                            [],
                                                                    ),
                                                                    attachmentRules,
                                                                    maxFiles,
                                                                );
                                                            e.target.setCustomValidity(
                                                                problems[0] ??
                                                                    '',
                                                            );
                                                            setFileProblem(
                                                                problems[0] ??
                                                                    null,
                                                            );
                                                        }}
                                                        aria-describedby="reply-files-hint"
                                                        className="text-sm text-muted-foreground max-w-full file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-(--panel-tint) file:px-4 file:py-2 file:text-sm file:font-semibold file:text-(--panel-ink)"
                                                    />
                                                    <p
                                                        id="reply-files-hint"
                                                        className="text-xs text-muted-foreground"
                                                    >
                                                        Hasta {maxFiles}{' '}
                                                        archivos ·{' '}
                                                        {describeLimits(
                                                            attachmentRules,
                                                        )}
                                                    </p>
                                                </div>
                                                <Button
                                                    type={
                                                        mode === 'response' &&
                                                        !isMine
                                                            ? 'button'
                                                            : 'submit'
                                                    }
                                                    disabled={
                                                        processing ||
                                                        (mode === 'response' &&
                                                            !isMine &&
                                                            !canTake)
                                                    }
                                                    onClick={(e) => {
                                                        if (
                                                            mode !==
                                                                'response' ||
                                                            isMine
                                                        ) {
                                                            return;
                                                        }

                                                        // Antes de pedir que sea responsable, revisa que el mensaje esté completo.
                                                        if (
                                                            e.currentTarget.form?.reportValidity()
                                                        ) {
                                                            setConfirmTake(
                                                                true,
                                                            );
                                                        }
                                                    }}
                                                >
                                                    {processing ? (
                                                        <Spinner />
                                                    ) : mode === 'response' ? (
                                                        <Send />
                                                    ) : (
                                                        <StickyNote />
                                                    )}
                                                    {mode === 'response'
                                                        ? 'Enviar respuesta'
                                                        : 'Guardar nota'}
                                                </Button>
                                            </div>
                                            <InputError
                                                message={
                                                    fileProblem ??
                                                    Object.entries(errors).find(
                                                        ([k]) =>
                                                            k.startsWith(
                                                                'attachments',
                                                            ),
                                                    )?.[1]
                                                }
                                            />
                                            {mode === 'response' &&
                                                !isMine &&
                                                !canTake && (
                                                    <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
                                                        Esta solicitud está a
                                                        cargo de{' '}
                                                        {pqrs.assignee?.name}.
                                                        Solo esa persona o un
                                                        administrador pueden
                                                        responderla.
                                                    </p>
                                                )}
                                            <p className="text-xs text-muted-foreground">
                                                {mode === 'response'
                                                    ? `${pqrs.requester_email ? `La respuesta se envía a ${pqrs.requester_email}` : 'No dejó correo: no se le envía nada'}, ${pqrs.can_track ? 'queda visible en la consulta pública' : 'entrégale la respuesta por otro medio'} y la solicitud pasa a «Terminada».`
                                                    : 'Las notas internas no son visibles para el ciudadano.'}
                                            </p>
                                        </>
                                    )}
                                </Form>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <SectionTitle
                                    icon={History}
                                    title="Historial"
                                />
                            </CardHeader>
                            <CardContent>
                                <ol className="relative space-y-6 before:absolute before:top-2 before:bottom-2 before:left-4 before:w-px before:bg-border">
                                    {pqrs.activities.map((a) => {
                                        const meta = ACTIVITY[a.type];

                                        return (
                                            <li
                                                key={a.id}
                                                className="relative flex gap-4"
                                            >
                                                <span
                                                    className={cn(
                                                        'relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full ring-4 ring-card',
                                                        meta.className,
                                                    )}
                                                >
                                                    <meta.icon className="size-4" />
                                                </span>
                                                <div className="min-w-0 flex-1 pt-1">
                                                    <p className="text-sm">
                                                        <span className="font-medium">
                                                            {meta.label}
                                                        </span>
                                                        {a.user && (
                                                            <span className="text-muted-foreground">
                                                                {' '}
                                                                · {a.user.name}
                                                            </span>
                                                        )}
                                                        <span className="ml-2 text-xs text-muted-foreground">
                                                            {formatDateTime(
                                                                a.created_at,
                                                            )}
                                                        </span>
                                                        {a.responded_at && (
                                                            <span className="ml-2 text-xs text-muted-foreground">
                                                                · respondida al
                                                                usuario el{' '}
                                                                {formatDateTime(
                                                                    a.responded_at,
                                                                )}
                                                            </span>
                                                        )}
                                                    </p>
                                                    {a.body && (
                                                        <p
                                                            className={cn(
                                                                'mt-1 text-sm whitespace-pre-line',
                                                                a.type ===
                                                                    'response' ||
                                                                    a.type ===
                                                                        'note'
                                                                    ? 'rounded-lg border bg-muted/40 p-3'
                                                                    : 'text-muted-foreground',
                                                            )}
                                                        >
                                                            {a.body}
                                                        </p>
                                                    )}
                                                    {a.attachments.length >
                                                        0 && (
                                                        <div className="mt-2">
                                                            <AttachmentList
                                                                files={
                                                                    a.attachments
                                                                }
                                                                urlFor={
                                                                    attachmentUrl
                                                                }
                                                                previewUrlFor={previewUrl}
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ol>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="space-y-6">
                        <Card>
                            <CardHeader>
                                <SectionTitle icon={Timer} title="Plazos" />
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {isOpen && pqrs.due_at && (
                                    <DueProgress
                                        from={pqrs.received_at}
                                        to={pqrs.due_at}
                                        state={pqrs.due_state}
                                    />
                                )}
                                <dl className="grid gap-3 text-sm">
                                    <Row
                                        label={
                                            pqrs.channel === 'web'
                                                ? 'Radicada'
                                                : 'Recibida'
                                        }
                                        value={formatDateTime(pqrs.received_at)}
                                    />
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-muted-foreground">
                                            Vence
                                        </dt>
                                        <dd className="text-right">
                                            <DueDate
                                                dueAt={pqrs.due_at}
                                                overdue={pqrs.is_overdue}
                                                open={isOpen}
                                            />
                                        </dd>
                                    </div>
                                    {pqrs.sla_label && (
                                        <Row
                                            label="Plazo"
                                            value={pqrs.sla_label}
                                        />
                                    )}
                                    {pqrs.hours_open !== undefined && (
                                        <Row
                                            label={
                                                isOpen
                                                    ? 'Abierta hace'
                                                    : 'Tiempo de respuesta'
                                            }
                                            value={formatHours(pqrs.hours_open)}
                                        />
                                    )}
                                    {pqrs.answered_on_time !== undefined &&
                                        pqrs.answered_on_time !== null && (
                                            <Row
                                                label="Cumplimiento"
                                                value={
                                                    pqrs.answered_on_time
                                                        ? 'Respondida en el plazo'
                                                        : 'Respondida fuera del plazo'
                                                }
                                            />
                                        )}
                                    <Row
                                        label="Respondida"
                                        value={
                                            pqrs.responded_at
                                                ? formatDate(pqrs.responded_at)
                                                : 'Pendiente'
                                        }
                                    />
                                    {pqrs.closed_at && (
                                        <Row
                                            label="Terminada"
                                            value={formatDate(pqrs.closed_at)}
                                        />
                                    )}
                                    <Row
                                        label="Canal"
                                        value={
                                            pqrs.channel_label ?? pqrs.channel
                                        }
                                    />
                                    {pqrs.registered_by && (
                                        <Row
                                            label="Registrada por"
                                            value={`${pqrs.registered_by} · ${formatDateTime(pqrs.created_at)}`}
                                        />
                                    )}
                                </dl>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <SectionTitle
                                    icon={Zap}
                                    title="Gestión rápida"
                                />
                            </CardHeader>
                            <CardContent className="divide-y text-sm">
                                <div className="space-y-2 py-4 first:pt-0 last:pb-0">
                                    <p className="text-xs font-medium text-muted-foreground">
                                        Responsable
                                    </p>
                                    <p className="flex items-center gap-2 font-medium">
                                        <UserCheck className="size-4 text-muted-foreground" />
                                        {pqrs.assignee
                                            ? `${pqrs.assignee.name}${isMine ? ' (yo)' : ''}`
                                            : 'Sin responsable'}
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        {canTake && (
                                            <Button
                                                size="sm"
                                                onClick={() =>
                                                    assign(auth.user.id)
                                                }
                                            >
                                                <UserCheck />
                                                Ser responsable
                                            </Button>
                                        )}
                                        {isMine && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => assign(null)}
                                            >
                                                Dejar de ser responsable
                                            </Button>
                                        )}
                                        {canAssignOthers && (
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() =>
                                                    setAssignOpen(true)
                                                }
                                            >
                                                Asignar a otra persona
                                            </Button>
                                        )}
                                    </div>
                                    <InputError message={errors.assigned_to} />
                                </div>
                                <div className="space-y-2 py-4 first:pt-0 last:pb-0">
                                    <p className="text-xs font-medium text-muted-foreground">
                                        Sede
                                    </p>
                                    <p className="flex items-center gap-2 font-medium">
                                        <MapPin className="size-4 text-muted-foreground" />
                                        {pqrs.sede?.name ?? 'Sin sede'}
                                    </p>
                                    {canChangeStatus && (
                                        <SedeTransfer
                                            radicado={pqrs.radicado}
                                            sedes={sedes.filter(
                                                (s) =>
                                                    s.value !== pqrs.sede?.id,
                                            )}
                                            hasSede={pqrs.sede !== null}
                                        />
                                    )}
                                </div>
                                <div className="space-y-2 py-4 first:pt-0 last:pb-0">
                                    <p className="text-xs font-medium text-muted-foreground">
                                        Tipo de solicitud
                                    </p>
                                    <p className="flex items-center gap-2 font-medium">
                                        <Tags className="size-4 text-muted-foreground" />
                                        {pqrs.type_label}
                                    </p>
                                    {canChangeStatus && (
                                        <TypeChange
                                            radicado={pqrs.radicado}
                                            options={types.filter(
                                                (t) =>
                                                    t.value !==
                                                    (classification ??
                                                        pqrs.type),
                                            )}
                                        />
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <SectionTitle
                                    icon={UserRound}
                                    title="Solicitante"
                                />
                            </CardHeader>
                            <CardContent className="space-y-3 text-sm">
                                <p className="flex items-center gap-2 font-medium">
                                    <UserRound className="size-4 text-muted-foreground" />
                                    {pqrs.requester_name}
                                </p>
                                {pqrs.requester_document && (
                                    <p className="text-muted-foreground">
                                        {pqrs.requester_document_type_label ??
                                            pqrs.requester_document_type}{' '}
                                        <span className="text-foreground">
                                            {pqrs.requester_document}
                                        </span>
                                    </p>
                                )}
                                {pqrs.is_anonymous && (
                                    <p className="w-fit rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                                        Radicada de forma anónima
                                    </p>
                                )}
                                {pqrs.requester_email ? (
                                    <a
                                        href={`mailto:${pqrs.requester_email}`}
                                        className="flex items-center gap-2 hover:underline"
                                    >
                                        <Mail className="size-4 text-muted-foreground" />
                                        {pqrs.requester_email}
                                    </a>
                                ) : (
                                    <p className="flex items-center gap-2 text-muted-foreground">
                                        <Mail className="size-4" />
                                        Sin correo
                                    </p>
                                )}
                                {pqrs.requester_phone && (
                                    <a
                                        href={`tel:${pqrs.requester_phone}`}
                                        className="flex items-center gap-2 hover:underline"
                                    >
                                        <Phone className="size-4 text-muted-foreground" />
                                        {pqrs.requester_phone}
                                    </a>
                                )}
                            </CardContent>
                        </Card>

                        {pqrs.health && <HealthCard health={pqrs.health} />}

                        {(pqrs.management || typification) && (
                            <Card>
                                <CardHeader>
                                    <SectionTitle
                                        icon={ListTree}
                                        title="Tipificación"
                                    />
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {!pqrs.management && (
                                        <p className="text-sm text-muted-foreground">
                                            {pqrs.type === 'reclamo'
                                                ? 'Falta el motivo del reclamo y su atributo de la calidad.'
                                                : 'Falta el área y el motivo de la queja.'}
                                        </p>
                                    )}
                                    <dl className="grid gap-3 text-sm">
                                        {pqrs.management?.complaint_area && (
                                            <Row
                                                label="Área"
                                                value={
                                                    pqrs.management
                                                        .complaint_area
                                                }
                                            />
                                        )}
                                        {pqrs.management?.reason && (
                                            <Row
                                                label="Motivo"
                                                value={
                                                    pqrs.management.reason_group
                                                        ? `${pqrs.management.reason_group} · ${pqrs.management.reason}`
                                                        : pqrs.management.reason
                                                }
                                            />
                                        )}
                                        {pqrs.management?.quality_attribute && (
                                            <Row
                                                label="Atributo de la calidad"
                                                value={
                                                    pqrs.management
                                                        .quality_attribute
                                                }
                                            />
                                        )}
                                    </dl>
                                    {typification && canChangeStatus && (
                                        <TypificationEdit
                                            radicado={pqrs.radicado}
                                            type={pqrs.type}
                                            lists={typification}
                                            current={pqrs.management ?? null}
                                        />
                                    )}
                                </CardContent>
                            </Card>
                        )}

                        {pqrs.extra_fields.length > 0 && (
                            <Card>
                                <CardHeader>
                                    <SectionTitle
                                        icon={ClipboardList}
                                        title="Información adicional"
                                    />
                                </CardHeader>
                                <CardContent>
                                    <dl className="grid gap-3 text-sm">
                                        {pqrs.extra_fields.map((f) => (
                                            <div key={f.key}>
                                                <dt className="text-xs text-muted-foreground">
                                                    {f.label}
                                                </dt>
                                                <dd className="font-medium">
                                                    {displayValue(
                                                        f.type,
                                                        f.value,
                                                    )}
                                                </dd>
                                            </div>
                                        ))}
                                    </dl>
                                </CardContent>
                            </Card>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}

function displayValue(type: string, value: unknown): string {
    if (value === null || value === undefined || value === '') {
        return '—';
    }

    if (type === 'checkbox') {
        return value ? 'Sí' : 'No';
    }

    if (type === 'date' && typeof value === 'string') {
        return formatDate(`${value}T12:00:00`);
    }

    if (typeof value === 'object') {
        return JSON.stringify(value);
    }

    return String(value as string | number | boolean);
}

/** Cuánto del plazo ha pasado, con el color del semáforo. */
function DueProgress({
    from,
    to,
    state,
}: {
    from: string;
    to: string;
    state?: string;
}) {
    const start = new Date(from).getTime();
    const end = new Date(to).getTime();
    const [now] = useState(() => Date.now());
    const used =
        end > start
            ? Math.min(
                  100,
                  Math.max(
                      3,
                      Math.round(((now - start) / (end - start)) * 100),
                  ),
              )
            : 100;
    const look = {
        overdue: { label: 'Vencida', bar: 'bg-red-600' },
        due_soon: { label: 'Por vencer', bar: 'bg-amber-400' },
    }[state ?? ''] ?? { label: 'En plazo', bar: 'bg-emerald-500' };

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-semibold">
                    <span
                        aria-hidden
                        className={cn('size-2.5 rounded-full', look.bar)}
                    />
                    {look.label}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                    {used}% del plazo
                </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                <div
                    className={cn('h-full rounded-full', look.bar)}
                    style={{ width: `${used}%` }}
                />
            </div>
        </div>
    );
}

function HealthCard({
    health,
}: {
    health: NonNullable<Props['pqrs']['health']>;
}) {
    const care = [
        { label: 'Servicio', value: health.service },
        {
            label: 'Fecha de atención',
            value: health.attended_on
                ? formatDate(`${health.attended_on}T12:00:00`)
                : null,
        },
        { label: 'EPS', value: health.eps },
        { label: 'Régimen', value: health.health_regime },
    ].filter((row): row is { label: string; value: string } => !!row.value);

    return (
        <Card>
            <CardHeader>
                <SectionTitle icon={HeartPulse} title="Paciente y atención" />
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
                {health.requester_is_affected === true && (
                    <p className="flex items-center gap-2 text-muted-foreground">
                        <HeartPulse className="size-4" />
                        El solicitante es el paciente afectado.
                    </p>
                )}
                {health.requester_is_affected === false && (
                    <div className="space-y-3">
                        <p className="flex items-center gap-2 font-medium">
                            <HeartPulse className="size-4 text-muted-foreground" />
                            {health.affected_name}
                        </p>
                        {health.affected_document && (
                            <p className="text-muted-foreground">
                                {health.affected_document}
                            </p>
                        )}
                        {health.affected_email && (
                            <a
                                href={`mailto:${health.affected_email}`}
                                className="flex items-center gap-2 hover:underline"
                            >
                                <Mail className="size-4 text-muted-foreground" />
                                {health.affected_email}
                            </a>
                        )}
                        {health.affected_phone && (
                            <a
                                href={`tel:${health.affected_phone}`}
                                className="flex items-center gap-2 hover:underline"
                            >
                                <Phone className="size-4 text-muted-foreground" />
                                {health.affected_phone}
                            </a>
                        )}
                        <p className="text-muted-foreground">
                            Lo radicó otra persona
                            {health.relationship
                                ? ` (parentesco: ${health.relationship})`
                                : ''}
                            .
                        </p>
                    </div>
                )}
                {care.length > 0 && (
                    <dl className="grid gap-3 border-t pt-4 first:border-t-0 first:pt-0">
                        {care.map((row) => (
                            <Row
                                key={row.label}
                                label={row.label}
                                value={row.value}
                            />
                        ))}
                    </dl>
                )}
            </CardContent>
        </Card>
    );
}

/**
 * Marca el mensaje como incompleto mientras tenga textos de la plantilla
 * sin llenar; el navegador muestra el aviso al intentar enviar.
 */
function syncPlaceholders(el: HTMLTextAreaElement, placeholders: string[]) {
    const pending = placeholders.find((p) => el.value.includes(p));

    el.setCustomValidity(
        pending
            ? `Completa o borra los textos entre [corchetes] de la plantilla. Falta: ${pending}`
            : '',
    );
}

/** Fecha y hora local para el selector («2026-12-30T08:23»). */
function toLocalInput(value: string | Date): string {
    const d = new Date(value);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());

    return d.toISOString().slice(0, 16);
}

function Row({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-medium">{value}</dd>
        </div>
    );
}

PqrsShow.layout = {
    breadcrumbs: [
        { title: 'Resumen', href: admin.dashboard() },
        { title: 'Solicitudes', href: admin.pqrs.index() },
    ],
};

/**
 * Trasladar la PQRSF a otra sede (p. ej. el paciente eligió la equivocada).
 */
function SedeTransfer({
    radicado,
    sedes,
    hasSede,
}: {
    radicado: string;
    sedes: SedeOption[];
    hasSede: boolean;
}) {
    const [open, setOpen] = useState(false);
    const picker = useSedeByCity(sedes);

    if (sedes.length === 0) {
        return null;
    }

    if (!open) {
        return (
            <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
                {hasSede ? 'Trasladar a otra sede' : 'Asignar una sede'}
            </Button>
        );
    }

    return (
        <Form
            {...PqrsController.changeSede.form(radicado)}
            options={{ preserveScroll: true }}
            onSuccess={() => setOpen(false)}
            className="space-y-3"
        >
            {({ processing, errors }) => (
                <>
                    {picker.usesCities && (
                        <NativeSelect
                            aria-label="Ciudad"
                            value={picker.city}
                            onChange={(e) => picker.chooseCity(e.target.value)}
                        >
                            <option value="">Elige la ciudad…</option>
                            {picker.cities.map((c) => (
                                <option key={c} value={c}>
                                    {c === NO_CITY ? 'Otras sedes' : c}
                                </option>
                            ))}
                        </NativeSelect>
                    )}
                    <NativeSelect
                        name="sede_id"
                        aria-label="Sede"
                        value={picker.sede}
                        onChange={(e) => picker.chooseSede(e.target.value)}
                        disabled={picker.needsCity}
                    >
                        <option value="">
                            {picker.needsCity
                                ? 'Primero elige la ciudad'
                                : 'Elige la sede…'}
                        </option>
                        {picker.options.map((s) => (
                            <option key={s.value} value={s.value}>
                                {s.label}
                            </option>
                        ))}
                    </NativeSelect>
                    <InputError message={errors.sede_id} />
                    <Textarea
                        name="reason"
                        rows={2}
                        placeholder="Motivo (opcional). Ej.: el paciente se atiende en Yopal."
                    />
                    <InputError message={errors.reason} />
                    <p className="text-xs text-muted-foreground">
                        Si el responsable no atiende la nueva sede, la solicitud
                        queda sin responsable.
                    </p>
                    <div className="flex gap-2">
                        <Button
                            type="submit"
                            size="sm"
                            disabled={processing || picker.sede === ''}
                        >
                            {processing && <Spinner />}
                            Trasladar
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setOpen(false)}
                        >
                            Cancelar
                        </Button>
                    </div>
                </>
            )}
        </Form>
    );
}

function TypeChange({
    radicado,
    options,
}: {
    radicado: string;
    options: Option[];
}) {
    const [open, setOpen] = useState(false);

    if (options.length === 0) {
        return null;
    }

    if (!open) {
        return (
            <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
                Reclasificar
            </Button>
        );
    }

    return (
        <Form
            {...PqrsController.changeType.form(radicado)}
            options={{ preserveScroll: true }}
            onSuccess={() => setOpen(false)}
            className="space-y-3"
        >
            {({ processing, errors }) => (
                <>
                    <NativeSelect name="type" required defaultValue="">
                        <option value="" disabled>
                            Elige el tipo correcto…
                        </option>
                        {options.map((o) => (
                            <option key={o.value} value={o.value}>
                                {o.label}
                            </option>
                        ))}
                    </NativeSelect>
                    <InputError message={errors.type} />
                    <Textarea
                        name="reason"
                        rows={2}
                        placeholder="Motivo (opcional). Ej.: la radicó como queja pero es una felicitación."
                    />
                    <InputError message={errors.reason} />
                    <p className="text-xs text-muted-foreground">
                        La fecha de vencimiento se recalcula con el plazo del
                        nuevo tipo (en los reclamos, con el de su nivel de
                        riesgo).
                    </p>
                    <div className="flex gap-2">
                        <Button type="submit" size="sm" disabled={processing}>
                            {processing && <Spinner />}
                            Reclasificar
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setOpen(false)}
                        >
                            Cancelar
                        </Button>
                    </div>
                </>
            )}
        </Form>
    );
}

/**
 * Área y motivo de una queja, o motivo y atributo de la calidad de un
 * reclamo. En los reclamos el atributo se precarga con el que le
 * corresponde al motivo (lista de la empresa); si el motivo no tiene uno,
 * se elige a mano.
 */
function TypificationEdit({
    radicado,
    type,
    lists,
    current,
}: {
    radicado: string;
    type: string;
    lists: Typification;
    current: {
        complaint_area?: string;
        reason?: string;
        quality_attribute?: string;
    } | null;
}) {
    const [open, setOpen] = useState(false);
    const [claimReason, setClaimReason] = useState(
        type === 'reclamo' ? (current?.reason ?? '') : '',
    );
    const [attribute, setAttribute] = useState(
        current?.quality_attribute ?? '',
    );
    const derived = lists.quality_by_reason[claimReason] ?? null;
    const isClaim = type === 'reclamo';

    if (!open) {
        return (
            <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
                {current ? 'Editar tipificación' : 'Completar tipificación'}
            </Button>
        );
    }

    return (
        <Form
            {...PqrsController.updateTypification.form(radicado)}
            options={{ preserveScroll: true }}
            onSuccess={() => setOpen(false)}
            className="space-y-3"
        >
            {({ processing, errors }) => (
                <>
                    {isClaim ? (
                        <>
                            <NativeSelect
                                name="claim_reason"
                                aria-label="Motivo del reclamo"
                                value={claimReason}
                                onChange={(e) => setClaimReason(e.target.value)}
                            >
                                <option value="">Motivo del reclamo…</option>
                                {lists.claim_reasons.map((g) => (
                                    <optgroup key={g.group} label={g.group}>
                                        {g.items.map((item) => (
                                            <option key={item} value={item}>
                                                {item}
                                            </option>
                                        ))}
                                    </optgroup>
                                ))}
                            </NativeSelect>
                            <InputError message={errors.claim_reason} />
                            {derived ? (
                                <p className="rounded-lg bg-muted px-3 py-2 text-sm">
                                    Atributo de la calidad:{' '}
                                    <strong>{derived}</strong>{' '}
                                    <span className="text-xs text-muted-foreground">
                                        (según el motivo)
                                    </span>
                                </p>
                            ) : (
                                lists.quality_attributes.length > 0 && (
                                    <NativeSelect
                                        name="quality_attribute"
                                        aria-label="Atributo de la calidad"
                                        value={attribute}
                                        onChange={(e) =>
                                            setAttribute(e.target.value)
                                        }
                                    >
                                        <option value="">
                                            Atributo de la calidad…
                                        </option>
                                        {lists.quality_attributes.map((a) => (
                                            <option key={a} value={a}>
                                                {a}
                                            </option>
                                        ))}
                                    </NativeSelect>
                                )
                            )}
                            <InputError message={errors.quality_attribute} />
                        </>
                    ) : (
                        <>
                            <NativeSelect
                                name="complaint_area"
                                aria-label="Área a la que va dirigida"
                                defaultValue={current?.complaint_area ?? ''}
                            >
                                <option value="">
                                    Área a la que va dirigida…
                                </option>
                                {lists.complaint_areas.map((a) => (
                                    <option key={a} value={a}>
                                        {a}
                                    </option>
                                ))}
                            </NativeSelect>
                            <InputError message={errors.complaint_area} />
                            <NativeSelect
                                name="complaint_reason"
                                aria-label="Motivo de la queja"
                                defaultValue={current?.reason ?? ''}
                            >
                                <option value="">Motivo de la queja…</option>
                                {lists.complaint_reasons.map((r) => (
                                    <option key={r} value={r}>
                                        {r}
                                    </option>
                                ))}
                            </NativeSelect>
                            <InputError message={errors.complaint_reason} />
                        </>
                    )}
                    <div className="flex gap-2">
                        <Button type="submit" size="sm" disabled={processing}>
                            {processing && <Spinner />}
                            Guardar
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setOpen(false)}
                        >
                            Cancelar
                        </Button>
                    </div>
                </>
            )}
        </Form>
    );
}
