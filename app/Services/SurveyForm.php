<?php

namespace App\Services;

use App\Models\Sede;
use App\Models\SurveyResponse;
use App\Models\Tenant;
use App\Support\SurveyDefaults;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Formulario público de la encuesta de satisfacción: opciones (sedes, EPS,
 * programas), validación de las respuestas y armado del registro.
 *
 * Llega así: sede_id, eps, program y answers[llave] con la respuesta de
 * cada pregunta habilitada. Escalas de 1 a 5; NPS de 0 a 10; Sí/No como
 * booleano; farmacia admite «na» (No aplica).
 */
class SurveyForm
{
    public const NOT_APPLICABLE = 'na';

    public const MAX_TEXT = 2000;

    /**
     * @param  array<string, mixed>  $survey  Encuesta resuelta (Tenant::resolvedSurvey)
     * @param  list<array{value: int, label: string, city: string|null, slug: string}>  $sedes
     * @param  list<string>  $eps
     * @param  list<string>  $programs
     */
    public function __construct(
        public readonly array $survey,
        public readonly array $sedes,
        public readonly array $eps,
        public readonly array $programs,
    ) {}

    public static function for(Tenant $tenant): self
    {
        $schema = $tenant->resolvedFormSchema();

        return new self(
            $tenant->resolvedSurvey(),
            self::sedeOptions()->all(),
            array_values($schema['catalogs']['eps'] ?? []),
            array_values($schema['services'] ?? []),
        );
    }

    /**
     * Sedes activas con el valor que usa el enlace (?sede=…): su código o,
     * si no tiene, su nombre en minúsculas y sin tildes.
     *
     * @return Collection<int, array{value: int, label: string, city: string|null, slug: string}>
     */
    public static function sedeOptions(): Collection
    {
        return Sede::active()->orderBy('name')->get(['id', 'name', 'city', 'code'])
            ->map(fn (Sede $s) => ['value' => $s->id, 'label' => $s->name, 'city' => $s->city, 'slug' => self::sedeSlug($s)])
            ->values();
    }

    public static function sedeSlug(Sede $sede): string
    {
        return filled($sede->code) ? Str::lower($sede->code) : (Str::slug($sede->name) ?: (string) $sede->id);
    }

    /**
     * La sede del enlace: por código (sin importar mayúsculas), por nombre
     * («neiva», «sede-neiva») o por número.
     */
    public function sedeFromParam(mixed $param): ?int
    {
        if (! is_string($param) || ($param = Str::lower(trim($param))) === '') {
            return null;
        }

        $slug = Str::slug($param);

        foreach ($this->sedes as $sede) {
            if ($sede['slug'] === $param || $sede['slug'] === $slug || Str::slug($sede['label']) === $slug) {
                return $sede['value'];
            }
        }

        // «neiva» también encuentra «Sede Neiva».
        foreach ($this->sedes as $sede) {
            if ($slug !== '' && Str::endsWith(Str::slug($sede['label']), '-'.$slug)) {
                return $sede['value'];
            }
        }

        if (ctype_digit($param)) {
            return collect($this->sedes)->firstWhere('value', (int) $param)['value'] ?? null;
        }

        return null;
    }

    /**
     * Preguntas que se muestran (habilitadas), en su orden.
     *
     * @return list<array<string, mixed>>
     */
    public function questions(): array
    {
        return array_values(array_filter($this->survey['questions'], fn (array $q) => $q['enabled']));
    }

