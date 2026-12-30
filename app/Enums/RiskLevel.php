<?php

namespace App\Enums;

/**
 * Nivel de riesgo de un reclamo en salud (clasificación de la Supersalud).
 *
 * El ciudadano lo elige al radicar un reclamo, si la empresa lo habilita
 * en su formulario. Los de riesgo vital se atienden con prioridad, y los
 * de riesgo vital de un menor de edad antes que todos (plazo de 8 horas).
 *
 * En el formato FO-127 el de menor de edad cuenta como «RECLAMO RIESGO
 * VITAL» (ver PqrsReport).
 */
enum RiskLevel: string
{
    case Simple = 'simple';
    case Priorizado = 'priorizado';
    case Vital = 'vital';
    case VitalMenor = 'vital_menor';

    // Textos en el idioma actual (ver lang/<idioma>/portal.php).
    public function label(): string
    {
        return __("portal.risk.{$this->value}.label");
    }

    public function title(): string
    {
        return __("portal.risk.{$this->value}.title");
    }

    public function description(): string
    {
        return __("portal.risk.{$this->value}.description");
    }

    /**
     * Orden de atención: primero el riesgo vital (el de un menor de edad, antes).
     */
    public function priority(): int
    {
        return match ($this) {
            self::VitalMenor => 0,
            self::Vital => 1,
            self::Priorizado => 2,
            self::Simple => 3,
        };
    }

    /**
     * Riesgo vital (de un adulto o de un menor de edad): avisos con prioridad.
     */
    public function isVital(): bool
    {
        return $this === self::Vital || $this === self::VitalMenor;
    }

    /**
     * @return list<array{value: string, label: string, title: string, description: string}>
     */
    public static function options(): array
    {
        return array_map(fn (self $r) => [
            'value' => $r->value,
            'label' => $r->label(),
            'title' => $r->title(),
            'description' => $r->description(),
        ], self::cases());
    }
}
