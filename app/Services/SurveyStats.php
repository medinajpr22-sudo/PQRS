<?php

namespace App\Services;

use App\Models\Sede;
use App\Models\SurveyResponse;
use App\Support\SurveyDefaults;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

/**
 * Indicadores de la encuesta de satisfacción, con los filtros del tablero
 * (fechas, sede, EPS y programa). Debe llamarse con la base de la empresa
 * activa.
 *
 *   - % de satisfacción global: «Muy buena» o «Buena» (4 o 5) en la
 *     experiencia global, sobre quienes la respondieron.
 *   - NPS: % de promotores (9-10) menos % de detractores (0-6); de -100 a 100.
 *   - % que recomendaría la institución: 7 o más en la recomendación.
 *   - % de conocimiento de derechos y deberes: «Sí» sobre quienes respondieron.
 *   - Promedios de 1 a 5 de humanización, programa de humanización y
 *     farmacia (sin contar «No aplica»).
 */
class SurveyStats
{
    /**
     * @param  array{from: CarbonImmutable, to: CarbonImmutable, sede: string, eps: string, program: string}  $filters
     * @param  list<int>|null  $sedeIds  Sedes que puede ver el usuario (null = todas)
     */
    public function __construct(public readonly array $filters, public readonly ?array $sedeIds = null) {}

    /**
     * Filtros de la dirección. Un agente solo ve las respuestas de sus sedes.
     */
    public static function fromRequest(Request $request): self
    {
        $sedeIds = $request->user()->accessibleSedeIds();
        $text = fn (string $key): string => is_string($v = $request->query($key)) ? trim($v) : '';
        $date = function (string $key) use ($request): ?CarbonImmutable {
            $value = $request->query($key);

            if (! is_string($value) || preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) !== 1) {
                return null;
            }

            $parsed = CarbonImmutable::createFromFormat('!Y-m-d', $value);

            return $parsed !== null && $parsed->format('Y-m-d') === $value ? $parsed : null;
        };

        // Por defecto, los últimos 30 días.
        $to = ($date('to') ?? CarbonImmutable::now())->endOfDay();
        $from = ($date('from') ?? $to->subDays(29))->startOfDay();

        if ($from->greaterThan($to)) {
            [$from, $to] = [$to->startOfDay(), $from->endOfDay()];
        }

