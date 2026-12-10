<?php

namespace App\Support;

use Illuminate\Support\Str;

/**
 * Encuesta de satisfacción de cada empresa (atributo virtual «survey» del
 * tenant): textos, preguntas base y preguntas propias.
 *
 * Las preguntas base alimentan los indicadores del tablero (satisfacción
 * global, NPS, derechos y deberes, humanización y farmacia): se puede
 * cambiar su texto, ocultarlas o volverlas opcionales, pero no borrarlas
 * ni cambiar su tipo. Las propias se crean, editan y borran libremente.
 *
 * Un texto vacío en una pregunta base usa el texto por defecto en el idioma
 * del portal (lang/{idioma}/survey.php).
 */
class SurveyDefaults
{
    /** Escala de 5 niveles (5 = Muy buena … 1 = Muy mala). */
    public const RATING = 'rating';

    /** Recomendación de 0 a 10 (Net Promoter Score). */
    public const NPS = 'nps';

    public const YES_NO = 'yes_no';

    /** Una opción de una lista. */
    public const CHOICE = 'choice';

    public const TEXT = 'text';

    public const TYPES = [self::RATING, self::NPS, self::YES_NO, self::CHOICE, self::TEXT];

    public const MAX_CUSTOM = 15;

    /**
     * Preguntas base, en su orden: llave => [tipo, obligatoria, admite «No aplica»].
     *
     * @var array<string, array{0: string, 1: bool, 2: bool}>
     */
    public const BUILTIN = [
        'experience' => [self::RATING, true, false],
        'recommend' => [self::NPS, true, false],
        'rights' => [self::YES_NO, true, false],
        'humanization' => [self::RATING, true, false],
        'humanization_program' => [self::RATING, true, false],
        'pharmacy' => [self::RATING, true, true],
        'observations' => [self::TEXT, false, false],
    ];

    /**
     * @return array<string, mixed>
     */
    public static function defaults(): array
    {
        return [
            'enabled' => true,
            'title' => '',
            'intro' => '',
            'thanks' => '',
            'questions' => array_map(
                fn (string $key) => self::builtin($key),
                array_keys(self::BUILTIN),
            ),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function builtin(string $key): array
    {
        [$type, $required, $allowNa] = self::BUILTIN[$key];

        return [
            'key' => $key,
            'type' => $type,
            'label' => '',
            'help' => '',
            'required' => $required,
            'enabled' => true,
            'builtin' => true,
            'options' => [],
            'allow_na' => $allowNa,
        ];
    }

    /**
     * Completa y limpia lo guardado: las preguntas base siempre están (con
     * su tipo), y las propias se validan una por una.
     *
     * @param  array<string, mixed>|null  $saved
     * @return array<string, mixed>
     */
    public static function merge(?array $saved): array
    {
        $saved ??= [];
        $survey = [
            'enabled' => (bool) ($saved['enabled'] ?? true),
            'title' => trim((string) ($saved['title'] ?? '')),
            'intro' => trim((string) ($saved['intro'] ?? '')),
            'thanks' => trim((string) ($saved['thanks'] ?? '')),
        ];

        $questions = [];
        $seen = [];

        foreach (is_array($saved['questions'] ?? null) ? $saved['questions'] : [] as $q) {
            if (! is_array($q) || ! is_string($q['key'] ?? null) || isset($seen[$q['key']])) {
                continue;
            }

            $key = $q['key'];
            $isBuiltin = isset(self::BUILTIN[$key]);

            if (! $isBuiltin && (! str_starts_with($key, 'q_') || ! in_array($q['type'] ?? null, self::TYPES, true))) {
                continue;
            }

            $base = $isBuiltin ? self::builtin($key) : [
                'key' => $key,
                'type' => $q['type'],
                'label' => '',
                'help' => '',
                'required' => false,
                'enabled' => true,
                'builtin' => false,
                'options' => [],
                'allow_na' => false,
            ];

            $question = [
                ...$base,
                'label' => trim((string) ($q['label'] ?? '')),
                'help' => trim((string) ($q['help'] ?? '')),
                'required' => (bool) ($q['required'] ?? $base['required']),
                'enabled' => (bool) ($q['enabled'] ?? true),
                'allow_na' => (bool) ($q['allow_na'] ?? $base['allow_na']),
                'options' => $base['type'] === self::CHOICE ? Catalogs::cleanList($q['options'] ?? []) : [],
            ];

            // Las propias necesitan texto (y opciones, si son de lista).
            if (! $isBuiltin && ($question['label'] === '' || ($question['type'] === self::CHOICE && count($question['options']) < 2))) {
                continue;
            }

            $questions[] = $question;
            $seen[$key] = true;
        }

        // Las base que falten van al final, en su orden.
        foreach (array_keys(self::BUILTIN) as $key) {
            if (! isset($seen[$key])) {
                $questions[] = self::builtin($key);
            }
        }

        $survey['questions'] = $questions;

        return $survey;
    }

    /**
     * La encuesta con los textos listos para mostrar en un idioma (los
     * vacíos de las preguntas base toman el texto por defecto).
     *
     * @param  array<string, mixed>  $survey  Resultado de merge()
     * @return array<string, mixed>
     */
    public static function resolve(array $survey, string $locale): array
    {
        $text = fn (string $key) => __("survey.{$key}", [], $locale);

        return [
            ...$survey,
            'title' => $survey['title'] !== '' ? $survey['title'] : $text('title'),
            'intro' => $survey['intro'] !== '' ? $survey['intro'] : $text('intro'),
            'thanks' => $survey['thanks'] !== '' ? $survey['thanks'] : $text('thanks'),
            'questions' => array_map(fn (array $q) => [
                ...$q,
                'label' => $q['label'] !== '' ? $q['label'] : ($q['builtin'] ? $text("questions.{$q['key']}.label") : ''),
                'help' => $q['help'] !== '' ? $q['help'] : ($q['builtin'] ? $text("questions.{$q['key']}.help") : ''),
            ], $survey['questions']),
        ];
    }

    /**
     * Si el texto que llega del editor es el mismo por defecto, se guarda
     * vacío: así sigue el idioma del portal si la empresa lo cambia.
     *
     * @param  array<string, mixed>  $survey
     * @return array<string, mixed>
     */
    public static function stripDefaults(array $survey, string $locale): array
    {
        $default = self::resolve(self::merge([]), $locale);
        $byKey = collect($default['questions'])->keyBy('key');

        foreach (['title', 'intro', 'thanks'] as $field) {
            if (($survey[$field] ?? '') === $default[$field]) {
                $survey[$field] = '';
            }
        }

        $survey['questions'] = array_map(function (array $q) use ($byKey) {
            if (! empty($q['builtin']) && $byKey->has($q['key'])) {
                foreach (['label', 'help'] as $field) {
                    if (($q[$field] ?? '') === $byKey[$q['key']][$field]) {
                        $q[$field] = '';
                    }
                }
            }

            return $q;
        }, $survey['questions'] ?? []);

        return $survey;
    }

    public static function newKey(): string
    {
        return 'q_'.Str::lower(Str::random(8));
    }
}
