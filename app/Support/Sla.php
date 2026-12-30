<?php

namespace App\Support;

use App\Enums\PqrsType;
use App\Enums\RiskLevel;
use Carbon\CarbonImmutable;
use DateTimeInterface;

/**
 * Plazos de respuesta (SLA) configurables por empresa.
 *
 * Cada tipo de solicitud tiene un plazo en días hábiles, días calendario u
 * horas (form_schema.types.*.sla_days + sla_unit). Los reclamos con nivel de
 * riesgo (Supersalud) usan el plazo de su nivel (form_schema.risk_sla):
 * por defecto riesgo vital de un menor de edad 8 h, vital 24 h, priorizado
 * 48 h y simple 72 h.
 *
 * Los días hábiles se cuentan con los festivos del país de la sede
 * (Colombia por defecto; ver BusinessDays).
 */
class Sla
{
    public const BUSINESS_DAYS = 'business_days';

    public const CALENDAR_DAYS = 'calendar_days';

    public const HOURS = 'hours';

    public const UNITS = [self::BUSINESS_DAYS, self::CALENDAR_DAYS, self::HOURS];

    /** Topes por unidad (validación del formulario). */
    public const MAX = [self::BUSINESS_DAYS => 90, self::CALENDAR_DAYS => 120, self::HOURS => 720];

    /**
     * Plazos por defecto de los niveles de riesgo.
     *
     * @return array<string, array{value: int, unit: string}>
     */
    public static function defaultRiskSla(): array
    {
        return [
            RiskLevel::VitalMenor->value => ['value' => 8, 'unit' => self::HOURS],
            RiskLevel::Vital->value => ['value' => 24, 'unit' => self::HOURS],
            RiskLevel::Priorizado->value => ['value' => 48, 'unit' => self::HOURS],
            RiskLevel::Simple->value => ['value' => 72, 'unit' => self::HOURS],
        ];
    }

    /**
     * Plazo que aplica a una solicitud.
     *
     * @param  array<string, mixed>  $schema  Formulario resuelto de la empresa
     * @return array{value: int, unit: string}
     */
    public static function for(array $schema, string $type, RiskLevel|string|null $risk = null): array
    {
        $risk = is_string($risk) ? RiskLevel::tryFrom($risk) : $risk;

        if ($type === PqrsType::Reclamo->value && $risk !== null && ! empty($schema['risk_levels'])) {
            $riskSla = $schema['risk_sla'][$risk->value] ?? self::defaultRiskSla()[$risk->value];

            return self::normalize($riskSla['value'] ?? null, $riskSla['unit'] ?? null);
        }

        $config = collect($schema['types'] ?? [])->firstWhere('key', $type) ?? [];
        $default = PqrsType::tryFrom($type)?->defaultSla() ?? ['value' => 15, 'unit' => self::BUSINESS_DAYS];

        return isset($config['sla_days'])
            ? self::normalize($config['sla_days'], $config['sla_unit'] ?? null)
            : self::normalize($default['value'], $default['unit']);
    }

    /**
     * Fecha y hora de vencimiento contando desde $from. $country es el
     * país de la sede (sus festivos no cuentan como días hábiles).
     *
     * @param  array{value: int, unit: string}  $sla
     */
    public static function dueAt(DateTimeInterface $from, array $sla, ?string $country = null): CarbonImmutable
    {
        $from = CarbonImmutable::instance($from);

        return match ($sla['unit']) {
            // Horas corridas desde que se recibe (riesgo vital: 24 h exactas).
            self::HOURS => $from->addHours($sla['value']),
            // Días calendario: vence al final del día.
            self::CALENDAR_DAYS => $from->addDays($sla['value'])->endOfDay(),
            default => BusinessDays::add($from, $sla['value'], $country),
        };
    }

    /** Margen máximo del aviso «por vencer». */
    public const WARN_MAX_HOURS = 72;

    /**
     * Desde cuándo una solicitud abierta está «por vencer» (semáforo amarillo):
     * cuando le queda la cuarta parte del plazo, y como mucho 3 días antes.
     * Así un reclamo vital de 24 h se pone amarillo 6 h antes, y una petición
     * de 15 días hábiles, 3 días antes.
     */
    public static function warnAt(DateTimeInterface $from, DateTimeInterface $due): CarbonImmutable
    {
        $from = CarbonImmutable::instance($from);
        $due = CarbonImmutable::instance($due);
        $window = max(0, $from->diffInMinutes($due));
        $margin = (int) min(self::WARN_MAX_HOURS * 60, round($window / 4));

        return $due->subMinutes($margin);
    }

    /**
     * Vencimiento y aviso de una solicitud recibida en $from.
     *
     * @param  array{value: int, unit: string}  $sla
     * @return array{due_at: CarbonImmutable, warn_at: CarbonImmutable}
     */
    public static function deadlines(DateTimeInterface $from, array $sla, ?string $country = null): array
    {
        $due = self::dueAt($from, $sla, $country);

        return ['due_at' => $due, 'warn_at' => self::warnAt($from, $due)];
    }

    /**
     * «24 horas», «15 días hábiles», «5 días calendario» (panel en español).
     *
     * @param  array{value: int, unit: string}  $sla
     */
    public static function label(array $sla): string
    {
        $n = $sla['value'];

        return match ($sla['unit']) {
            self::HOURS => $n === 1 ? '1 hora' : "{$n} horas",
            self::CALENDAR_DAYS => $n === 1 ? '1 día calendario' : "{$n} días calendario",
            default => $n === 1 ? '1 día hábil' : "{$n} días hábiles",
        };
    }

    /**
     * @return array{value: int, unit: string}
     */
    public static function normalize(mixed $value, mixed $unit): array
    {
        $unit = in_array($unit, self::UNITS, true) ? $unit : self::BUSINESS_DAYS;
        $value = max(1, min((int) ($value ?: 15), self::MAX[$unit]));

        return ['value' => $value, 'unit' => $unit];
    }

    /**
     * Opciones de unidad para los formularios.
     *
     * @return list<array{value: string, label: string}>
     */
    public static function unitOptions(): array
    {
        return [
            ['value' => self::BUSINESS_DAYS, 'label' => 'Días hábiles'],
            ['value' => self::CALENDAR_DAYS, 'label' => 'Días calendario'],
            ['value' => self::HOURS, 'label' => 'Horas'],
        ];
    }
}
