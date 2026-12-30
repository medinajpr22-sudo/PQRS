<?php

namespace App\Services;

use App\Enums\PqrsChannel;
use App\Enums\PqrsStatus;
use App\Enums\PqrsType;
use App\Enums\RiskLevel;
use App\Events\PqrsArrivedAtSede;
use App\Models\Pqrs;
use App\Models\PqrsActivity;
use App\Models\Sede;
use App\Models\Tenant;
use App\Models\User;
use App\Notifications\PqrsAssignedNotification;
use App\Notifications\PqrsReceivedNotification;
use App\Notifications\PqrsRespondedNotification;
use App\Support\Sla;
use Carbon\CarbonInterface;
use Closure;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class PqrsService
{
    /**
     * ¿El último submit() le envió el acuse por correo al ciudadano? No, si
     * esa dirección ya recibió el máximo de acuses del día (mayAcknowledge).
     */
    public bool $acknowledged = false;

    /**
     * Radica una nueva PQRSF desde el portal público.
     *
     * Es "todo o nada": si falla el historial o algún adjunto, no queda una
     * PQRSF a medias ni archivos sueltos en el disco.
     *
     * @param  array<string, mixed>  $data  Datos validados
     * @param  list<UploadedFile>  $files
     */
    public function submit(Tenant $tenant, array $data, array $files = [], ?string $ip = null): Pqrs
    {
        $schema = $tenant->resolvedFormSchema();
        // Solo los reclamos llevan nivel de riesgo.
        $risk = $data['type'] === PqrsType::Reclamo->value && ! empty($schema['risk_levels'])
            ? ($data['risk_level'] ?? null)
            : null;

        $extra = collect($schema['fields'])->map(fn (array $field) => [
            'key' => $field['key'],
            'label' => $field['label'],
            'type' => $field['type'],
            'value' => $data['fields'][$field['key']] ?? null,
        ])->values()->all();

        $anonymous = ! empty($data['anonymous']);
        $email = filled($data['requester_email'] ?? null) ? Str::lower($data['requester_email']) : null;

        /** @var Pqrs $pqrs */
        $pqrs = $this->transactionWithFiles(function (array &$stored) use ($tenant, $schema, $data, $risk, $extra, $ip, $files, $anonymous, $email) {
            $pqrs = Pqrs::create([
                'radicado' => $this->nextRadicado($tenant, isset($data['sede_id']) ? (int) $data['sede_id'] : null, $schema),
                'type' => $data['type'],
                'sede_id' => $data['sede_id'] ?? null,
                'risk_level' => $risk,
                // Flujo automático: entra directo «En trámite» y al enviar la
                // respuesta queda «Terminada» (ver addActivity()).
                'status' => PqrsStatus::EnTramite,
                'channel' => PqrsChannel::Web->value,
                'received_at' => now(),
                'is_anonymous' => $anonymous,
                // Sin correo no hay cómo consultarla: se le da un código.
                'tracking_code' => $email === null ? Str::upper(Str::random(10)) : null,
                'requester_name' => $anonymous ? 'Anónimo' : $data['requester_name'],
                'requester_document_type' => $anonymous ? null : ($data['requester_document_type'] ?? null),
                'requester_document' => $anonymous ? null : ($data['requester_document'] ?? null),
                'requester_email' => $email,
                'requester_phone' => $data['requester_phone'] ?? null,
                // Datos de salud (solo si la empresa los pide). Si el
                // solicitante es el afectado, los datos del afectado no
                // llegan: la validación los descarta.
                'requester_is_affected' => isset($data['requester_is_affected']) ? (bool) $data['requester_is_affected'] : null,
                'requester_relationship' => $data['requester_relationship'] ?? null,
                'affected_name' => $data['affected_name'] ?? null,
                'affected_document_type' => $data['affected_document_type'] ?? null,
                'affected_document' => $data['affected_document'] ?? null,
                'affected_phone' => $data['affected_phone'] ?? null,
                'affected_email' => isset($data['affected_email']) ? Str::lower($data['affected_email']) : null,
                'eps' => $data['eps'] ?? null,
                'health_regime' => $data['health_regime'] ?? null,
                'service' => $data['service'] ?? null,
                'attended_on' => $data['attended_on'] ?? null,
                'subject' => $data['subject'],
                'description' => $data['description'],
                'extra_fields' => $extra,
                // Plazo del tipo (o del nivel de riesgo, en los reclamos de salud),
                // con los festivos del país de la sede.
                ...Sla::deadlines(now(), Sla::for($schema, $data['type'], $risk), Sede::countryOf(isset($data['sede_id']) ? (int) $data['sede_id'] : null)),
                'ip_address' => $ip,
            ]);

            $activity = $pqrs->activities()->create([
                'type' => PqrsActivity::TYPE_CREATED,
                'body' => $anonymous
                    ? 'Solicitud anónima radicada a través del portal web.'
                    : 'Solicitud radicada a través del portal web.',
                'is_public' => true,
            ]);

            $this->storeAttachments($pqrs, $files, $activity, $stored);

            return $pqrs;
        });

        $this->acknowledged = $pqrs->requester_email !== null && $this->mayAcknowledge($pqrs->requester_email);

        if ($this->acknowledged) {
            $this->safely(fn () => Notification::route('mail', $pqrs->requester_email)
                ->notify(new PqrsReceivedNotification($pqrs, $tenant)));
        }

        // Avisa al equipo de la sede (ver NotifySedeAgents).
        PqrsArrivedAtSede::dispatch($pqrs, $tenant);

        return $pqrs;
    }

    /**
     * Registra una PQRSF que llegó por otro medio (buzón, correo, radicado
     * escrito) desde el panel. El plazo se cuenta desde que se recibió.
     *
     * Si ya trae la acción tomada y la fecha real de respuesta (p. ej. una
     * felicitación ya contestada), queda «Terminada» con esa respuesta. Si
     * trae la acción pero no la fecha, la acción queda como nota interna y la
     * solicitud sigue abierta: sin fecha de respuesta no se cierra.
     *
     * @param  array<string, mixed>  $data  Validado con PqrsRegistrationRules
     * @param  list<UploadedFile>  $files
     */
    public function register(Tenant $tenant, User $by, array $data, array $files = []): Pqrs
    {
        $schema = $tenant->resolvedFormSchema();
        $type = $data['type'];
        $risk = $type === PqrsType::Reclamo->value && ! empty($schema['risk_levels']) ? ($data['risk_level'] ?? null) : null;
        $channel = PqrsChannel::from($data['channel']);
        $receivedAt = Carbon::parse($data['received_at']);
        $anonymous = ! empty($data['anonymous']);
        $email = filled($data['requester_email'] ?? null) ? Str::lower($data['requester_email']) : null;
        $action = filled($data['action_taken'] ?? null) ? trim($data['action_taken']) : null;
        $respondedAt = $action !== null && filled($data['response_at'] ?? null) ? Carbon::parse($data['response_at']) : null;

        // Motivo: de la lista de quejas o de la de reclamos (con su grupo).
        $reason = match ($type) {
            PqrsType::Queja->value => $data['complaint_reason'] ?? null,
            PqrsType::Reclamo->value => $data['claim_reason'] ?? null,
            default => null,
        };
        $reasonGroup = $type === PqrsType::Reclamo->value && $reason !== null
            ? collect($schema['catalogs']['claim_reasons'])->first(fn (array $g) => in_array($reason, $g['items'], true))['group'] ?? null
            : null;

        $description = $data['description'];

        $response = null;

        /** @var Pqrs $pqrs */
        $pqrs = $this->transactionWithFiles(function (array &$stored) use ($tenant, $schema, $by, $data, $type, $risk, $channel, $receivedAt, $anonymous, $email, $action, $respondedAt, $reason, $reasonGroup, $description, $files, &$response) {
            $sedeId = isset($data['sede_id']) ? (int) $data['sede_id'] : null;

            $pqrs = Pqrs::create([
                'radicado' => $this->nextRadicado($tenant, $sedeId, $schema),
                'type' => $type,
                'sede_id' => $sedeId,
                'risk_level' => $risk,
                'status' => PqrsStatus::EnTramite,
                'channel' => $channel->value,
                'received_at' => $receivedAt,
                'registered_by' => $by->id,
                'is_anonymous' => $anonymous,
                'requester_name' => $anonymous ? 'Anónimo' : $data['requester_name'],
                'requester_document_type' => $anonymous ? null : ($data['requester_document_type'] ?? null),
                'requester_document' => $anonymous ? null : ($data['requester_document'] ?? null),
                'requester_email' => $email,
                'requester_phone' => $data['requester_phone'] ?? null,
                'affected_name' => $data['affected_name'] ?? null,
                'affected_document_type' => $data['affected_document_type'] ?? null,
                'affected_document' => $data['affected_document'] ?? null,
                'affected_phone' => $data['affected_phone'] ?? null,
                'affected_email' => filled($data['affected_email'] ?? null) ? Str::lower($data['affected_email']) : null,
                'eps' => $data['eps'] ?? null,
                'health_regime' => $data['health_regime'] ?? null,
                'service' => $data['service'] ?? null,
                'complaint_area' => $type === PqrsType::Queja->value ? ($data['complaint_area'] ?? null) : null,
                'reason_group' => $reasonGroup,
                'reason' => $reason,
                // El atributo de la calidad solo aplica a los reclamos.
                'quality_attribute' => $type === PqrsType::Reclamo->value
                    ? ($data['quality_attribute'] ?? null)
                    : null,
                // El formulario interno pide un resumen; el asunto es su comienzo.
                'subject' => Str::limit((string) preg_replace('/\s+/u', ' ', $description), 120),
                'description' => $description,
                'extra_fields' => [],
                ...Sla::deadlines($receivedAt, Sla::for($schema, $type, $risk), Sede::countryOf($sedeId)),
            ]);

            $activity = $pqrs->activities()->create([
                'user_id' => $by->id,
                'type' => PqrsActivity::TYPE_CREATED,
                'body' => "Solicitud registrada desde el panel. Canal: {$channel->label()}. Recibida el {$receivedAt->format('Y-m-d H:i')}.",
                'is_public' => true,
            ]);

            $this->storeAttachments($pqrs, $files, $activity, $stored);

            if ($action !== null && $respondedAt !== null) {
                // Ya se le respondió por fuera de la plataforma: queda terminada
                // con esa respuesta, a cargo de quien la registró.
                $pqrs->forceFill(['assigned_to' => $by->id, 'responded_at' => $respondedAt])->save();

                $response = $pqrs->activities()->create([
                    'user_id' => $by->id,
                    'type' => PqrsActivity::TYPE_RESPONSE,
                    'body' => $action,
                    'is_public' => true,
                    'meta' => ['responded_at' => $respondedAt->toIso8601String()],
                ]);

                $this->transition($pqrs, PqrsStatus::Cerrada, $by);
            } elseif ($action !== null) {
                // Gestión sin fecha de respuesta: no se cierra.
                $pqrs->activities()->create([
                    'user_id' => $by->id,
                    'type' => PqrsActivity::TYPE_NOTE,
                    'body' => "Gestión registrada (sin fecha de respuesta, la solicitud sigue abierta):\n{$action}",
                    'is_public' => false,
                ]);
            }

            return $pqrs;
        });

        if ($pqrs->status->isOpen()) {
            // Si dejó correo, recibe el acuse con su radicado. Sin el tope
            // diario del portal: aquí registra el personal, no un robot.
            $this->acknowledged = $pqrs->requester_email !== null;

            if ($this->acknowledged) {
                $this->safely(fn () => Notification::route('mail', $pqrs->requester_email)
                    ->notify(new PqrsReceivedNotification($pqrs, $tenant)));
            }

            // Avisa al equipo de la sede, como las del portal.
            PqrsArrivedAtSede::dispatch($pqrs, $tenant);
        } elseif ($response instanceof PqrsActivity && $pqrs->requester_email !== null) {
            // Registrada ya con su respuesta: también le llega por correo.
            $this->safely(fn () => Notification::route('mail', $pqrs->requester_email)
                ->notify(new PqrsRespondedNotification($pqrs, $response, $tenant)));
        }

        return $pqrs;
    }

    /**
     * Cambio de estado hecho a mano por el personal.
     *
     * Solo se permiten los cambios definidos en PqrsStatus::manualTransitions().
     * Reabrir o cerrar sin respuesta exige un motivo. Si la solicitud tiene
     * responsable, solo él o un administrador pueden cambiar su estado.
     */
    public function changeStatus(Pqrs $pqrs, PqrsStatus $status, User $user, ?string $reason = null): void
    {
        $reason = filled($reason) ? trim((string) $reason) : null;

        DB::transaction(function () use ($pqrs, $status, $user, $reason) {
            // Se relee bloqueada: si alguien la cambió mientras tanto, las
            // reglas se revisan contra el estado real y no contra la pantalla.
            $this->lockAndRefresh($pqrs);

            $from = $pqrs->status;

            if ($from === $status) {
                return;
            }

            $this->ensureInCharge($pqrs, $user, 'status', 'cambiar su estado');

            if (! $from->canTransitionTo($status)) {
                throw ValidationException::withMessages([
                    'status' => $status === PqrsStatus::Respondida
                        ? 'Para marcarla como «Respondida» envía una respuesta al ciudadano.'
                        : "No es posible pasar de «{$from->label()}» a «{$status->label()}».",
                ]);
            }

            if ($from->requiresReasonTo($status) && $reason === null) {
                throw ValidationException::withMessages([
                    'reason' => 'Indica el motivo de este cambio de estado.',
                ]);
            }

            $this->transition($pqrs, $status, $user, $reason);

            // Al reabrirla, si su responsable ya no puede atenderla (usuario
            // desactivado o sin la sede), queda libre para que otro la tome.
            if ($status->isOpen() && ! $from->isOpen()) {
                $this->releaseIfUnavailable($pqrs, $user);
            }
        });
    }

    /**
     * Agrega una nota interna o una respuesta al ciudadano.
     *
     * Solo el responsable (o un administrador) responde. Quien no lo es puede
     * asumirla con $take: asumir y responder van juntos, así que si la
     * respuesta no se puede enviar tampoco cambia el responsable.
     *
     * @param  list<UploadedFile>  $files
     */
    public function addActivity(Tenant $tenant, Pqrs $pqrs, User $user, string $type, string $body, array $files = [], bool $take = false, ?CarbonInterface $respondedAt = null): PqrsActivity
    {
        $isResponse = $type === PqrsActivity::TYPE_RESPONSE;
        // Fecha real de respuesta: solo si se respondió por fuera de la
        // plataforma (p. ej. por teléfono o en persona), y nunca futura.
        $respondedAt = $isResponse && $respondedAt !== null && $respondedAt->isPast() ? $respondedAt : null;

        /** @var PqrsActivity $activity */
        $activity = $this->transactionWithFiles(function (array &$stored) use ($pqrs, $user, $type, $body, $isResponse, $files, $take, $respondedAt) {
            $this->lockAndRefresh($pqrs);

            if ($isResponse) {
                $this->ensureCanRespond($pqrs, $user, $take);
            }

            $activity = $pqrs->activities()->create([
                'user_id' => $user->id,
                'type' => $type,
                'body' => $body,
                'is_public' => $isResponse,
                'meta' => $respondedAt !== null ? ['responded_at' => $respondedAt->toIso8601String()] : null,
            ]);

            $this->storeAttachments($pqrs, $files, $activity, $stored);

            if ($isResponse) {
                // Se conserva la fecha de la primera respuesta (es la que cuenta para el plazo).
                // Enviar la respuesta termina la solicitud automáticamente.
                $pqrs->responded_at ??= $respondedAt ?? now();
                $this->transition($pqrs, PqrsStatus::Cerrada, $user);
                $pqrs->save();
            } elseif ($pqrs->status === PqrsStatus::Radicada && $this->isInCharge($pqrs, $user)) {
                // Quien la atiende empezó a trabajarla: queda «En trámite» y se
                // registra en el historial. La nota de un compañero que no es el
                // responsable no le cambia el estado (eso solo lo hace él o un
                // administrador).
                $this->transition($pqrs, PqrsStatus::EnTramite, $user);
            }

            return $activity;
        });

        if ($isResponse && $pqrs->requester_email !== null) {
            $this->safely(fn () => Notification::route('mail', $pqrs->requester_email)
                ->notify(new PqrsRespondedNotification($pqrs, $activity, $tenant)));
        }

        return $activity;
    }

    /**
     * Asigna (o quita) el responsable de una PQRSF.
     *
     * Un administrador puede asignar a cualquiera que tenga acceso a la sede
     * de la PQRSF. Un agente solo puede tomar una solicitud libre o soltar la suya.
     */
    public function assign(Tenant $tenant, Pqrs $pqrs, ?User $assignee, User $by): void
    {
        $changed = DB::transaction(function () use ($pqrs, $assignee, $by) {
            // Bloqueada: si dos agentes la toman a la vez, el segundo ve que
            // ya tiene responsable en lugar de quitársela al primero.
            $this->lockAndRefresh($pqrs);
            $current = $pqrs->assignee;

            if ($current?->id === $assignee?->id) {
                return false;
            }

            if (! $by->isAdmin()) {
                // Libre también si su responsable ya no puede atenderla
                // (desactivado o sin la sede): si no, quedaría trabada.
                $takingFree = $assignee?->id === $by->id && ! $pqrs->hasAvailableAssignee();
                $releasingOwn = $assignee === null && $current?->id === $by->id;

                if (! $takingFree && ! $releasingOwn) {
                    throw ValidationException::withMessages([
                        'assigned_to' => $current !== null && $assignee?->id === $by->id
                            ? "{$current->name} acaba de tomar esta solicitud."
                            : 'Solo un administrador puede asignar o reasignar solicitudes de otros agentes.',
                    ]);
                }
            }

            if ($assignee !== null && ! $assignee->is_active) {
                throw ValidationException::withMessages([
                    'assigned_to' => 'Ese usuario está desactivado.',
                ]);
            }

            if ($assignee !== null && ! $assignee->canAccessSede($pqrs->sede_id)) {
                throw ValidationException::withMessages([
                    'assigned_to' => "{$assignee->name} no tiene acceso a la sede de esta solicitud.",
                ]);
            }

            $this->recordAssignment($pqrs, $assignee, $by);

            return true;
        });

        // Solo se avisa si queda trabajo por hacer: asignar una solicitud ya
        // respondida o cerrada es para dejar constancia.
        if ($changed && $assignee !== null && $assignee->id !== $by->id && $pqrs->status->isOpen()) {
            $this->safely(fn () => $assignee->notify(new PqrsAssignedNotification($pqrs, $tenant, $by)));
        }
    }

    /**
     * Reclasifica la PQRSF a otro tipo (p. ej. el ciudadano la radicó como
     * queja y en realidad es una felicitación).
     *
     * Lo puede hacer quien la puede atender (su responsable, un administrador
     * o, si está libre, cualquier agente que la vea). La fecha máxima de
     * respuesta se recalcula con el plazo del nuevo tipo, contado desde que se
     * recibió. Queda en el historial con el motivo.
     */
    public function changeType(Tenant $tenant, Pqrs $pqrs, string $type, User $by, ?string $reason = null): void
    {
        $schema = $tenant->resolvedFormSchema();
        $types = collect($schema['types'])->keyBy('key');
        $reason = filled($reason) ? trim((string) $reason) : null;

        // Llega el tipo («queja») o, en los reclamos con niveles de riesgo, la
        // tipología completa («reclamo:vital»), como en el registro interno.
        [$type, $newRisk] = PqrsRegistrationRules::splitClassification($type);

        if (! $types->has($type)) {
            throw ValidationException::withMessages(['type' => 'Ese tipo de solicitud no existe.']);
        }

        if ($newRisk !== null && RiskLevel::tryFrom($newRisk) === null) {
            throw ValidationException::withMessages(['type' => 'Ese nivel de riesgo no existe.']);
        }

        DB::transaction(function () use ($pqrs, $type, $newRisk, $by, $reason, $types, $schema) {
            $this->lockAndRefresh($pqrs);
            $from = $pqrs->type;
            $fromRisk = $pqrs->risk_level;

            // El nivel de riesgo solo aplica a los reclamos de las empresas que
            // lo usan; si no llega, el reclamo conserva el que tenía.
            $risk = $type === PqrsType::Reclamo->value && ! empty($schema['risk_levels'])
                ? (RiskLevel::tryFrom((string) $newRisk) ?? $fromRisk ?? RiskLevel::Simple)
                : null;

            if ($from === $type && $fromRisk === $risk) {
                return;
            }

            $this->ensureInCharge($pqrs, $by, 'type', 'reclasificarla');

            $label = fn (string $key, ?RiskLevel $level) => ($types[$key]['label'] ?? (PqrsType::tryFrom($key)?->label() ?? $key))
                .($level !== null ? ' · '.$level->label() : '');

            $body = "Reclasificada de «{$label($from, $fromRisk)}» a «{$label($type, $risk)}».";

            // Cambia el tipo: el área, el motivo y el atributo de la calidad
            // eran del tipo anterior (el atributo solo aplica a los reclamos).
            $typification = [];

            if ($from !== $type && array_filter([$pqrs->complaint_area, $pqrs->reason, $pqrs->quality_attribute]) !== []) {
                $typification = ['complaint_area' => null, 'reason_group' => null, 'reason' => null, 'quality_attribute' => null];
                $body .= "\nSe borró la tipificación anterior (área, motivo y atributo de la calidad): complétala de nuevo.";
            }

            if ($reason !== null) {
                $body .= "\nMotivo: {$reason}";
            }

            $pqrs->forceFill([
                'type' => $type,
                'risk_level' => $risk,
                ...$typification,
                ...Sla::deadlines($pqrs->received_at ?? $pqrs->created_at, Sla::for($schema, $type, $risk), Sede::countryOf($pqrs->sede_id)),
            ])->save();

            $pqrs->activities()->create([
                'user_id' => $by->id,
                'type' => PqrsActivity::TYPE_RECLASSIFIED,
                'body' => $body,
                'is_public' => true,
                'meta' => ['from' => $from, 'to' => $type, 'from_risk' => $fromRisk?->value, 'to_risk' => $risk?->value, 'reason' => $reason],
            ]);
        });
    }

    /**
     * Tipificación de una queja o un reclamo (formato FO-127): área y motivo
     * de la queja, o motivo y atributo de la calidad del reclamo. Se puede
     * completar o corregir después de registrada (también las del portal).
     * En los reclamos el atributo se precarga con el grupo del motivo.
     *
     * @param  array<string, mixed>  $data  complaint_area, complaint_reason, claim_reason, quality_attribute
     */
    public function updateTypification(Tenant $tenant, Pqrs $pqrs, User $by, array $data): void
    {
        $schema = $tenant->resolvedFormSchema();
        $catalogs = $schema['catalogs'];
        $text = fn (string $key) => is_string($data[$key] ?? null) && trim($data[$key]) !== '' ? mb_substr(trim($data[$key]), 0, 150) : null;
        // Con lista: obligatorio y de la lista. Sin lista (la empresa no la
        // configuró): texto libre opcional.
        $inList = function (string $field, ?string $value, array $items, string $label): void {
            if ($items === []) {
                return;
            }

            if ($value === null) {
                throw ValidationException::withMessages([$field => "Elige {$label}."]);
            }

            if (! in_array($value, $items, true)) {
                throw ValidationException::withMessages([$field => "Elige {$label} de la lista."]);
            }
        };

        $changes = match ($pqrs->type) {
            PqrsType::Queja->value => (function () use ($text, $inList, $catalogs) {
                $area = $text('complaint_area');
                $reason = $text('complaint_reason');
                $inList('complaint_area', $area, $catalogs['complaint_areas'], 'el área a la que va dirigida');
                $inList('complaint_reason', $reason, $catalogs['complaint_reasons'], 'el motivo de la queja');

                return ['complaint_area' => $area, 'reason_group' => null, 'reason' => $reason, 'quality_attribute' => null];
            })(),
            PqrsType::Reclamo->value => (function () use ($text, $inList, $catalogs) {
                $reason = $text('claim_reason');
                $claimReasons = collect($catalogs['claim_reasons'])->flatMap(fn (array $g) => $g['items'])->unique()->values()->all();
                $inList('claim_reason', $reason, $claimReasons, 'el motivo del reclamo');

                $attribute = PqrsRegistrationRules::qualityAttributeFor($catalogs, $reason) ?? $text('quality_attribute');
                $inList('quality_attribute', $attribute, $catalogs['quality_attributes'], 'el atributo de la calidad');

                $group = collect($catalogs['claim_reasons'])->first(fn (array $g) => in_array($reason, $g['items'], true))['group'] ?? null;

                return ['complaint_area' => null, 'reason_group' => $group, 'reason' => $reason, 'quality_attribute' => $attribute];
            })(),
            default => throw ValidationException::withMessages([
                'claim_reason' => 'Solo las quejas y los reclamos llevan área, motivo y atributo de la calidad.',
            ]),
        };

        DB::transaction(function () use ($pqrs, $by, $changes) {
            $this->lockAndRefresh($pqrs);
            $this->ensureInCharge($pqrs, $by, 'claim_reason', 'tipificarla');

            $before = $pqrs->only(array_keys($changes));

            if ($before == $changes) {
                return;
            }

            $pqrs->forceFill($changes)->save();

            $lines = array_filter([
                'Área' => $changes['complaint_area'],
                'Motivo' => $changes['reason_group'] !== null ? "{$changes['reason_group']} · {$changes['reason']}" : $changes['reason'],
                'Atributo de la calidad' => $changes['quality_attribute'],
            ]);

            $pqrs->activities()->create([
                'user_id' => $by->id,
                'type' => PqrsActivity::TYPE_NOTE,
                'body' => "Tipificación actualizada:\n".collect($lines)->map(fn ($v, $k) => "{$k}: {$v}")->implode("\n"),
                'is_public' => false,
            ]);
        });
    }

    /**
     * Vuelve a calcular el vencimiento de las solicitudes abiertas con los
     * plazos actuales de la empresa (p. ej. después de cambiar la matriz de
     * tiempos de respuesta), contando desde que se recibieron. Las que
     * cambian dejan una nota interna con el vencimiento anterior y el nuevo.
     * Devuelve cuántas cambiaron. Debe llamarse con la base de la empresa activa.
     */
    public function recalculateDeadlines(Tenant $tenant, ?User $by = null): int
    {
        $schema = $tenant->resolvedFormSchema();
        $countries = Sede::query()->pluck('country', 'id');
        $changed = 0;

        Pqrs::query()
            ->whereIn('status', PqrsStatus::openValues())
            ->orderBy('id')
            ->each(function (Pqrs $pqrs) use ($schema, $countries, $by, &$changed) {
                $sla = Sla::for($schema, $pqrs->type, $pqrs->risk_level);
                $deadlines = Sla::deadlines(
                    $pqrs->received_at ?? $pqrs->created_at,
                    $sla,
                    $pqrs->sede_id !== null ? ($countries[$pqrs->sede_id] ?? null) : null,
                );

                // Al segundo: la base no guarda fracciones de segundo.
                if ($pqrs->due_at?->format('Y-m-d H:i:s') === $deadlines['due_at']->format('Y-m-d H:i:s')) {
                    return;
                }

                $previous = $pqrs->due_at?->format('Y-m-d H:i');

                DB::transaction(function () use ($pqrs, $deadlines, $sla, $previous, $by) {
                    $pqrs->forceFill($deadlines)->save();

                    $pqrs->activities()->create([
                        'user_id' => $by?->id,
                        'type' => PqrsActivity::TYPE_NOTE,
                        'body' => 'Plazo actualizado con la nueva matriz de tiempos de respuesta ('.Sla::label($sla).'): '
                            .($previous !== null ? "vencía el {$previous}, " : '')
                            .'ahora vence el '.$deadlines['due_at']->format('Y-m-d H:i').'.',
                        'is_public' => false,
                    ]);
                });

                $changed++;
            });

        return $changed;
    }

    /**
     * Traslada la PQRSF a otra sede (p. ej. el paciente se equivocó al radicar).
     *
     * Lo puede hacer el administrador, su responsable o, si está libre,
     * cualquier agente que la vea; hacia cualquier sede activa de la empresa,
     * aunque él no la tenga asignada (en ese caso deja de verla). Si el
     * responsable actual no tiene acceso a la nueva sede, queda sin
     * responsable: por eso un compañero no puede trasladar una solicitud
     * ajena (sería una forma de quitársela a su responsable).
     */
    public function changeSede(Pqrs $pqrs, Sede $sede, User $by, ?string $reason = null): void
    {
        if (! $sede->is_active) {
            throw ValidationException::withMessages([
                'sede_id' => "La sede «{$sede->name}» está desactivada.",
            ]);
        }

        $reason = filled($reason) ? trim((string) $reason) : null;

        $moved = DB::transaction(function () use ($pqrs, $sede, $by, $reason) {
            $this->lockAndRefresh($pqrs);
            $from = $pqrs->sede;

            if ($from?->id === $sede->id) {
                return false;
            }

            $this->ensureInCharge($pqrs, $by, 'sede_id', 'trasladarla de sede');

            $body = $from === null
                ? "Solicitud asignada a la sede «{$sede->name}»."
                : "Solicitud trasladada de la sede «{$from->name}» a «{$sede->name}».";

            if ($reason !== null) {
                $body .= "\nMotivo: {$reason}";
            }

            $pqrs->forceFill(['sede_id' => $sede->id])->save();
            $pqrs->setRelation('sede', $sede);

            $pqrs->activities()->create([
                'user_id' => $by->id,
                'type' => PqrsActivity::TYPE_SEDE,
                'body' => $body,
                'is_public' => false,
                'meta' => ['from' => $from?->id, 'to' => $sede->id, 'reason' => $reason],
            ]);

            $assignee = $pqrs->assignee;

            if ($assignee !== null && ! $assignee->canAccessSede($sede->id)) {
                $this->unassign($pqrs, $by, "Se quitó la asignación a {$assignee->name}: no tiene acceso a la sede «{$sede->name}».");
            }

            return true;
        });

        // Se avisa a la sede nueva solo si la solicitud sigue abierta.
        if ($moved && $pqrs->status->isOpen()) {
            /** @var Tenant $tenant */
            $tenant = tenant();
            PqrsArrivedAtSede::dispatch($pqrs, $tenant, $by);
        }
    }

    /**
     * Quita a un usuario desactivado de las PQRSF abiertas que tenía a cargo,
     * para que otra persona de la sede las tome. Las respondidas o cerradas
     * conservan su responsable; si se reabren, quedan libres (ver changeStatus).
     *
     * @return int Cuántas solicitudes quedaron sin responsable
     */
    public function releaseInactiveAssignments(User $user, ?User $by): int
    {
        if ($user->is_active) {
            return 0;
        }

        $lost = Pqrs::open()->where('assigned_to', $user->id)->get();

        foreach ($lost as $pqrs) {
            $this->unassign($pqrs, $by, "Se quitó la asignación a {$user->name}: su usuario fue desactivado.");
        }

        return $lost->count();
    }

    /**
     * Quita a un usuario de las PQRSF abiertas que ya no puede ver (p. ej. un
     * agente al que le quitaron una sede, o un administrador que pasó a agente).
     *
     * @return int Cuántas solicitudes quedaron sin responsable
     */
    public function releaseInaccessibleAssignments(User $user, ?User $by): int
    {
        $user->unsetRelation('sedes');
        $ids = $user->accessibleSedeIds();

        if ($ids === null) {
            return 0;
        }

        $lost = Pqrs::open()
            ->with('sede')
            ->where('assigned_to', $user->id)
            ->where(fn ($q) => $q->whereNull('sede_id')->orWhereNotIn('sede_id', $ids))
            ->get();

        foreach ($lost as $pqrs) {
            $sede = $pqrs->sede?->name;

            $this->unassign($pqrs, $by, $sede === null
                ? "Se quitó la asignación a {$user->name}: la solicitud no tiene sede y solo la ven los administradores."
                : "Se quitó la asignación a {$user->name}: ya no tiene acceso a la sede «{$sede}».");
        }

        return $lost->count();
    }

    /**
     * Deja la PQRSF sin responsable y lo registra en el historial interno.
     */
    protected function unassign(Pqrs $pqrs, ?User $by, string $body): void
    {
        $previous = $pqrs->assigned_to;

        $pqrs->forceFill(['assigned_to' => null])->save();
        $pqrs->setRelation('assignee', null);

        $pqrs->activities()->create([
            'user_id' => $by?->id, // null: lo hizo el super administrador
            'type' => PqrsActivity::TYPE_ASSIGNED,
            'body' => $body,
            'is_public' => false,
            'meta' => ['from' => $previous, 'to' => null],
        ]);
    }

    /**
     * Relee la PQRSF bloqueando su fila hasta que termine la transacción: si
     * dos personas actúan a la vez sobre la misma solicitud, van en fila.
     */
    protected function lockAndRefresh(Pqrs $pqrs): void
    {
        Pqrs::query()->whereKey($pqrs->getKey())->lockForUpdate()->first();
        $pqrs->refresh();
    }

    /**
     * Si la PQRSF tiene responsable, solo él o un administrador actúan sobre ella.
     */
    protected function ensureInCharge(Pqrs $pqrs, User $user, string $field, string $action): void
    {
        if ($this->isInCharge($pqrs, $user)) {
            return;
        }

        throw ValidationException::withMessages([
            $field => 'Esta solicitud está a cargo de '.($pqrs->assignee->name ?? 'otra persona').". Solo esa persona o un administrador pueden {$action}.",
        ]);
    }

    /**
     * Ver Pqrs::canBeHandledBy(): el responsable, un administrador o, si
     * nadie la puede estar atendiendo, cualquiera que la vea.
     */
    protected function isInCharge(Pqrs $pqrs, User $user): bool
    {
        return $pqrs->canBeHandledBy($user);
    }

    /**
     * Reglas para responder al ciudadano. Con $take, quien responde queda
     * como responsable (en la misma transacción que la respuesta).
     */
    protected function ensureCanRespond(Pqrs $pqrs, User $user, bool $take): void
    {
        if ($pqrs->status === PqrsStatus::Cerrada) {
            throw ValidationException::withMessages([
                'body' => 'La solicitud está terminada. Reábrela (con un motivo) antes de enviar una nueva respuesta.',
            ]);
        }

        if ($pqrs->assigned_to === $user->id) {
            return;
        }

        $this->ensureInCharge($pqrs, $user, 'body', 'responderla');

        if (! $take) {
            throw ValidationException::withMessages([
                'body' => 'Para responder debes ser el responsable de esta solicitud.',
            ]);
        }

        $this->recordAssignment($pqrs, $user, $user);
    }

    /**
     * Cambia el responsable y lo deja en el historial interno (sin validar).
     */
    protected function recordAssignment(Pqrs $pqrs, ?User $assignee, User $by): void
    {
        $current = $pqrs->assignee;

        $body = match (true) {
            $assignee === null => 'Se quitó la asignación a '.($current->name ?? '—').'.',
            $current === null => "Solicitud asignada a {$assignee->name}.",
            default => "Solicitud reasignada de {$current->name} a {$assignee->name}.",
        };

        $pqrs->forceFill(['assigned_to' => $assignee?->id])->save();
        $pqrs->setRelation('assignee', $assignee);

        $pqrs->activities()->create([
            'user_id' => $by->id,
            'type' => PqrsActivity::TYPE_ASSIGNED,
            'body' => $body,
            'is_public' => false,
            'meta' => ['from' => $current?->id, 'to' => $assignee?->id],
        ]);
    }

    /**
     * Si el responsable ya no puede atender la PQRSF (desactivado o sin
     * acceso a su sede), la deja sin responsable.
     */
    protected function releaseIfUnavailable(Pqrs $pqrs, User $by): void
    {
        $assignee = $pqrs->assignee;

        if ($assignee === null) {
            return;
        }

        if (! $assignee->is_active) {
            $this->unassign($pqrs, $by, "Se quitó la asignación a {$assignee->name}: su usuario está desactivado.");
        } elseif (! $assignee->canAccessSede($pqrs->sede_id)) {
            $this->unassign($pqrs, $by, "Se quitó la asignación a {$assignee->name}: ya no tiene acceso a la sede de esta solicitud.");
        }
    }

    /**
     * Aplica un cambio de estado y lo deja en el historial (visible para el ciudadano).
     * No valida reglas: eso lo hace changeStatus() para los cambios manuales.
     */
    protected function transition(Pqrs $pqrs, PqrsStatus $to, ?User $user, ?string $reason = null): void
    {
        $from = $pqrs->status;

        if ($from === $to) {
            return;
        }

        $pqrs->status = $to;

        if ($to === PqrsStatus::Cerrada) {
            $pqrs->closed_at = now();
        } elseif ($from === PqrsStatus::Cerrada) {
            $pqrs->closed_at = null;
        }

        $pqrs->save();

        $body = "Estado cambiado de «{$from->label()}» a «{$to->label()}».";

        if ($reason !== null) {
            $body .= "\nMotivo: {$reason}";
        }

        $pqrs->activities()->create([
            'user_id' => $user?->id,
            'type' => PqrsActivity::TYPE_STATUS,
            'body' => $body,
            'is_public' => true,
            'meta' => ['from' => $from->value, 'to' => $to->value, 'reason' => $reason],
        ]);
    }

    /**
     * Siguiente número de radicado: PREFIJO-AÑO-00001, o con el formato por
     * sede PREFIJO-CÓDIGO_SEDE-AÑO-0001 (p. ej. PQRS-33-2026-0019), si la
     * empresa lo eligió y la sede tiene código. Cada sede lleva su propio
     * consecutivo, que vuelve a empezar cada año. El radicado no cambia si
     * después la PQRSF se traslada de sede.
     *
     * Usa un contador por prefijo y año (tabla pqrs_sequences). La fila queda
     * bloqueada por el UPDATE hasta que termina la transacción, así dos
     * radicaciones simultáneas nunca reciben el mismo número y un radicado
     * nunca se reutiliza (aunque se borre una PQRSF).
     *
     * @param  array<string, mixed>|null  $schema  Formulario resuelto (para no volver a calcularlo)
     */
    protected function nextRadicado(Tenant $tenant, ?int $sedeId = null, ?array $schema = null): string
    {
        $schema ??= $tenant->resolvedFormSchema();
        $code = ($schema['radicado_format'] ?? 'company') === 'sede' && $sedeId !== null
            ? Sede::whereKey($sedeId)->value('code')
            : null;

        $scope = filled($code)
            ? "{$tenant->radicado_prefix}-{$code}-".now()->year
            : $tenant->radicado_prefix.'-'.now()->year;
        $counter = fn () => DB::table('pqrs_sequences')->where('scope', $scope);

        if ($counter()->increment('last_value', 1, ['updated_at' => now()]) === 0) {
            // Primer radicado del año, o empresa que venía de antes del contador:
            // arrancamos desde el mayor consecutivo que ya exista.
            DB::table('pqrs_sequences')->insertOrIgnore([
                'scope' => $scope,
                'last_value' => $this->highestExistingSequence($scope),
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $counter()->increment('last_value', 1, ['updated_at' => now()]);
        }

        return sprintf(filled($code) ? '%s-%04d' : '%s-%05d', $scope, (int) $counter()->value('last_value'));
    }

    /**
     * Mayor consecutivo usado con ese prefijo y año (comparando números, no texto).
     */
    protected function highestExistingSequence(string $scope): int
    {
        return (int) Pqrs::where('radicado', 'like', $scope.'-%')
            ->pluck('radicado')
            ->map(fn (string $radicado) => (int) Str::afterLast($radicado, '-'))
            ->max();
    }

    /**
     * Ejecuta $callback en una transacción. Si algo falla, borra del disco los
     * archivos que alcanzaron a guardarse para no dejar basura.
     *
     * @param  Closure(array<int, string>&): mixed  $callback
     */
    protected function transactionWithFiles(Closure $callback): mixed
    {
        $stored = [];

        try {
            return DB::transaction(function () use ($callback, &$stored) {
                return $callback($stored);
            });
        } catch (Throwable $e) {
            if ($stored !== []) {
                Storage::disk('local')->delete($stored);
            }

            throw $e;
        }
    }

    /**
     * @param  list<UploadedFile>  $files
     * @param  array<int, string>  $stored  Rutas guardadas (para limpiar si algo falla)
     */
    protected function storeAttachments(Pqrs $pqrs, array $files, PqrsActivity $activity, array &$stored): void
    {
        foreach ($files as $file) {
            $path = $file->store("pqrs/{$pqrs->radicado}", 'local');

            if ($path === false) {
                throw new RuntimeException("No fue posible guardar el archivo «{$file->getClientOriginalName()}».");
            }

            $stored[] = $path;

            $pqrs->attachments()->create([
                'activity_id' => $activity->id,
                // El nombre lo manda el navegador: se recorta al tamaño de la columna.
                'original_name' => mb_substr($file->getClientOriginalName(), 0, 255),
                'path' => $path,
                // El tipo se detecta en el servidor (el del navegador se puede falsear).
                'mime_type' => mb_substr((string) $file->getMimeType(), 0, 120),
                'size' => $file->getSize(),
            ]);
        }
    }

    /**
     * Tope diario de acuses de recibo por dirección (todas las empresas).
     *
     * Un robot que pase el «No soy un robot» podría radicar muchas veces con
     * el correo de otra persona para llenarle el buzón; si esa persona los
     * marca como spam, Outlook o Gmail bloquean el buzón que envía. La PQRSF
     * se radica igual y el radicado se ve en pantalla.
     */
    protected function mayAcknowledge(string $email): bool
    {
        $key = 'pqrs-ack|'.hash('sha256', mb_strtolower(trim($email)));

        return RateLimiter::attempt($key, max(1, (int) config('pqrs.mail.acks_per_address')), fn () => true, 86400) === true;
    }

    /**
     * Un fallo del correo (o de la cola) nunca debe impedir la radicación ni la respuesta.
     */
    protected function safely(Closure $send): void
    {
        try {
            $send();
        } catch (Throwable $e) {
            report($e);
        }
    }
}
