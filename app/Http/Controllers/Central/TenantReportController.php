<?php

namespace App\Http\Controllers\Central;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Tenant\Admin\ReportController;
use App\Models\Sede;
use App\Models\Tenant;
use App\Services\PqrsReport;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * El super administrador descarga el informe mensual FO-127 de una empresa
 * (nacional o de una sede), igual que el administrador de la empresa.
 */
class TenantReportController extends Controller
{
    public function download(Request $request, Tenant $tenant): BinaryFileResponse
    {
        $sede = $request->query('sede');
        $sedeId = is_string($sede) && ctype_digit($sede) ? (int) $sede : null;
        $month = PqrsReport::monthFrom(is_string($m = $request->query('month')) ? $m : null);
        $filters = PqrsReport::filtersFrom($request->query());

        return TenantUserController::inTenant($tenant, function () use ($tenant, $request, $sedeId, $month, $filters) {
            if ($sedeId !== null && ! Sede::whereKey($sedeId)->exists()) {
                $sedeId = null;
            }

            // Sin usuario de la empresa: ve todas las sedes.
            return ReportController::fo127Download($tenant, new PqrsReport($month, null, $sedeId, $filters), [
                'super_administrador' => $request->user()->id,
            ]);
        });
    }
}
