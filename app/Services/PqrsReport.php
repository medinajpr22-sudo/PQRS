<?php

namespace App\Services;

use App\Enums\PqrsChannel;
use App\Enums\PqrsStatus;
use App\Enums\PqrsType;
use App\Enums\RiskLevel;
use App\Models\Pqrs;
use App\Models\PqrsActivity;
use App\Models\Sede;
use App\Models\User;
use App\Support\Sla;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

/**
 * Informe mensual de gestión de PQRSF con el formato FO-127 («Informe
 * consolidado de gestión PQRS-F»): las del portal y las registradas por
 * otros medios, por fecha de recibido.
 *
 * Los textos de clasificación, canal, estado y cumplimiento son los mismos
 * de la plantilla (en mayúsculas), porque sus fórmulas cuentan por ellos.
 * Debe llamarse con la base de la empresa activa.
 */
class PqrsReport
{
    /** Valor de las celdas sin dato, como en el formato. */
    public const NONE = 'NO REFIERE';

    /** Clasificaciones del FO-127 (hoja «INFORME POR SEDE», filas 10 a 17). */
    public const FO127_CLASSIFICATIONS = [
        'derecho_peticion' => 'DERECHO DE PETICIÓN',
        'peticion' => 'PETICIÓN',
        'queja' => 'QUEJA',
        'reclamo:simple' => 'RECLAMO SIMPLE',
        'reclamo:priorizado' => 'RECLAMO PRIORIZADO',
        'reclamo:vital' => 'RECLAMO RIESGO VITAL',
        // El formato no separa el de un menor de edad: cuenta como riesgo vital.
        'reclamo:vital_menor' => 'RECLAMO RIESGO VITAL',
        'sugerencia' => 'SUGERENCIA',
        'felicitacion' => 'FELICITACIÓN',
    ];

    /** Clasificaciones que la plantilla no resume, pero sí registra. */
    public const OTHER_CLASSIFICATIONS = [
        'tutela' => 'TUTELAS',
        'denuncia' => 'DENUNCIA',
    ];

    public const CHANNELS = [
        'radicado_escrito' => 'RADICADO ESCRITO',
        'buzon' => 'BUZÓN DE SUGERENCIAS',
        'web' => 'PÁGINA WEB',
        'correo' => 'CORREO ELECTRÓNICO',
    ];

    public function __construct(
        /** Primer día del mes. */
        public readonly CarbonImmutable $month,
        private readonly ?User $viewer = null,
        /** Id de una sede, o null para todas (informe nacional). */
        public readonly ?int $sedeId = null,
        /**
         * Filtros opcionales: type (petición, queja…), channel (web, buzón…)
         * y anonymous («si» o «no»). Ver filtersFrom().
         *
         * @var array{type?: string, channel?: string, anonymous?: string}
         */
        public readonly array $filters = [],
    ) {}

    /**
     * Filtros válidos de la consulta (?type=&channel=&anonymous=).
     *
     * @param  array<string, mixed>  $query
     * @return array{type?: string, channel?: string, anonymous?: string}
     */
    public static function filtersFrom(array $query): array
    {
        $filters = [];
        $type = $query['type'] ?? null;
        $channel = $query['channel'] ?? null;
        $anonymous = $query['anonymous'] ?? null;

        if (is_string($type) && PqrsType::tryFrom($type) !== null) {
            $filters['type'] = $type;
        }

        if (is_string($channel) && PqrsChannel::tryFrom($channel) !== null) {
            $filters['channel'] = $channel;
        }

        if (in_array($anonymous, ['si', 'no'], true)) {
            $filters['anonymous'] = $anonymous;
        }

        return $filters;
    }

    /**
     * Opciones de los filtros para la pantalla del informe.
     *
     * @param  list<array<string, mixed>>  $types  Tipos de la empresa (form_schema)
     * @return array<string, list<array{value: string, label: string}>>
     */
    public static function filterOptions(array $types): array
    {
        return [
            'types' => array_values(array_map(
                fn (array $t) => ['value' => (string) $t['key'], 'label' => (string) $t['label']],
                array_filter($types, fn (array $t) => ($t['enabled'] ?? true) && PqrsType::tryFrom((string) $t['key']) !== null),
            )),
            'channels' => array_map(
                fn (PqrsChannel $c) => ['value' => $c->value, 'label' => $c->label()],
                PqrsChannel::cases(),
            ),
            'anonymous' => [
                ['value' => 'no', 'label' => 'Con datos del solicitante'],
                ['value' => 'si', 'label' => 'Anónimas'],
            ],
        ];
    }

