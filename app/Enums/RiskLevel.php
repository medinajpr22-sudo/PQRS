<?php

namespace App\Enums;

/**
 * Nivel de riesgo de un reclamo en salud (clasificación de la Supersalud).
 *
 * El ciudadano lo elige al radicar un reclamo, si la empresa lo habilita
 * en su formulario. Los de riesgo vital se atienden con prioridad.
 */
enum RiskLevel: string
{
    case Simple = 'simple';
    case Priorizado = 'priorizado';
    case Vital = 'vital';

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
     * Orden de atención: primero el riesgo vital.
     */
    public function priority(): int
    {
        return match ($this) {
            self::Vital => 0,
            self::Priorizado => 1,
            self::Simple => 2,
        };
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
