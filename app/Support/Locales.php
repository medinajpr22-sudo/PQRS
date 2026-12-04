<?php

namespace App\Support;

/**
 * Idiomas del portal público y de los correos al ciudadano.
 *
 * Cada empresa elige uno (panel central → Empresa → General). Los textos
 * están en lang/<idioma>/portal.php (servidor) y en resources/js/i18n
 * (pantallas). Para agregar un idioma: crea esos archivos y súmalo aquí.
 */
final class Locales
{
    public const DEFAULT = 'es';

    /** Código => nombre (en su propio idioma) y etiqueta para el HTML/fechas. */
    public const SUPPORTED = [
        'es' => ['label' => 'Español', 'html' => 'es-CO'],
        'pt_BR' => ['label' => 'Português (Brasil)', 'html' => 'pt-BR'],
        'en' => ['label' => 'English', 'html' => 'en-US'],
    ];

    public static function normalize(mixed $locale): string
    {
        return is_string($locale) && isset(self::SUPPORTED[$locale]) ? $locale : self::DEFAULT;
    }

    /**
     * @return list<string>
     */
    public static function codes(): array
    {
        return array_keys(self::SUPPORTED);
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(
            fn (string $code) => ['value' => $code, 'label' => self::SUPPORTED[$code]['label']],
            self::codes(),
        );
    }
}
