<?php

namespace App\Support;

use App\Enums\PqrsType;

/**
 * Valores por defecto del diseño y del formulario de cada empresa.
 */
class TenantDefaults
{
    public const LAYOUTS = ['corporate', 'modern', 'minimal', 'salud', 'institucional'];

    /**
     * Tamaño de la letra del portal público (todo el texto crece en
     * proporción): porcentaje del tamaño base del navegador.
     */
    public const TEXT_SIZES = ['normal' => 100, 'large' => 112.5, 'xlarge' => 125];

    /** Redes sociales que se pueden enlazar en el pie del portal. */
    public const SOCIAL_NETWORKS = ['facebook', 'instagram', 'tiktok', 'youtube', 'linkedin', 'x'];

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

    public const RADICADO_FORMATS = ['company', 'sede'];

    public const FIELD_TYPES = ['text', 'textarea', 'email', 'tel', 'number', 'date', 'select', 'radio', 'checkbox'];

    /**
     * Colores con los que nace una empresa según su plan. El Empresarial trae
     * la paleta del manual de marca de Momentum Salud: naranja #F57D00,
     * naranja oscuro #CF3400 y blanco. Se pueden cambiar en «Diseño».
     */
    public const PLAN_THEMES = [
        'empresarial' => [
            'primary_color' => '#cf3400',
            'accent_color' => '#f57d00',
            'panel_color' => '#cf3400',
            'panel_accent' => '#cf3400',
            'panel_highlight' => '#f57d00',
        ],
    ];

    /**
     * Pone los colores del plan, salvo que la empresa ya tenga colores
     * propios (distintos a los de fábrica).
     *
     * @param  array<string, mixed>|null  $theme
     * @return array<string, mixed>|null
     */
    public static function withPlanColors(?array $theme, string $plan): ?array
    {
        $colors = self::PLAN_THEMES[$plan] ?? null;

        if ($colors === null) {
            return $theme;
        }

        $factory = array_intersect_key(self::theme(), $colors);
        $current = array_intersect_key(array_merge($factory, $theme ?? []), $colors);

        return $current == $factory ? array_merge($theme ?? [], $colors) : $theme;
    }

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
            // Íconos, gráficas y adornos del panel. Vacío = el color de los botones.
            'panel_highlight' => '',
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
            // Foto grande del inicio (plantilla «Institucional»).
            'hero_image_path' => null,
            // Tamaño de la letra del portal: normal, large, xlarge.
            'text_size' => 'normal',
            // Mostrar «Respuesta en máximo N días» en los tipos de solicitud.
            'show_response_time' => false,
            // Enlaces a redes sociales en el pie (vacío = no se muestra).
            'social' => array_fill_keys(self::SOCIAL_NETWORKS, ''),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function formSchema(string $locale = Locales::DEFAULT): array
    {
        return [
            // Solo los tipos vigentes: los retirados (Denuncia) desaparecen
            // también de las empresas que ya los tenían guardados (ver
            // mergeFormSchema, que parte de esta lista).
            'types' => array_map(fn (PqrsType $type) => [
                'key' => $type->value,
                'label' => __("portal.types.{$type->value}.label", [], $locale),
                'description' => __("portal.types.{$type->value}.description", [], $locale),
                'enabled' => $type->enabledByDefault(),
                // Plazo: cantidad (sla_days) y unidad (ver App\Support\Sla).
                'sla_days' => $type->defaultSla()['value'],
                'sla_unit' => $type->defaultSla()['unit'],
            ], PqrsType::active()),
            'fields' => [],
            'require_document' => true,
            'require_phone' => false,
            'allow_attachments' => true,
            'max_attachments' => 3,
            // Reclamos en salud: el ciudadano elige el nivel de riesgo (Supersalud).
            'risk_levels' => false,
            // Plazo de cada nivel de riesgo (vital de un menor 8 h, vital 24 h,
            // priorizado 48 h, simple 72 h).
            'risk_sla' => Sla::defaultRiskSla(),
            // Número de radicado: «company» = PREFIJO-AÑO-00001;
            // «sede» = PREFIJO-CÓDIGO_SEDE-AÑO-0001 (si la sede tiene código).
            'radicado_format' => 'company',
            // Cargo con el que se muestra el responsable de cada PQRSF
            // («Dirección · Sede Bello»). Vacío = el nombre del usuario.
            'assignee_label' => '',
            // Listas para la gestión (áreas, motivos, atributos de calidad, EPS).
            'catalogs' => Catalogs::empty(),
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
            ->map(function (array $type) use ($savedTypes) {
                $type = array_merge($type, $savedTypes->get($type['key'], []));
                $sla = Sla::normalize($type['sla_days'] ?? null, $type['sla_unit'] ?? null);

                return [...$type, 'sla_days' => $sla['value'], 'sla_unit' => $sla['unit']];
            })
            ->values()
            ->all();

        $schema['risk_sla'] = collect(Sla::defaultRiskSla())
            ->map(function (array $default, string $level) use ($schema) {
                $saved = $schema['risk_sla'][$level] ?? [];

                return Sla::normalize($saved['value'] ?? $default['value'], $saved['unit'] ?? $default['unit']);
            })
            ->all();

        $schema['radicado_format'] = in_array($schema['radicado_format'] ?? null, self::RADICADO_FORMATS, true)
            ? $schema['radicado_format']
            : 'company';

        $schema['assignee_label'] = trim((string) ($schema['assignee_label'] ?? ''));

        $schema['catalogs'] = Catalogs::normalize(is_array($schema['catalogs'] ?? null) ? $schema['catalogs'] : null);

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
