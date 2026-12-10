<?php

namespace App\Enums;

/**
 * Medio por el que llegó la PQRSF (columna «Canal de presentación» del
 * formato FO-127). Las del portal llegan por «web»; las demás las registra
 * el equipo desde el panel («Registrar PQRSF»).
 */
enum PqrsChannel: string
{
    case Web = 'web';
    case Buzon = 'buzon';
    case Correo = 'correo';
    case Escrito = 'radicado_escrito';

    public function label(): string
    {
        return match ($this) {
            self::Web => 'Página web',
            self::Buzon => 'Buzón de sugerencias',
            self::Correo => 'Correo electrónico',
            self::Escrito => 'Radicado escrito',
        };
    }

    /**
     * Nombre del canal guardado (o el valor tal cual si es uno antiguo).
     */
    public static function labelFor(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        return self::tryFrom($value)?->label() ?? $value;
    }

    /**
     * Canales que se registran desde el panel (todos menos el portal web).
     *
     * @return list<array{value: string, label: string}>
     */
    public static function internalOptions(): array
    {
        return array_values(array_map(
            fn (self $c) => ['value' => $c->value, 'label' => $c->label()],
            array_filter(self::cases(), fn (self $c) => $c !== self::Web),
        ));
    }

    /**
     * @return list<string>
     */
    public static function internalValues(): array
    {
        return array_column(self::internalOptions(), 'value');
    }
}
