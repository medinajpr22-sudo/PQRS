<?php

namespace App\Support;

use App\Enums\PqrsType;

/**
 * Valores por defecto del diseño y del formulario de cada empresa.
 */
class TenantDefaults
{
    public const LAYOUTS = ['corporate', 'modern', 'minimal', 'salud'];

    /**
     * Tipografías del portal. Circe Rounded es la institucional (se sirve
     * desde resources/fonts, ver vite.config.ts) y es la predeterminada.
     */
    public const FONTS = [
        'circe-rounded' => ['label' => 'Circe Rounded (institucional)', 'family' => "'Circe Rounded'", 'bunny' => null],
        'inter' => ['label' => 'Inter', 'family' => "'Inter'", 'bunny' => 'inter:400,500,600,700'],
        'poppins' => ['label' => 'Poppins', 'family' => "'Poppins'", 'bunny' => 'poppins:400,500,600,700'],
        'montserrat' => ['label' => 'Montserrat', 'family' => "'Montserrat'", 'bunny' => 'montserrat:400,500,600,700'],
        'merriweather' => ['label' => 'Merriweather (serif)', 'family' => "'Merriweather'", 'bunny' => 'merriweather:400,700'],
    ];

    public const FIELD_TYPES = ['text', 'textarea', 'email', 'tel', 'number', 'date', 'select', 'radio', 'checkbox'];

    /**
     * @return array<string, mixed>
     */
    public static function theme(string $companyName = '', string $locale = Locales::DEFAULT): array
    {
        $t = fn (string $key, array $replace = []) => __('portal.theme.'.$key, $replace, $locale);

        return [
            'layout' => 'corporate',
            'primary_color' => '#1d4ed8',
            'accent_color' => '#f59e0b',
            // Panel administrativo de la empresa: menú lateral y botones.
            'panel_color' => '#5b1a24',
            'panel_accent' => '#c62833',
            'font' => 'circe-rounded',
            'logo_path' => null,
            // Ícono de la pestaña del navegador (favicon). Si no hay, se usa el logo.
            'icon_path' => null,
            // Fondo del inicio de sesión del panel. Si no hay, la imagen de la plataforma.
            'login_image_path' => null,
            'hero_title' => $t('hero_title'),
            'hero_subtitle' => $companyName !== ''
                ? $t('hero_subtitle', ['company' => $companyName])
                : $t('hero_subtitle_generic'),
            'footer_text' => '',
            'website_url' => '',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function formSchema(string $locale = Locales::DEFAULT): array
    {
        return [
            'types' => array_map(fn (PqrsType $type) => [
                'key' => $type->value,
                'label' => __("portal.types.{$type->value}.label", [], $locale),
                'description' => __("portal.types.{$type->value}.description", [], $locale),
                'enabled' => $type !== PqrsType::Denuncia,
                'sla_days' => $type->defaultSlaDays(),
            ], PqrsType::cases()),
            'fields' => [],
            'require_document' => true,
            'require_phone' => false,
            'allow_attachments' => true,
            'max_attachments' => 3,
            // Reclamos en salud: el ciudadano elige el nivel de riesgo (Supersalud).
            'risk_levels' => false,
            // Empresas de salud: paciente afectado, EPS, régimen, fecha de
            // atención y el aviso de la Superintendencia Nacional de Salud.
            'health_data' => true,
            // Servicios que presta la empresa (Hemodiálisis, Consulta
            // externa…). Si hay alguno, el ciudadano elige el que recibió.
            'services' => [],
            'privacy_policy_url' => '',
            'privacy_text' => __('portal.theme.privacy_text', [], $locale),
        ];
    }

    /**
     * Combina la configuración guardada con los valores por defecto para
     * que siempre existan todas las llaves (útil al agregar opciones nuevas).
     *
     * @param  array<string, mixed>|null  $schema
     * @return array<string, mixed>
     */
    public static function mergeFormSchema(?array $schema, string $locale = Locales::DEFAULT): array
    {
        $defaults = self::formSchema($locale);
        $schema = array_merge($defaults, $schema ?? []);

        $savedTypes = collect($schema['types'] ?? [])->keyBy('key');
        $schema['types'] = collect($defaults['types'])
            ->map(fn (array $type) => array_merge($type, $savedTypes->get($type['key'], [])))
            ->values()
            ->all();

        return $schema;
    }

    /**
     * Al cambiar el idioma de una empresa, los textos que la empresa dejó
     * tal como venían por defecto pasan al nuevo idioma. Lo que la empresa
     * escribió a su manera se respeta.
     *
     * @param  array<string, mixed>|null  $theme
     * @param  array<string, mixed>|null  $schema
     * @return array{0: array<string, mixed>|null, 1: array<string, mixed>|null}
     */
    public static function retranslate(?array $theme, ?array $schema, string $company, string $from, string $to): array
    {
        if ($from === $to) {
            return [$theme, $schema];
        }

        $old = self::theme($company, $from);
        $new = self::theme($company, $to);

        foreach (['hero_title', 'hero_subtitle'] as $key) {
            if ($theme !== null && ($theme[$key] ?? null) === $old[$key]) {
                $theme[$key] = $new[$key];
            }
        }

        if ($schema !== null) {
            $oldSchema = self::formSchema($from);
            $newSchema = self::formSchema($to);

            if (($schema['privacy_text'] ?? null) === $oldSchema['privacy_text']) {
                $schema['privacy_text'] = $newSchema['privacy_text'];
            }

            $oldTypes = collect($oldSchema['types'])->keyBy('key');
            $newTypes = collect($newSchema['types'])->keyBy('key');

            $schema['types'] = collect($schema['types'] ?? [])->map(function ($type) use ($oldTypes, $newTypes) {
                $key = $type['key'] ?? null;

                foreach (['label', 'description'] as $field) {
                    if ($key !== null && isset($type[$field]) && $type[$field] === ($oldTypes[$key][$field] ?? null)) {
                        $type[$field] = $newTypes[$key][$field];
                    }
                }

                return $type;
            })->values()->all();
        }

        return [$theme, $schema];
    }
}

