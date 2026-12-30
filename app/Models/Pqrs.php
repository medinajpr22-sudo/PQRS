<?php

namespace App\Models;

use App\Enums\PqrsChannel;
use App\Enums\PqrsStatus;
use App\Enums\RiskLevel;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Solicitud PQRSF (vive en la base de datos de cada empresa).
 *
 * @property int $id
 * @property string $radicado
 * @property string $type
 * @property int|null $sede_id
 * @property RiskLevel|null $risk_level Solo en reclamos de empresas de salud
 * @property PqrsStatus $status
 * @property string $channel Ver App\Enums\PqrsChannel
 * @property Carbon|null $received_at Cuándo se recibió; el plazo se cuenta desde aquí
 * @property string $requester_name
 * @property string|null $requester_document_type
 * @property string|null $requester_document
 * @property string|null $requester_email Nulo si es anónima y no dejó correo
 * @property bool $is_anonymous
 * @property string|null $tracking_code Código para consultar las anónimas
 * @property string|null $requester_phone
 * @property bool|null $requester_is_affected Nulo si la empresa no pide datos de salud
 * @property string|null $requester_relationship Parentesco de quien radica con el afectado
 * @property string|null $affected_name
 * @property string|null $affected_document_type
 * @property string|null $affected_document
 * @property string|null $affected_phone
 * @property string|null $affected_email
 * @property string|null $eps
 * @property string|null $health_regime
 * @property string|null $service Servicio recibido
 * @property Carbon|null $attended_on Fecha de atención
 * @property string $subject
 * @property string $description
 * @property array<int, array{key: string, label: string, value: mixed}>|null $extra_fields
 * @property int|null $assigned_to
 * @property int|null $registered_by Quién la registró desde el panel (nulo si llegó por el portal)
 * @property string|null $complaint_area Área a la que va dirigida una queja
 * @property string|null $reason_group Grupo del motivo de un reclamo
 * @property string|null $reason Motivo principal de la queja o el reclamo
 * @property string|null $quality_attribute Atributo de la calidad (quejas y reclamos)
 * @property Carbon|null $due_at
 * @property Carbon|null $warn_at Desde cuándo está «por vencer» (ver Sla::warnAt)
 * @property Carbon|null $responded_at
 * @property Carbon|null $closed_at
 * @property string|null $ip_address
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class Pqrs extends Model
{
    /** Semáforo: abierta y con tiempo de sobra. */
    public const DUE_ON_TIME = 'on_time';

    /** Semáforo: abierta y le queda poco (ver Sla::warnAt). */
    public const DUE_SOON = 'due_soon';

    /** Semáforo: abierta y ya pasó el plazo. */
    public const DUE_OVERDUE = 'overdue';

    /** Ya se atendió (terminada o respondida). */
    public const DUE_DONE = 'done';

    public const DUE_STATES = [self::DUE_ON_TIME, self::DUE_SOON, self::DUE_OVERDUE];

    protected $table = 'pqrs';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'status' => PqrsStatus::class,
            'risk_level' => RiskLevel::class,
            'extra_fields' => 'array',
            'requester_is_affected' => 'boolean',
            'is_anonymous' => 'boolean',
            'attended_on' => 'date',
            'received_at' => 'datetime',
            'due_at' => 'datetime',
            'warn_at' => 'datetime',
            'responded_at' => 'datetime',
            'closed_at' => 'datetime',
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'radicado';
    }

    /**
     * @return HasMany<PqrsActivity, $this>
     */
    public function activities(): HasMany
    {
        return $this->hasMany(PqrsActivity::class)->latest('id');
    }

    /**
     * @return HasMany<PqrsAttachment, $this>
     */
    public function attachments(): HasMany
    {
        return $this->hasMany(PqrsAttachment::class);
    }

    /**
     * @return BelongsTo<Sede, $this>
     */
    public function sede(): BelongsTo
    {
        return $this->belongsTo(Sede::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function registeredBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'registered_by');
    }

    /**
     * Solo las PQRSF que este usuario puede ver: todas si es administrador;
     * las de sus sedes si es agente.
     *
     * @param  Builder<self>  $query
     */
    public function scopeVisibleTo(Builder $query, User $user): void
    {
        $ids = $user->accessibleSedeIds();

        if ($ids !== null) {
            $query->whereIn('sede_id', $ids);
        }
    }

    /**
     * Primero los reclamos de riesgo vital (los de un menor de edad antes),
     * luego los priorizados y después el resto.
     *
     * @param  Builder<self>  $query
     */
    public function scopeOrderByRisk(Builder $query): void
    {
        $query->orderByRaw("case risk_level when 'vital_menor' then 0 when 'vital' then 1 when 'priorizado' then 2 else 3 end");
    }

    /**
     * @param  Builder<self>  $query
     */
    public function scopeOpen(Builder $query): void
    {
        $query->whereIn('status', PqrsStatus::openValues());
    }

    /**
     * @param  Builder<self>  $query
     */
    public function scopeOverdue(Builder $query): void
    {
        $query->whereIn('status', PqrsStatus::openValues())->where('due_at', '<', now());
    }

    public function isOverdue(): bool
    {
        return $this->status->isOpen() && $this->due_at !== null && $this->due_at->isPast();
    }

    /**
     * Estado del semáforo: en plazo, por vencer, vencida o atendida.
     */
    public function dueState(): string
    {
        if (! $this->status->isOpen()) {
            return self::DUE_DONE;
        }

        if ($this->isOverdue()) {
            return self::DUE_OVERDUE;
        }

        return $this->warn_at !== null && $this->warn_at->isPast() ? self::DUE_SOON : self::DUE_ON_TIME;
    }

    /**
     * Horas desde que se recibió hasta que se respondió (o hasta ahora, si
     * sigue abierta).
     */
    public function hoursOpen(): int
    {
        $from = $this->received_at ?? $this->created_at;
        $until = $this->status->isOpen() ? now() : ($this->responded_at ?? $this->closed_at ?? now());

        return (int) max(0, floor($from->diffInMinutes($until) / 60));
    }

    /**
     * ¿Se respondió dentro del plazo? Nulo mientras siga abierta o si no
     * tiene plazo («Cumplimiento en la oportunidad de respuesta» del FO-127).
     */
    public function answeredOnTime(): ?bool
    {
        if ($this->status->isOpen() || $this->due_at === null) {
            return null;
        }

        $answered = $this->responded_at ?? $this->closed_at;

        return $answered === null ? null : $answered->lessThanOrEqualTo($this->due_at);
    }

    /**
     * Filtra por estado del semáforo (solo abiertas).
     *
     * @param  Builder<self>  $query
     */
    public function scopeWhereDueState(Builder $query, string $state): void
    {
        match ($state) {
            self::DUE_OVERDUE => $query->overdue(),
            self::DUE_SOON => $query->open()
                ->where('due_at', '>=', now())
                ->where('warn_at', '<=', now()),
            self::DUE_ON_TIME => $query->open()
                ->where(fn ($q) => $q->whereNull('due_at')->orWhere('due_at', '>=', now()))
                ->where(fn ($q) => $q->whereNull('warn_at')->orWhere('warn_at', '>', now())),
            default => null,
        };
    }

    /**
     * Responsable como se muestra. Si la empresa definió un cargo
     * (form_schema «assignee_label»), el agente de la sede sale como
     * «Dirección · Sede Bello»; un administrador sale con su nombre.
     */
    public function assigneeName(?string $label = null): ?string
    {
        $assignee = $this->assignee;

        return filled($label) && $assignee?->isAgent() && $this->sede !== null
            ? "{$label} · {$this->sede->displayName()}"
            : $assignee?->name;
    }

    /**
     * ¿Tiene un responsable que todavía puede atenderla? No cuenta uno
     * desactivado o que ya no tiene acceso a su sede.
     */
    public function hasAvailableAssignee(): bool
    {
        $assignee = $this->assignee;

        return $assignee !== null && $assignee->is_active && $assignee->canAccessSede($this->sede_id);
    }

    /**
     * ¿Puede $user actuar sobre ella (estado, sede, responder)? Sí si es
     * administrador, si es su responsable o si nadie la puede estar atendiendo.
     */
    public function canBeHandledBy(User $user): bool
    {
        return $user->isAdmin()
            || $this->assigned_to === $user->id
            || ! $this->hasAvailableAssignee();
    }

    /**
     * Llegó por otro medio (buzón, correo, escrito) o sin correo: al
     * responderla hay que indicar la fecha real en que se le respondió.
     */
    public function asksResponseDate(): bool
    {
        return $this->channel !== PqrsChannel::Web->value || $this->requester_email === null;
    }
}
