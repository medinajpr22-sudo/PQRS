<?php

namespace App\Http\Controllers\Tenant\Admin;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Services\SurveyExport;
use App\Services\SurveyForm;
use App\Services\SurveyStats;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * Tablero de la encuesta de satisfacción (administrador de la empresa).
 */
class SurveyDashboardController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var Tenant $tenant */
        $tenant = tenant();
        $stats = SurveyStats::fromRequest($request);
        $survey = $tenant->resolvedSurvey();

        return Inertia::render('tenant/admin/surveys/index', [
            'filters' => $stats->filtersArray(),
            'options' => [
                'sedes' => SurveyForm::sedeOptions()->map(fn (array $s) => ['value' => (string) $s['value'], 'label' => $s['label']])->all(),
                ...SurveyStats::filterOptions(),
            ],
            'kpis' => $stats->kpis(),
            'distribution' => $stats->experienceDistribution(),
            'ranking' => $stats->sedeRanking(),
            'observations' => $stats->observations(),
            'custom' => $stats->customQuestions($survey['questions']),
            'enabled' => $survey['enabled'],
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