    /**
     * Mes «2026-11» (o el actual si no es válido).
     */
    public static function monthFrom(?string $value): CarbonImmutable
    {
        $month = is_string($value) && preg_match('/^\d{4}-\d{2}$/', $value) === 1
            ? CarbonImmutable::createFromFormat('!Y-m', $value)
            : null;

        return ($month !== null && $month->format('Y-m') === $value ? $month : CarbonImmutable::now())->startOfMonth();
    }

    public function from(): CarbonImmutable
    {
        return $this->month->startOfMonth();
    }

    public function to(): CarbonImmutable
    {
        return $this->month->endOfMonth();
    }

    /**
     * PQRSF recibidas en el mes (las que ve quien consulta).
     *
     * @return Builder<Pqrs>
     */
    public function query(): Builder
    {
        $range = [$this->from(), $this->to()];

        return Pqrs::query()
            ->when($this->viewer !== null, fn ($q) => $q->visibleTo($this->viewer))
            ->when($this->sedeId !== null, fn ($q) => $q->where('pqrs.sede_id', $this->sedeId))
            ->when($this->filters['type'] ?? null, fn ($q, string $type) => $q->where('pqrs.type', $type))
            // Las del portal antiguas no tienen canal: son de la página web.
            ->when($this->filters['channel'] ?? null, fn ($q, string $channel) => $channel === PqrsChannel::Web->value
                ? $q->where(fn ($q) => $q->where('pqrs.channel', $channel)->orWhereNull('pqrs.channel'))
                : $q->where('pqrs.channel', $channel))
            ->when($this->filters['anonymous'] ?? null, fn ($q, string $anonymous) => $q->where('pqrs.is_anonymous', $anonymous === 'si'))
            // Columnas con tabla: each() une las sedes, que también tienen created_at.
            ->where(fn ($q) => $q
                ->whereBetween('pqrs.received_at', $range)
                ->orWhere(fn ($q) => $q->whereNull('pqrs.received_at')->whereBetween('pqrs.created_at', $range)));
    }

    /**
     * Recorre las PQRSF del mes en orden de sede y de recibido, como el formato.
     *
     * @param  Closure(Pqrs): void  $callback
     */
    public function each(Closure $callback): void
    {
        $this->query()
            ->with(['sede:id,name', 'activities' => fn ($q) => $q->where('type', PqrsActivity::TYPE_RESPONSE)])
            ->leftJoin('sedes', 'sedes.id', '=', 'pqrs.sede_id')
            ->select('pqrs.*')
            ->orderByRaw('sedes.name is null')
            ->orderBy('sedes.name')
            ->orderByRaw('coalesce(pqrs.received_at, pqrs.created_at)')
            ->orderBy('pqrs.id')
            ->chunk(500, fn ($chunk) => $chunk->each($callback));
    }

    /**
     * Fila del registro consolidado (columnas B a Y del FO-127).
     *
     * @return array<string, string|int|CarbonImmutable|null>
     */
    public function row(Pqrs $p): array
    {
        $none = fn (?string $value) => filled($value) ? trim((string) $value) : self::NONE;
        $closed = ! $p->status->isOpen();
        $response = $p->activities->first(fn (PqrsActivity $a) => $a->type === PqrsActivity::TYPE_RESPONSE);
        $answeredAt = $p->responded_at ?? ($closed ? $p->closed_at : null);

        return [
            'B' => self::sedeLabel($p->sede?->name),
            'C' => $p->is_anonymous ? 'ANÓNIMO' : $none($p->requester_name),
            'D' => $p->is_anonymous ? 'N/A' : self::documentType($p->requester_document_type),
            'E' => $p->is_anonymous ? self::NONE : $none($p->requester_document),
            'F' => $none($p->requester_phone),
            'G' => $none($p->requester_email),
            // Si el peticionario es el mismo paciente, sus datos se repiten.
            'H' => $p->requester_is_affected ? $none($p->requester_name) : $none($p->affected_name),
            'I' => self::documentType($p->requester_is_affected ? $p->requester_document_type : $p->affected_document_type),
            'J' => $p->requester_is_affected ? $none($p->requester_document) : $none($p->affected_document),
            'K' => $p->requester_is_affected ? $none($p->requester_phone) : $none($p->affected_phone),
            'L' => $p->requester_is_affected ? $none($p->requester_email) : $none($p->affected_email),
            'M' => filled($p->eps) ? Str::upper($p->eps) : self::NONE,
            'N' => self::regime($p->health_regime),
            'O' => filled($p->service) ? Str::upper($p->service) : self::NONE,
            'P' => self::CHANNELS[$p->channel] ?? Str::upper(PqrsChannel::labelFor($p->channel) ?? $p->channel),
            'Q' => CarbonImmutable::instance($p->received_at ?? $p->created_at),
            'R' => $p->description,
            'S' => $this->classification($p),
            'T' => $response?->body,
            'U' => $answeredAt !== null ? CarbonImmutable::instance($answeredAt) : null,
            // El atributo de la calidad solo aplica a los reclamos.
            'V' => $p->type === PqrsType::Reclamo->value && filled($p->quality_attribute) ? Str::upper($p->quality_attribute) : 'N/A',
            'W' => $closed ? 'CERRADO' : 'ABIERTO',
            'X' => $closed ? self::responseDays($p) : null,
            'Y' => $this->compliance($p),
        ];
    }