    /**
     * Lo que recibe la página pública.
     *
     * @return array<string, mixed>
     */
    public function forFrontend(): array
    {
        return [
            'title' => $this->survey['title'],
            'intro' => $this->survey['intro'],
            'questions' => array_map(fn (array $q) => [
                'key' => $q['key'],
                'type' => $q['type'],
                'label' => $q['label'],
                'help' => $q['help'],
                'required' => $q['required'],
                'options' => $q['options'],
                // Escala con textos (vacía = caritas o 0 a 10).
                'scale' => SurveyDefaults::scale($q),
                'allow_na' => $q['allow_na'],
                // Vacío: el portal muestra «No aplica» en su idioma.
                'na_label' => $q['na_label'] ?? '',
            ], $this->questions()),
            'sedes' => array_map(fn (array $s) => ['value' => $s['value'], 'label' => $s['label'], 'city' => $s['city']], $this->sedes),
            'eps' => $this->eps,
            'programs' => $this->programs,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $rules = [
            'sede_id' => $this->sedes !== []
                ? ['required', 'integer', Rule::in(array_column($this->sedes, 'value'))]
                : ['prohibited'],
            'eps' => $this->eps !== []
                ? ['required', 'string', Rule::in($this->eps)]
                : ['required', 'string', 'max:120'],
            'program' => $this->programs !== []
                ? ['required', 'string', Rule::in($this->programs)]
                : ['nullable', 'string', 'max:120'],
            'answers' => ['present', 'array'],
        ];

        foreach ($this->questions() as $q) {
            $presence = $q['required'] ? 'required' : 'nullable';

            $rules["answers.{$q['key']}"] = match ($q['type']) {
                SurveyDefaults::RATING, SurveyDefaults::NPS => $this->scaleRule($q, $presence),
                SurveyDefaults::YES_NO => [$presence, 'boolean'],
                SurveyDefaults::CHOICE => [$presence, 'string', Rule::in($q['options'])],
                default => [$presence, 'string', 'max:'.self::MAX_TEXT],
            };
        }

        return $rules;
    }

    /**
     * Escalas (1 a 5) y recomendación (0 a 10): los valores de su escala con
     * textos, si la tiene, y «No aplica» si la pregunta lo admite.
     *
     * @param  array<string, mixed>  $q
     * @return list<mixed>
     */
    private function scaleRule(array $q, string $presence): array
    {
        $scale = SurveyDefaults::scale($q);
        $values = $scale !== []
            ? array_column($scale, 'value')
            : ($q['type'] === SurveyDefaults::NPS ? range(0, 10) : range(1, 5));

        if (! $q['allow_na'] && $scale === []) {
            return $q['type'] === SurveyDefaults::NPS
                ? [$presence, 'integer', 'between:0,10']
                : [$presence, 'integer', 'between:1,5'];
        }

        return [$presence, Rule::in([...($q['allow_na'] ? [self::NOT_APPLICABLE] : []), ...$values])];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        $attributes = [
            'sede_id' => __('survey.fields.sede'),
            'eps' => __('survey.fields.eps'),
            'program' => __('survey.fields.program'),
        ];

        foreach ($this->questions() as $i => $q) {
            $attributes["answers.{$q['key']}"] = __('survey.fields.question', ['number' => $i + 1]);
        }

        return $attributes;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'answers.*.required' => __('survey.validation.required'),
            'sede_id.required' => __('survey.validation.choose', ['field' => __('survey.fields.sede')]),
            'eps.required' => __('survey.validation.choose', ['field' => __('survey.fields.eps')]),
            'program.required' => __('survey.validation.choose', ['field' => __('survey.fields.program')]),
        ];
    }

    /**
     * Arma el registro (las preguntas base en sus columnas; las propias en
     * «answers»).
     *
     * @param  array<string, mixed>  $data  Datos validados
     */
    public function save(array $data, ?string $ip): SurveyResponse
    {
        $record = [
            'sede_id' => $data['sede_id'] ?? null,
            'eps' => $this->clean($data['eps'] ?? null, 120),
            'program' => $this->clean($data['program'] ?? null, 120),
            'pharmacy_na' => false,
            'ip_hash' => $ip !== null ? hash_hmac('sha256', $ip, (string) config('app.key')) : null,
        ];
        $custom = [];

        foreach ($this->questions() as $q) {
            $value = $data['answers'][$q['key']] ?? null;

            if ($value === null || $value === '') {
                continue;
            }

            if ($value === self::NOT_APPLICABLE && SurveyDefaults::isScale($q['type'])) {
                if (! $q['builtin']) {
                    $custom[$q['key']] = self::NOT_APPLICABLE;
                } elseif ($q['key'] === 'pharmacy') {
                    $record['pharmacy_na'] = true;
                }

                // Las base guardan números: «No aplica» o «No responde» queda
                // sin valor y no cuenta en los promedios.
                continue;
            }

            $value = match ($q['type']) {
                SurveyDefaults::RATING, SurveyDefaults::NPS => (int) $value,
                SurveyDefaults::YES_NO => filter_var($value, FILTER_VALIDATE_BOOLEAN),
                SurveyDefaults::TEXT => $this->clean($value, self::MAX_TEXT),
                default => (string) $value,
            };

            if ($q['builtin']) {
                $record[$q['key']] = $value;
            } elseif ($value !== null) {
                $custom[$q['key']] = $value;
            }
        }

        $record['answers'] = $custom !== [] ? $custom : null;

        return SurveyResponse::create($record);
    }

    private function clean(mixed $value, int $max): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $value = trim(preg_replace('/[^\P{C}\n\t]/u', '', $value) ?? '');

        return $value !== '' ? mb_substr($value, 0, $max) : null;
    }
}
