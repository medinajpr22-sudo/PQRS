<?php

namespace App\Enums;

/**
 * Cómo puede iniciar sesión un usuario de una empresa.
 */
enum LoginMethod: string
{
    case Both = 'both';
    case Password = 'password';
    case Microsoft = 'microsoft';

    public function label(): string
    {
        return match ($this) {
            self::Both => 'Contraseña y Microsoft',
            self::Password => 'Solo contraseña',
            self::Microsoft => 'Solo Microsoft',
        };
    }

    public function description(): string
    {
        return match ($this) {
            self::Both => 'Entra con su correo y contraseña o con su cuenta de Microsoft.',
            self::Password => 'Solo con correo y contraseña; el botón de Microsoft no le sirve.',
            self::Microsoft => 'Solo con su cuenta de Microsoft (mismo correo). No necesita contraseña.',
        };
    }

    public function allowsPassword(): bool
    {
        return $this !== self::Microsoft;
    }

    public function allowsMicrosoft(): bool
    {
        return $this !== self::Password;
    }

    /**
     * @return list<array{value: string, label: string, description: string}>
     */
    public static function options(): array
    {
        return array_map(fn (self $m) => [
            'value' => $m->value,
            'label' => $m->label(),
            'description' => $m->description(),
        ], self::cases());
    }
}
