<?php

namespace App\Http\Controllers\Tenant\Admin;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Services\SurveyExport;
use App\Services\SurveyForm;
use App\Services\SurveySettings;
use App\Services\SurveyStats;
use App\Support\SurveyDefaults;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * Tablero de la encuesta de satisfacción. El administrador de la empresa ve
 * todas las sedes; un agente, solo los resultados y el QR de las suyas.
 */
class SurveyDashboardController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var Tenant $tenant */
        $tenant = tenant();
        $stats = SurveyStats::fromRequest($request);
        $survey = $tenant->resolvedSurvey();
        $experience = collect($survey['questions'])->firstWhere('key', 'experience') ?? [];

        return Inertia::render('tenant/admin/surveys/index', [
            'filters' => $stats->filtersArray(),
            'options' => [
                'sedes' => SurveyForm::sedeOptions()
                    ->filter(fn (array $s) => $stats->sedeIds === null || in_array($s['value'], $stats->sedeIds, true))
                    ->values()
                    ->map(fn (array $s) => ['value' => (string) $s['value'], 'label' => $s['label']])->all(),
                ...$stats->filterOptions(),
            ],
            'kpis' => $stats->kpis(),
            // Con escala con textos, cada nivel trae su texto («Muy buena»…).
            'distribution' => $stats->experienceDistribution(SurveyDefaults::scale($experience)),
            // Respuestas por opción de las demás preguntas base con textos.
            'scales' => $stats->builtinScales($survey['questions']),
            'ranking' => $stats->sedeRanking(),
            'observations' => $stats->observations(),
            'custom' => $stats->customQuestions($survey['questions']),
            'enabled' => $survey['enabled'],
            'title' => $survey['title'],
            'canManage' => $request->user()->isAdmin(),
            // El agente no entra a «Preguntas y QR»: aquí tiene el de sus sedes.
            'links' => $stats->sedeIds === null ? [] : SurveySettings::links($request->getSchemeAndHttpHost(), $stats->sedeIds),
            'publicUrl' => route('tenant.survey.show'),
        ]);
    }

    public function export(Request $request, SurveyExport $export): BinaryFileResponse
    {
        /** @var Tenant $tenant */
        $tenant = tenant();
        $stats = SurveyStats::fromRequest($request);

        $dir = storage_path('app/private/informes');
        File::ensureDirectoryExists($dir, 0700);
        $path = $dir.'/'.Str::uuid().'.xlsx';

        $count = $export->write($stats, $tenant->resolvedSurvey()['questions'], $path);

        Log::notice('Encuestas de satisfacción descargadas', [
            'empresa' => $tenant->id,
            'usuario' => $request->user()->id,
            'filtros' => $stats->filtersArray(),
            'respuestas' => $count,
        ]);

        $range = $stats->filters['from']->format('Y-m-d').'_'.$stats->filters['to']->format('Y-m-d');

        return response()
            ->download($path, "Encuestas_{$range}.xlsx", [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Cache-Control' => 'no-store, private',
            ])
            ->deleteFileAfterSend();
    }
}