    /**
     * Resumen del mes, igual a la hoja «INFORME POR SEDE» (pero de todas las
     * sedes juntas, o de la elegida).
     *
     * @return array<string, mixed>
     */
    public function summary(): array
    {
        $types = array_fill_keys(array_values(self::FO127_CLASSIFICATIONS), 0);
        $status = ['ABIERTO' => 0, 'CERRADO' => 0];
        $onTime = ['SI' => 0, 'NO' => 0];
        $channels = array_fill_keys(array_values(self::CHANNELS), 0);
        $sedes = [];
        $total = 0;

        $this->each(function (Pqrs $p) use (&$types, &$status, &$onTime, &$channels, &$sedes, &$total) {
            $row = $this->row($p);
            $total++;
            $types[$row['S']] = ($types[$row['S']] ?? 0) + 1;
            $status[$row['W']]++;
            $channels[$row['P']] = ($channels[$row['P']] ?? 0) + 1;

            if (isset($onTime[$row['Y']])) {
                $onTime[$row['Y']]++;
            }

            $sedes[$row['B']] ??= ['name' => $row['B'], 'total' => 0, 'open' => 0, 'closed' => 0, 'on_time' => 0, 'late' => 0];
            $sedes[$row['B']]['total']++;
            $sedes[$row['B']][$row['W'] === 'CERRADO' ? 'closed' : 'open']++;
            $sedes[$row['B']]['on_time'] += $row['Y'] === 'SI' ? 1 : 0;
            $sedes[$row['B']]['late'] += $row['Y'] === 'NO' ? 1 : 0;
        });

        $toList = fn (array $values) => array_map(fn ($label, $value) => ['label' => $label, 'value' => $value], array_keys($values), array_values($values));

        return [
            'total' => $total,
            'classifications' => $toList($types),
            'status' => $toList($status),
            'on_time' => $toList($onTime),
            'channels' => $toList($channels),
            'sedes' => array_values($sedes),
        ];
    }

    /**
     * Escribe el FO-127 del mes en $path (plantilla de la empresa).
     *
     * @param  array<string, mixed>  $schema  Formulario resuelto de la empresa
     */
    public function writeFo127(string $path, array $schema): int
    {
        $rows = [];
        $this->each(function (Pqrs $p) use (&$rows) {
            $rows[] = $this->row($p);
        });

        $sedeNames = Sede::query()->orderBy('name')->pluck('name')
            ->map(fn (string $name) => self::sedeLabel($name))->all();
        if (collect($rows)->contains(fn (array $r) => $r['B'] === 'SIN SEDE')) {
            $sedeNames[] = 'SIN SEDE';
        }

        // La hoja «INFORME POR SEDE» muestra una sede (se cambia en la lista):
        // la elegida o, en el nacional, la primera que tenga PQRSF.
        $selected = $this->sedeId !== null
            ? self::sedeLabel(Sede::find($this->sedeId)?->name)
            : ($rows[0]['B'] ?? ($sedeNames[0] ?? 'SIN SEDE'));

        // Una fila por clasificación del formato (el riesgo vital de un menor
        // comparte la de «RECLAMO RIESGO VITAL», con el plazo del adulto).
        $listed = array_diff_key(self::FO127_CLASSIFICATIONS, ['reclamo:vital_menor' => true]);
        $classifications = [...array_values($listed), self::OTHER_CLASSIFICATIONS['tutela']];
        $days = array_map(fn (string $key) => $this->slaDays($schema, $key), [...array_keys($listed), 'tutela']);

        Fo127Workbook::write(
            self::template(),
            $path,
            $rows,
            ['sede' => $selected, 'from' => $this->from(), 'to' => $this->to()],
            [
                'A' => [...array_map(fn (string $a) => Str::upper($a), $schema['catalogs']['quality_attributes'] ?? []), 'N/A'],
                'B' => array_values(self::CHANNELS),
                'C' => ['ABIERTO', 'CERRADO'],
                'D' => ['CONTRIBUTIVO', 'SUBSIDIADO', 'EXCEPCIÓN', 'ESPECIAL', 'PARTICULAR', 'NO REGISTRA', self::NONE],
                'F' => array_values(array_unique($sedeNames)) ?: ['SIN SEDE'],
                'G' => [...array_map(fn (string $s) => Str::upper($s), $schema['services'] ?? []), self::NONE],
                'H' => $classifications,
                'I' => $days,
            ],
        );

        return count($rows);
    }

