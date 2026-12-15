<?php

namespace App\Http\Controllers\Tenant\Admin;

use App\Http\Controllers\Controller;
use App\Models\Sede;
use App\Models\Tenant;
use App\Services\PqrsReport;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * Informe mensual de gestión de PQRSF (formato FO-127): resumen en
 * pantalla y descarga del Excel con el mismo formato de la empresa.
 */
class ReportController extends Controller
{
    public function index(Request $request): Response
    {
        $report = $this->report($request);
        /** @var Tenant $tenant */
        $tenant = tenant();

        return Inertia::render('tenant/admin/reports', [
            'month' => $report->month->format('Y-m'),
            'filters' => [
                'type' => $report->filters['type'] ?? '',
                'channel' => $report->filters['channel'] ?? '',
                'anonymous' => $report->filters['anonymous'] ?? '',
            ],
            'filterOptions' => PqrsReport::filterOptions($tenant->resolvedFormSchema()['types'] ?? []),
            'monthLabel' => $report->month->locale('es')->translatedFormat('F \d\e Y'),
            'sede' => $report->sedeId !== null ? (string) $report->sedeId : '',
            'sedes' => PqrsReport::sedeOptions($request->user()),
            'summary' => $report->summary(),
        ]);
    }

    public function download(Request $request): BinaryFileResponse
    {
        /** @var Tenant $tenant */
        $tenant = tenant();

        return self::fo127Download($tenant, $this->report($request), ['usuario' => $request->user()->id]);
    }

    /**
     * Arma el Excel FO-127 y lo entrega. Lo usan el panel de la empresa y el
     * panel central (super administrador). Debe llamarse con la base de la
     * empresa activa.
     *
     * @param  array<string, mixed>  $who  Quién lo descarga (para el registro).
     */
    public static function fo127Download(Tenant $tenant, PqrsReport $report, array $who): BinaryFileResponse
    {
        // Archivo temporal en una carpeta privada (tiene datos de pacientes).
        $dir = storage_path('app/private/informes');
        File::ensureDirectoryExists($dir, 0700);
        $path = $dir.'/'.Str::uuid().'.xlsx';

        $count = $report->writeFo127($path, $tenant->resolvedFormSchema());

        $scope = $report->sedeId !== null
            ? Str::upper(Str::slug(Sede::find($report->sedeId)?->name ?? 'sede', '_'))
            : 'NACIONAL';

        Log::notice('Informe FO-127 descargado', [
            'empresa' => $tenant->id,
            ...$who,
            'mes' => $report->month->format('Y-m'),
            'sede' => $report->sedeId,
            'filtros' => $report->filters,
            'pqrsf' => $count,
        ]);

        return response()
            ->download($path, "FO-127_{$scope}_{$report->month->format('Y-m')}.xlsx", [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Cache-Control' => 'no-store, private',
            ])
            ->deleteFileAfterSend();
    }

    private function report(Request $request): PqrsReport
    {
        $user = $request->user();
        $sede = $request->query('sede');
        $sedeId = is_string($sede) && ctype_digit($sede) ? (int) $sede : null;

        // Solo una sede que pueda ver.
        $allowed = $user->accessibleSedeIds();
        if ($sedeId !== null && (($allowed !== null && ! in_array($sedeId, $allowed, true)) || ! Sede::whereKey($sedeId)->exists())) {
            $sedeId = null;
        }

        return new PqrsReport(
            PqrsReport::monthFrom(is_string($m = $request->query('month')) ? $m : null),
            $user,
            $sedeId,
            PqrsReport::filtersFrom($request->query()),
        );
    }
}