        return new self([
            'from' => $from,
            'to' => $to,
            'sede' => ctype_digit($text('sede')) ? $text('sede') : '',
            'eps' => mb_substr($text('eps'), 0, 120),
            'program' => mb_substr($text('program'), 0, 120),
        ], $sedeIds);
    }

    /**
     * @return Builder<SurveyResponse>
     */
    public function query(bool $withSede = true): Builder
    {
        return SurveyResponse::query()
            ->when($this->sedeIds !== null, fn ($q) => $q->whereIn('sede_id', $this->sedeIds))
            ->whereBetween('created_at', [$this->filters['from'], $this->filters['to']])
            ->when($withSede && $this->filters['sede'] !== '', fn ($q) => $q->where('sede_id', (int) $this->filters['sede']))
            ->when($this->filters['eps'] !== '', fn ($q) => $q->where('eps', $this->filters['eps']))
            ->when($this->filters['program'] !== '', fn ($q) => $q->where('program', $this->filters['program']));
    }

    /**
     * @return array<string, mixed>
     */
    public function kpis(): array
    {
        return self::kpisFor($this->query());
    }

    /**
     * @param  Builder<SurveyResponse>  $query
     * @return array<string, mixed>
     */
    public static function kpisFor(Builder $query): array
    {
        $row = (clone $query)->toBase()->selectRaw(implode(', ', [
            'count(*) as total',
            'count(experience) as experience_n',
            'sum(case when experience >= 4 then 1 else 0 end) as satisfied',
            'count(recommend) as recommend_n',
            'sum(case when recommend >= 9 then 1 else 0 end) as promoters',
            'sum(case when recommend <= 6 then 1 else 0 end) as detractors',
            'sum(case when recommend >= 7 then 1 else 0 end) as recommenders',
            'count(rights) as rights_n',
            'sum(case when rights then 1 else 0 end) as rights_yes',
            'avg(humanization) as humanization',
            'avg(humanization_program) as humanization_program',
            'avg(pharmacy) as pharmacy',
            'avg(experience) as experience_avg',
        ]))->first();

        $n = fn (string $key) => (int) ($row->{$key} ?? 0);
        $pct = fn (int $part, int $total) => $total > 0 ? round($part * 100 / $total, 1) : null;
        $avg = fn (string $key) => $row->{$key} !== null ? round((float) $row->{$key}, 2) : null;

        return [
            'total' => $n('total'),
            'satisfaction' => $pct($n('satisfied'), $n('experience_n')),
            'nps' => $n('recommend_n') > 0
                ? (int) round(($n('promoters') - $n('detractors')) * 100 / $n('recommend_n'))
                : null,
            'promoters' => $pct($n('promoters'), $n('recommend_n')),
            'detractors' => $pct($n('detractors'), $n('recommend_n')),
            // «Recomendaría la institución»: 7 o más (con la escala del formato
            // institucional, «Definitivamente sí» y «Probablemente sí»).
            'would_recommend' => $pct($n('recommenders'), $n('recommend_n')),
            'rights' => $pct($n('rights_yes'), $n('rights_n')),
            'experience' => $avg('experience_avg'),
            'humanization' => $avg('humanization'),
            'humanization_program' => $avg('humanization_program'),
            'pharmacy' => $avg('pharmacy'),
        ];
    }

    /**
     * Cuántos respondieron cada nivel de la experiencia global (5 a 1). Si
     * la pregunta tiene escala con textos, sus niveles y sus textos.
     *
     * @param  list<array{value: int, label: string}>  $scale  SurveyDefaults::scale() de la pregunta
     * @return list<array{value: int, count: int, label?: string}>
     */
    public function experienceDistribution(array $scale = []): array
    {
        $counts = $this->query()->whereNotNull('experience')
            ->selectRaw('experience, count(*) as total')->groupBy('experience')
            ->pluck('total', 'experience');

        if ($scale !== []) {
            return array_map(fn (array $level) => [
                'value' => $level['value'],
                'count' => (int) ($counts[$level['value']] ?? 0),
                'label' => $level['label'],
            ], $scale);
        }

        return array_map(fn (int $v) => ['value' => $v, 'count' => (int) ($counts[$v] ?? 0)], [5, 4, 3, 2, 1]);
    }

    /**
     * Cuántos eligieron cada opción de las preguntas base que tienen escala
     * con textos (salvo la experiencia global, que tiene su propio gráfico):
     * así se ve, por ejemplo, cuántos dijeron «Casi siempre».
     *
     * @param  list<array<string, mixed>>  $questions  Preguntas (resueltas) de la encuesta
     * @return list<array{key: string, label: string, count: int, options: list<array{label: string, value: int}>}>
     */
    public function builtinScales(array $questions): array
    {
        $results = [];

        foreach ($questions as $q) {
            $scale = SurveyDefaults::scale($q);

            if (! $q['builtin'] || ! $q['enabled'] || $scale === [] || $q['key'] === 'experience'
                || ! isset(SurveyDefaults::BUILTIN[$q['key']])) {
                continue;
            }

            $column = $q['key'];
            $counts = $this->query()->whereNotNull($column)
                ->selectRaw("{$column} as level, count(*) as total")->groupBy($column)
                ->pluck('total', 'level');

            $options = array_map(fn (array $level) => [
                'label' => $level['label'],
                'value' => (int) ($counts[$level['value']] ?? 0),
            ], $scale);

            // «No aplica» de farmacia sí queda guardado.
            if ($column === 'pharmacy' && $q['allow_na']) {
                $options[] = [
                    'label' => SurveyDefaults::naLabel($q),
                    'value' => (int) $this->query()->where('pharmacy_na', true)->count(),
                ];
            }

            $results[] = [
                'key' => $q['key'],
                'label' => $q['label'],
                'count' => array_sum(array_column($options, 'value')),
                'options' => $options,
            ];
        }

        return $results;
    }

    /**
     * Ranking de sedes por % de satisfacción (con todos los filtros, menos la sede).
     *
     * @return list<array<string, mixed>>
     */
    public function sedeRanking(): array
    {
        $names = Sede::query()->pluck('name', 'id');

        return $this->query(withSede: false)
            ->select('sede_id')->distinct()->pluck('sede_id')
            ->map(function ($sedeId) use ($names) {
                $kpis = self::kpisFor($this->query(withSede: false)->where(
                    fn ($q) => $sedeId === null ? $q->whereNull('sede_id') : $q->where('sede_id', $sedeId),
                ));

                return [
                    'sede_id' => $sedeId,
                    'name' => $sedeId !== null ? ($names[$sedeId] ?? 'Sede eliminada') : 'Sin sede',
                    ...$kpis,
                ];
            })
            ->sortBy([
                fn ($a, $b) => ($b['satisfaction'] ?? -1) <=> ($a['satisfaction'] ?? -1),
                fn ($a, $b) => $b['total'] <=> $a['total'],
            ])
            ->values()
            ->all();
    }

    /**
     * Observaciones recientes (las más nuevas primero).
     *
     * @return list<array<string, mixed>>
     */
    public function observations(int $limit = 25): array
    {
        return $this->query()
            ->with('sede:id,name')
            ->whereNotNull('observations')
            ->where('observations', '!=', '')
            ->latest('created_at')
            ->latest('id')
            ->limit($limit)
            ->get()
            ->map(fn (SurveyResponse $r) => [
                'id' => $r->id,
                'created_at' => $r->created_at,
                'sede' => $r->sede?->name,
                'eps' => $r->eps,
                'program' => $r->program,
                'experience' => $r->experience,
                'text' => $r->observations,
            ])
            ->all();
    }

    /**
     * Resultados de las preguntas propias de la empresa.
     *
     * @param  list<array<string, mixed>>  $questions  Preguntas (resueltas) de la encuesta
     * @return list<array<string, mixed>>
     */
    public function customQuestions(array $questions): array
    {
        $custom = array_values(array_filter($questions, fn (array $q) => ! $q['builtin']));

        if ($custom === []) {
            return [];
        }

        $values = array_fill_keys(array_column($custom, 'key'), []);

        $this->query()->whereNotNull('answers')->select(['id', 'answers'])->lazyById(500)
            ->each(function (SurveyResponse $r) use (&$values) {
                foreach ($r->answers ?? [] as $key => $value) {
                    if (array_key_exists($key, $values) && $value !== null && $value !== '') {
                        $values[$key][] = $value;
                    }
                }
            });

        return array_map(function (array $q) use ($values) {
            $answers = $values[$q['key']];

            // En las escalas, «No aplica» no cuenta para el promedio.
            if (in_array($q['type'], [SurveyDefaults::RATING, SurveyDefaults::NPS], true)) {
                $answers = array_values(array_map('intval', array_filter($answers, 'is_numeric')));
            }

            $count = count($answers);
            $result = ['key' => $q['key'], 'label' => $q['label'], 'type' => $q['type'], 'count' => $count];

            // Escala con textos: cuántos eligieron cada opción.
            $scale = SurveyDefaults::scale($q);
            $levels = $scale !== [] ? ['options' => array_map(fn (array $level) => [
                'label' => $level['label'],
                'value' => count(array_filter($answers, fn ($v) => (int) $v === $level['value'])),
            ], $scale)] : [];

            return match ($q['type']) {
                SurveyDefaults::RATING => [...$result, 'average' => $count > 0 ? round(array_sum($answers) / $count, 2) : null,
                    'satisfaction' => $count > 0 ? round(count(array_filter($answers, fn ($v) => (int) $v >= 4)) * 100 / $count, 1) : null,
                    ...$levels],
                SurveyDefaults::NPS => [...$result, 'nps' => $count > 0
                    ? (int) round((count(array_filter($answers, fn ($v) => (int) $v >= 9)) - count(array_filter($answers, fn ($v) => (int) $v <= 6))) * 100 / $count)
                    : null, ...$levels],
                SurveyDefaults::YES_NO => [...$result, 'yes' => $count > 0 ? round(count(array_filter($answers, fn ($v) => $v === true || $v === 1 || $v === '1')) * 100 / $count, 1) : null],
                SurveyDefaults::CHOICE => [...$result, 'options' => array_map(
                    fn (string $o) => ['label' => $o, 'value' => count(array_filter($answers, fn ($v) => $v === $o))],
                    $q['options'],
                )],
                default => [...$result, 'recent' => array_slice(array_reverse($answers), 0, 5)],
            };
        }, $custom);
    }

    /**
     * Listas para los filtros (lo que se ha respondido).
     *
     * @return array{eps: list<string>, programs: list<string>}
     */
    public function filterOptions(): array
    {
        $distinct = fn (string $column) => array_values(SurveyResponse::query()
            ->when($this->sedeIds !== null, fn ($q) => $q->whereIn('sede_id', $this->sedeIds))
            ->whereNotNull($column)->distinct()->orderBy($column)->pluck($column)->all());

        return ['eps' => $distinct('eps'), 'programs' => $distinct('program')];
    }

    /**
     * @return array{from: string, to: string, sede: string, eps: string, program: string}
     */
    public function filtersArray(): array
    {
        return [
            'from' => $this->filters['from']->format('Y-m-d'),
            'to' => $this->filters['to']->format('Y-m-d'),
            'sede' => $this->filters['sede'],
            'eps' => $this->filters['eps'],
            'program' => $this->filters['program'],
        ];
    }
}
