<?php

namespace App\Http\Controllers\Tenant\Admin;

use App\Enums\PqrsChannel;
use App\Enums\PqrsStatus;
use App\Enums\PqrsType;
use App\Enums\RiskLevel;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Pqrs;
use App\Models\PqrsActivity;
use App\Models\PqrsAttachment;
use App\Models\Sede;
use App\Models\Tenant;
use App\Models\User;
use App\Services\PqrsExport;
use App\Services\PqrsFormRules;
use App\Services\PqrsRegistrationRules;
use App\Services\PqrsService;
use App\Support\CompanyMessages;
use App\Support\PqrsFilters;
use App\Support\Sla;
use App\Support\UploadLimits;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PqrsController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var Tenant $tenant */
        $tenant = tenant();
        $schema = $tenant->resolvedFormSchema();
        $types = collect($schema['types'])->keyBy('key');

        $filters = PqrsFilters::fromRequest($request);
        $user = $request->user();

        $pqrs = $filters->apply(Pqrs::query()->visibleTo($user), $user)
            ->with(['assignee:id,name,role', 'sede:id,name'])
            ->latest('id')
            ->paginate(10)
            ->withQueryString()
            ->through(fn (Pqrs $p) => self::listItem($p, $types, $schema['assignee_label']));

        return Inertia::render('tenant/admin/pqrs/index', [
            'pqrs' => $pqrs,
            'filters' => $filters->toArray(),
            'statuses' => PqrsStatus::options(),
            'types' => $types->map(fn ($t) => ['value' => $t['key'], 'label' => $t['label']])->values(),
            'staff' => self::staffOptions($user),
            'sedes' => self::sedeFilterOptions($user),
            'channels' => array_map(fn (PqrsChannel $c) => ['value' => $c->value, 'label' => $c->label()], PqrsChannel::cases()),
            'riskLevels' => ! empty($schema['risk_levels'])
                ? array_map(fn (array $r) => ['value' => $r['value'], 'label' => $r['label']], RiskLevel::options())
                : [],
            // Semáforo de las abiertas que ve (para las píldoras de arriba).
            'dueCounts' => collect(Pqrs::DUE_STATES)
                ->mapWithKeys(fn (string $state) => [$state => Pqrs::visibleTo($user)->whereDueState($state)->count()])
                ->all(),
            'canExport' => $user->can('export-pqrs'),
            // Registrar las que llegan por otros medios: administradores y agentes con sede.
            'canRegister' => $user->isAdmin() || $user->sedes()->where('is_active', true)->exists(),
            // Para las píldoras «Todas · Mis PQRSF · Sin responsable».
            'counts' => [
                'all' => Pqrs::visibleTo($user)->count(),
                'mine' => Pqrs::visibleTo($user)->where('assigned_to', $user->id)->count(),
                'none' => Pqrs::visibleTo($user)->whereNull('assigned_to')->count(),
            ],
        ]);
    }

    /**
     * La lista filtrada, en Excel (solo administradores de la empresa).
     */
    public function export(Request $request, PqrsExport $export): StreamedResponse
    {
        /** @var Tenant $tenant */
        $tenant = tenant();
        $user = $request->user();
        $filters = PqrsFilters::fromRequest($request);

        Log::notice('PQRSF descargadas en Excel', ['empresa' => $tenant->id, 'usuario' => $user->id, 'filtros' => $filters->toArray()]);

        return $export->download(
            [$tenant],
            $filters,
            'PQRSF '.Str::slug($tenant->name).' '.now()->format('Y-m-d').'.xlsx',
            $user,
            fn ($query) => $query->visibleTo($user),
        );
    }

    public function show(Request $request, Pqrs $pqrs): Response
    {
        /** @var Tenant $tenant */
        $tenant = tenant();
        $schema = $tenant->resolvedFormSchema();
        $types = collect($schema['types'])->keyBy('key');

        $pqrs->load(['activities.user', 'activities.attachments', 'attachments', 'assignee', 'sede', 'registeredBy']);

        // Adjuntos enviados por el ciudadano al radicar.
        $createdActivityId = $pqrs->activities->firstWhere('type', PqrsActivity::TYPE_CREATED)?->id;
        $requesterAttachments = $pqrs->attachments
            ->filter(fn (PqrsAttachment $a) => $a->activity_id === null || $a->activity_id === $createdActivityId);

        return Inertia::render('tenant/admin/pqrs/show', [
            'pqrs' => [
                ...self::listItem($pqrs, $types, $schema['assignee_label']),
                'received_at' => $pqrs->received_at ?? $pqrs->created_at,
                'registered_by' => $pqrs->registeredBy?->name,
                // Área, motivo y atributo de la calidad (quejas y reclamos).
                'management' => array_filter([
                    'complaint_area' => $pqrs->complaint_area,
                    'reason_group' => $pqrs->reason_group,
                    'reason' => $pqrs->reason,
                    'quality_attribute' => $pqrs->quality_attribute,
                ]) ?: null,
                // Sin correo ni código no puede entrar a la consulta pública.
                'can_track' => $pqrs->requester_email !== null || $pqrs->tracking_code !== null,
                'asks_response_date' => $pqrs->asksResponseDate(),
                'requester_document_type' => $pqrs->requester_document_type,
                'requester_document_type_label' => PqrsFormRules::DOCUMENT_TYPES[$pqrs->requester_document_type] ?? null,
                'requester_document' => $pqrs->requester_document,
                'requester_phone' => $pqrs->requester_phone,
                'is_anonymous' => $pqrs->is_anonymous,
                'health' => self::healthData($pqrs),
                'description' => $pqrs->description,
                'extra_fields' => $pqrs->extra_fields ?? [],
                'responded_at' => $pqrs->responded_at,
                'closed_at' => $pqrs->closed_at,
                // «24 horas», «15 días hábiles»… (por tipo o por nivel de riesgo).
                'sla_label' => Sla::label(Sla::for($schema, $pqrs->type, $pqrs->risk_level)),
                'attachments' => $requesterAttachments->map(fn (PqrsAttachment $a) => self::attachment($a))->values(),
                'activities' => $pqrs->activities->map(fn (PqrsActivity $a) => [
                    'id' => $a->id,
                    'type' => $a->type,
                    'body' => $a->body,
                    'is_public' => $a->is_public,
                    'user' => $a->user?->only(['id', 'name']),
                    'created_at' => $a->created_at,
                    // Respuesta dada por fuera de la plataforma: fecha real.
                    'responded_at' => $a->meta['responded_at'] ?? null,
                    'attachments' => $a->type === PqrsActivity::TYPE_CREATED
                        ? []
                        : $a->attachments->map(fn (PqrsAttachment $f) => self::attachment($f)),
                ]),
            ],
            // Solo los cambios de estado permitidos desde el estado actual.
            'transitions' => $pqrs->status->transitionOptions(),
            // Solo quienes pueden ver la sede de esta PQRSF pueden ser responsables.
            'staff' => self::assignableStaff($pqrs->sede_id),
            'canAssignOthers' => $request->user()->isAdmin(),
            // Límites reales para adjuntar a una respuesta o nota.
            'attachmentRules' => UploadLimits::forFrontend(),
            'maxFiles' => PqrsActivityController::MAX_FILES,
            // Con responsable, solo él o un administrador cambian el estado o
            // la trasladan (salvo que su responsable ya no pueda atenderla).
            'canChangeStatus' => $pqrs->canBeHandledBy($request->user()),
            // Un responsable desactivado o sin la sede no bloquea a los demás.
            'assigneeAvailable' => $pqrs->hasAvailableAssignee(),
            // Clasificaciones a las que se puede reclasificar: los tipos vigentes
            // y, si la empresa usa niveles de riesgo, cada tipología de
            // reclamo («Reclamo · Riesgo vital»), como en el registro interno.
            'types' => collect(PqrsRegistrationRules::classifications($schema))
                ->map(fn (array $c) => ['value' => $c['value'], 'label' => $c['label']])
                ->values(),
            'classification' => self::classificationOf($pqrs, $schema),
            // Área, motivo y atributo de la calidad: solo quejas y reclamos.
            'typification' => in_array($pqrs->type, [PqrsType::Queja->value, PqrsType::Reclamo->value], true) ? [
                'complaint_areas' => $schema['catalogs']['complaint_areas'],
                'complaint_reasons' => $schema['catalogs']['complaint_reasons'],
                'claim_reasons' => $schema['catalogs']['claim_reasons'],
                'quality_attributes' => $schema['catalogs']['quality_attributes'],
                'quality_by_reason' => (object) PqrsRegistrationRules::qualityByReason($schema['catalogs']),
            ] : null,
            // Cualquier sede activa: si el paciente se equivocó, se traslada.
            'sedes' => Sede::portalOptions(),
            // Plantillas de respuesta rápida de la empresa («Ayuda a redactar»).
            'companyTemplates' => CompanyMessages::for($tenant)['templates'],
        ]);
    }

    /**
     * Paciente afectado y datos de la atención (empresas de salud).
     *
     * @return array<string, mixed>|null
     */
    private static function healthData(Pqrs $pqrs): ?array
    {
        $hasCareData = $pqrs->eps || $pqrs->health_regime || $pqrs->service || $pqrs->attended_on;

        if ($pqrs->requester_is_affected === null && ! $hasCareData) {
            return null;
        }

        return [
            'requester_is_affected' => $pqrs->requester_is_affected,
            'relationship' => $pqrs->requester_relationship,
            'affected_name' => $pqrs->affected_name,
            'affected_document' => $pqrs->affected_document
                ? trim(PqrsFormRules::documentLabel($pqrs->affected_document_type).' '.$pqrs->affected_document)
                : null,
            'affected_phone' => $pqrs->affected_phone,
            'affected_email' => $pqrs->affected_email,
            'eps' => $pqrs->eps,
            'health_regime' => $pqrs->health_regime
                ? (PqrsRegistrationRules::regimes()[$pqrs->health_regime] ?? PqrsFormRules::HEALTH_REGIMES[$pqrs->health_regime] ?? $pqrs->health_regime)
                : null,
            'service' => $pqrs->service,
            'attended_on' => $pqrs->attended_on?->toDateString(),
        ];
    }

    public function updateStatus(Request $request, Pqrs $pqrs, PqrsService $service): RedirectResponse
    {
        $data = $request->validate([
            'status' => ['required', Rule::enum(PqrsStatus::class)],
            'reason' => ['nullable', 'string', 'min:5', 'max:1000'],
        ], [], ['status' => 'estado', 'reason' => 'motivo']);

        $service->changeStatus($pqrs, PqrsStatus::from($data['status']), $request->user(), $data['reason'] ?? null);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Estado actualizado.']);

        return back();
    }

    /**
     * Asigna la PQRSF a un responsable (o se lo quita).
     */
    public function assign(Request $request, Pqrs $pqrs, PqrsService $service): RedirectResponse
    {
        $data = $request->validate([
            'assigned_to' => ['nullable', 'integer', Rule::exists('users', 'id')],
        ], [], ['assigned_to' => 'responsable']);

        /** @var Tenant $tenant */
        $tenant = tenant();
        $assignee = isset($data['assigned_to']) ? User::find((int) $data['assigned_to']) : null;

        $service->assign($tenant, $pqrs, $assignee, $request->user());

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $assignee ? "Solicitud asignada a {$assignee->name}." : 'Se quitó el responsable.',
        ]);

        return back();
    }

    /**
     * Clasificación actual: el tipo o, en los reclamos con nivel de riesgo,
     * «reclamo:vital» (el mismo valor de las opciones de reclasificación).
     *
     * @param  array<string, mixed>  $schema
     */
    public static function classificationOf(Pqrs $pqrs, array $schema): string
    {
        return $pqrs->type === PqrsType::Reclamo->value && $pqrs->risk_level !== null && ! empty($schema['risk_levels'])
            ? "{$pqrs->type}:{$pqrs->risk_level->value}"
            : $pqrs->type;
    }

    /**
     * Completa o corrige la tipificación de una queja o un reclamo.
     */
    public function updateTypification(Request $request, Pqrs $pqrs, PqrsService $service): RedirectResponse
    {
        $data = $request->validate([
            'complaint_area' => ['nullable', 'string', 'max:150'],
            'complaint_reason' => ['nullable', 'string', 'max:150'],
            'claim_reason' => ['nullable', 'string', 'max:150'],
            'quality_attribute' => ['nullable', 'string', 'max:150'],
        ]);

        /** @var Tenant $tenant */
        $tenant = tenant();

        $service->updateTypification($tenant, $pqrs, $request->user(), $data);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Tipificación actualizada.']);

        return back();
    }

    /**
     * Reclasifica la PQRSF (p. ej. radicada como queja pero es una felicitación).
     */
    public function changeType(Request $request, Pqrs $pqrs, PqrsService $service): RedirectResponse
    {
        $data = $request->validate([
            'type' => ['required', 'string', 'max:40'],
            'reason' => ['nullable', 'string', 'max:1000'],
        ], [], ['type' => 'tipo', 'reason' => 'motivo']);

        /** @var Tenant $tenant */
        $tenant = tenant();

        $service->changeType($tenant, $pqrs, $data['type'], $request->user(), $data['reason'] ?? null);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Solicitud reclasificada.']);

        return back();
    }

    /**
     * Traslada la PQRSF a otra sede (p. ej. el paciente eligió la sede equivocada).
     */
    public function changeSede(Request $request, Pqrs $pqrs, PqrsService $service): RedirectResponse
    {
        $data = $request->validate([
            'sede_id' => ['required', 'integer', Rule::exists('sedes', 'id')],
            'reason' => ['nullable', 'string', 'max:1000'],
        ], [], ['sede_id' => 'sede', 'reason' => 'motivo']);

        $sede = Sede::findOrFail((int) $data['sede_id']);
        $user = $request->user();

        $service->changeSede($pqrs, $sede, $user, $data['reason'] ?? null);

        // Si la trasladó a una sede que no atiende, ya no puede verla.
        if (! $user->canAccessSede($sede->id)) {
            Inertia::flash('toast', [
                'type' => 'success',
                'message' => "Solicitud {$pqrs->radicado} trasladada a {$sede->name}. Ya no la ves porque no atiendes esa sede.",
            ]);

            return to_route('tenant.admin.pqrs.index');
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => "Solicitud trasladada a {$sede->name}."]);

        return back();
    }

    /**
     * Usuarios activos, para filtrar la bandeja por responsable. A un agente
     * solo se le muestran los administradores y los compañeros de sus sedes
     * (los únicos que pueden tener a cargo las PQRSF que él ve).
     *
     * @return Collection<int, array{value: int, label: string}>
     */
    public static function staffOptions(User $viewer): Collection
    {
        $sedeIds = $viewer->accessibleSedeIds();

        return User::where('is_active', true)
            ->when($sedeIds !== null, fn ($q) => $q->where(fn ($q) => $q
                ->where('role', UserRole::Admin)
                ->orWhereHas('sedes', fn ($q) => $q->whereKey($sedeIds))))
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (User $u) => ['value' => $u->id, 'label' => $u->name]);
    }

    /**
     * Usuarios activos que pueden ser responsables de una PQRSF de esta sede:
     * los administradores y los agentes que atienden la sede.
     *
     * @return Collection<int, array{value: int, label: string}>
     */
    public static function assignableStaff(?int $sedeId): Collection
    {
        return User::where('is_active', true)
            ->with('sedes:id')
            ->orderBy('name')
            ->get(['id', 'name', 'role'])
            ->filter(fn (User $u) => $u->canAccessSede($sedeId))
            ->map(fn (User $u) => ['value' => $u->id, 'label' => $u->name])
            ->values();
    }

    /**
     * Sedes para filtrar la bandeja: todas (y «sin sede») para el
     * administrador; solo las suyas para un agente.
     *
     * @return Collection<int, array{value: string, label: string}>
     */
    public static function sedeFilterOptions(User $user): Collection
    {
        $ids = $user->accessibleSedeIds();

        $options = Sede::query()
            ->when($ids !== null, fn ($q) => $q->whereIn('id', $ids))
            ->orderBy('name')
            ->get(['id', 'name', 'is_active'])
            ->map(fn (Sede $s) => [
                'value' => (string) $s->id,
                'label' => $s->is_active ? $s->name : "{$s->name} (inactiva)",
            ]);

        if ($ids === null && Pqrs::whereNull('sede_id')->exists()) {
            $options->push(['value' => 'none', 'label' => 'Sin sede']);
        }

        return $options->values();
    }

    /**
     * @param  Collection<string, array<string, mixed>>  $types
     * @param  string|null  $assigneeLabel  Cargo del responsable (Pqrs::assigneeName)
     * @return array<string, mixed>
     */
    public static function listItem(Pqrs $pqrs, Collection $types, ?string $assigneeLabel = null): array
    {
        return [
            'id' => $pqrs->id,
            'radicado' => $pqrs->radicado,
            'type' => $pqrs->type,
            'type_label' => $types[$pqrs->type]['label'] ?? (PqrsType::tryFrom($pqrs->type)?->label() ?? $pqrs->type),
            'status' => $pqrs->status->value,
            'status_label' => $pqrs->status->label(),
            'subject' => $pqrs->subject,
            'requester_name' => $pqrs->requester_name,
            'requester_email' => $pqrs->requester_email,
            'created_at' => $pqrs->created_at,
            'received_at' => $pqrs->received_at ?? $pqrs->created_at,
            'channel' => $pqrs->channel,
            'channel_label' => PqrsChannel::labelFor($pqrs->channel),
            'due_at' => $pqrs->due_at,
            'is_overdue' => $pqrs->isOverdue(),
            // Semáforo calculado en el servidor (depende del plazo de cada una).
            'due_state' => $pqrs->dueState(),
            'hours_open' => $pqrs->hoursOpen(),
            'answered_on_time' => $pqrs->answeredOnTime(),
            'assignee' => $pqrs->assignee ? ['id' => $pqrs->assignee->id, 'name' => $pqrs->assigneeName($assigneeLabel)] : null,
            'sede' => $pqrs->sede?->only(['id', 'name']),
            'risk_level' => $pqrs->risk_level?->value,
            'risk_label' => $pqrs->risk_level?->label(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected static function attachment(PqrsAttachment $attachment): array
    {
        return [
            'id' => $attachment->id,
            'name' => $attachment->original_name,
            'size' => $attachment->size,
            'mime_type' => $attachment->mime_type,
        ];
    }
}
