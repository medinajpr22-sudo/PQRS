<?php

namespace App\Services;

use App\Models\Tenant;
use App\Support\SurveyDefaults;
use Illuminate\Support\Facades\Validator as ValidatorFactory;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Editor de la encuesta (administrador de la empresa y super administrador):
 * validación, guardado y enlaces por sede para los códigos QR.
 */
class SurveySettings
{
    /**
     * Lo que recibe el editor.
     *
     * @return array<string, mixed>
     */
    public static function forEditor(Tenant $tenant): array
    {
        $locale = $tenant->portalLocale();

        return [
            // Con los textos por defecto ya puestos, para editarlos directo.
            'survey' => SurveyDefaults::resolve($tenant->surveySettings(), $locale),
            'defaults' => SurveyDefaults::resolve(SurveyDefaults::merge([]), $locale),
            'types' => SurveyDefaults::TYPES,
            'maxCustom' => SurveyDefaults::MAX_CUSTOM,
        ];
    }

    /**
     * Guarda lo que llega del editor (o lanza los errores de validación).
     *
     * @param  array<string, mixed>  $input
     */
    public static function save(Tenant $tenant, array $input): void
    {
        $data = self::validator($input)->validate();
        $locale = $tenant->portalLocale();

        $survey = SurveyDefaults::merge(SurveyDefaults::stripDefaults([
            'enabled' => (bool) $data['enabled'],
            'title' => (string) ($data['title'] ?? ''),
            'intro' => (string) ($data['intro'] ?? ''),
            'thanks' => (string) ($data['thanks'] ?? ''),
            'questions' => array_map(fn (array $q) => [
                'key' => $q['key'],
                'type' => $q['type'],
                'label' => (string) ($q['label'] ?? ''),
                'help' => (string) ($q['help'] ?? ''),
                'required' => (bool) ($q['required'] ?? false),
                'enabled' => (bool) ($q['enabled'] ?? true),
                'allow_na' => (bool) ($q['allow_na'] ?? false),
                'na_label' => (string) ($q['na_label'] ?? ''),
                'options' => $q['options'] ?? [],
                'builtin' => isset(SurveyDefaults::BUILTIN[$q['key']]),
            ], $data['questions']),
        ], $locale));

        $tenant->survey = $survey;
        $tenant->save();
    }

    /**
     * @param  array<string, mixed>  $input
     */
    public static function validator(array $input): Validator
    {
        $keyPattern = '/^(?:'.implode('|', array_keys(SurveyDefaults::BUILTIN)).'|q_[a-z0-9]{4,16})$/';

        $validator = ValidatorFactory::make($input, [
            'enabled' => ['required', 'boolean'],
            'title' => ['nullable', 'string', 'max:150'],
            'intro' => ['nullable', 'string', 'max:600'],
            'thanks' => ['nullable', 'string', 'max:600'],
            'questions' => ['required', 'array', 'max:'.(count(SurveyDefaults::BUILTIN) + SurveyDefaults::MAX_CUSTOM)],
            'questions.*.key' => ['required', 'string', 'distinct', 'regex:'.$keyPattern],
            'questions.*.type' => ['required', Rule::in(SurveyDefaults::TYPES)],
            'questions.*.label' => ['nullable', 'string', 'max:400'],
            'questions.*.help' => ['nullable', 'string', 'max:600'],
            'questions.*.required' => ['boolean'],
            'questions.*.enabled' => ['boolean'],
            'questions.*.allow_na' => ['boolean'],
            'questions.*.na_label' => ['nullable', 'string', 'max:'.SurveyDefaults::MAX_NA_LABEL],
            'questions.*.options' => ['nullable', 'array', 'max:15'],
            'questions.*.options.*' => ['nullable', 'string', 'max:100'],
        ], [
            'questions.*.key.regex' => 'Pregunta no válida.',
            'questions.*.key.distinct' => 'Hay una pregunta repetida.',
        ], [
            'title' => 'título',
            'intro' => 'presentación',
            'thanks' => 'mensaje de agradecimiento',
            'questions.*.label' => 'pregunta',
            'questions.*.help' => 'ayuda',
            'questions.*.na_label' => 'texto de «No aplica»',
            'questions.*.options.*' => 'opción',
        ]);

        $validator->after(function (Validator $validator) use ($input) {
            $questions = is_array($input['questions'] ?? null) ? $input['questions'] : [];
            $custom = 0;
            $filled = fn (mixed $options) => count(array_filter(
                is_array($options) ? $options : [],
                fn ($o) => is_string($o) && trim($o) !== '',
            ));

            foreach ($questions as $i => $q) {
                if (! is_array($q)) {
                    continue;
                }

                $builtin = SurveyDefaults::BUILTIN[is_string($q['key'] ?? null) ? $q['key'] : ''] ?? null;
                // Las base no cambian de tipo: cuenta el suyo, no el que llegue.
                $type = $builtin !== null ? $builtin[0] : ($q['type'] ?? null);

                // Escala con textos: de 2 a 5 opciones, o ninguna (escala normal).
                if (is_string($type) && SurveyDefaults::isScale($type)) {
                    $count = $filled($q['options'] ?? []);

                    if ($count === 1 || $count > SurveyDefaults::MAX_SCALE) {
                        $validator->errors()->add(
                            "questions.{$i}.options",
                            'La escala con textos lleva de '.SurveyDefaults::MIN_SCALE.' a '.SurveyDefaults::MAX_SCALE.' opciones (o ninguna, para la escala normal).',
                        );
                    }
                }

                if ($builtin !== null) {
                    continue;
                }

                $custom++;

                if (trim((string) ($q['label'] ?? '')) === '') {
                    $validator->errors()->add("questions.{$i}.label", 'Escribe la pregunta.');
                }

                if ($type === SurveyDefaults::CHOICE && $filled($q['options'] ?? []) < 2) {
                    $validator->errors()->add("questions.{$i}.options", 'Una pregunta de lista necesita al menos dos opciones.');
                }
            }

            if ($custom > SurveyDefaults::MAX_CUSTOM) {
                $validator->errors()->add('questions', 'Puedes crear hasta '.SurveyDefaults::MAX_CUSTOM.' preguntas propias.');
            }
        });

        return $validator;
    }

    /**
     * Enlace general y uno por sede activa (para imprimir los QR).
     * Debe llamarse con la base de la empresa activa.
     *
     * @param  list<int>|null  $sedeIds  Solo estas sedes, sin el enlace general (null = todas)
     * @return list<array{label: string, url: string}>
     */
    public static function links(string $baseUrl, ?array $sedeIds = null): array
    {
        $base = rtrim($baseUrl, '/').'/encuesta';

        return [
            ...($sedeIds === null ? [['label' => 'Enlace general (eligen la sede)', 'url' => $base]] : []),
            ...SurveyForm::sedeOptions()
                ->filter(fn (array $s) => $sedeIds === null || in_array($s['value'], $sedeIds, true))
                ->values()
                ->map(fn (array $s) => ['label' => $s['label'], 'url' => $base.'?sede='.rawurlencode($s['slug'])])
                ->all(),
        ];
    }
}