    /**
     * Plantilla FO-127: la de la empresa si subió una propia
     * (storage/app/private/plantillas/FO-127.xlsx) o la de la plataforma.
     */
    public static function template(): string
    {
        $own = storage_path('app/private/plantillas/FO-127.xlsx');

        return is_file($own) ? $own : resource_path('templates/FO-127.xlsx');
    }

    public function classification(Pqrs $p): string
    {
        $key = $p->type === PqrsType::Reclamo->value
            ? 'reclamo:'.($p->risk_level ?? RiskLevel::Simple)->value
            : $p->type;

        return self::FO127_CLASSIFICATIONS[$key]
            ?? self::OTHER_CLASSIFICATIONS[$key]
            ?? Str::upper(PqrsType::tryFrom($p->type)?->label() ?? $p->type);
    }

    /**
     * «SI»: respondida a tiempo. «NO»: respondida tarde, o abierta y ya
     * vencida. «NO REFIERE»: abierta y todavía en plazo.
     */
    public function compliance(Pqrs $p): string
    {
        if ($p->status->isOpen()) {
            return $p->isOverdue() ? 'NO' : self::NONE;
        }

        return $p->answeredOnTime() === false ? 'NO' : 'SI';
    }

    /**
     * Días calendario entre el recibido y la respuesta («Días de respuesta»).
     */
    public static function responseDays(Pqrs $p): ?int
    {
        $answered = $p->responded_at ?? ($p->status === PqrsStatus::Cerrada ? $p->closed_at : null);

        if ($answered === null) {
            return null;
        }

        $from = CarbonImmutable::instance($p->received_at ?? $p->created_at)->startOfDay();

        return (int) max(0, $from->diffInDays(CarbonImmutable::instance($answered)->startOfDay()));
    }

    /**
     * Días de plazo de una clasificación (hoja «LISTADOS», columna I).
     *
     * @param  array<string, mixed>  $schema
     */
    private function slaDays(array $schema, string $key): int
    {
        [$type, $risk] = str_contains($key, ':') ? explode(':', $key) : [$key, null];
        $schemaWithRisk = $risk !== null ? [...$schema, 'risk_levels' => true] : $schema;
        $sla = Sla::for($schemaWithRisk, $type, $risk);

        return match ($sla['unit']) {
            Sla::HOURS => (int) max(1, ceil($sla['value'] / 24)),
            default => $sla['value'],
        };
    }

    public static function sedeLabel(?string $name): string
    {
        return filled($name) ? Str::upper(trim((string) $name)) : 'SIN SEDE';
    }

    private static function documentType(?string $type): string
    {
        return match ($type) {
            null, '', 'NR' => self::NONE,
            'CC', 'TI', 'CE', 'RC', 'PA' => $type,
            default => 'OTRO',
        };
    }

    private static function regime(?string $regime): string
    {
        return match ($regime) {
            'contributivo' => 'CONTRIBUTIVO',
            'subsidiado' => 'SUBSIDIADO',
            'especial' => 'ESPECIAL',
            'particular' => 'PARTICULAR',
            null, '', PqrsRegistrationRules::NO_REGIME => self::NONE,
            default => Str::upper($regime),
        };
    }

    /**
     * Sedes para elegir en el informe (las que ve quien consulta).
     *
     * @return list<array{value: string, label: string}>
     */
    public static function sedeOptions(?User $viewer): array
    {
        $ids = $viewer?->accessibleSedeIds();

        return array_values(Sede::query()
            ->when($ids !== null, fn ($q) => $q->whereIn('id', $ids))
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (Sede $s) => ['value' => (string) $s->id, 'label' => $s->name])
            ->all());
    }
}
