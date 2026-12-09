<?php

namespace App\Http\Controllers\Central;

use App\Http\Controllers\Controller;
use App\Models\Sede;
use App\Models\Tenant;
use App\Services\CompanyUsers;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * Sedes de una empresa, gestionadas por el super administrador.
 *
 * Igual que en el panel de la empresa: las sedes no se borran, se
 * desactivan (dejan de aparecer en el formulario público, pero sus PQRSF
 * y sus agentes se conservan).
 */
class TenantSedeController extends Controller
{
    public function store(Request $request, Tenant $tenant): RedirectResponse
    {
        $sede = TenantUserController::inTenant($tenant, function () use ($request) {
            $data = $request->validate(CompanyUsers::sedeRules(), [], ['name' => 'nombre']);

            return Sede::create(['name' => trim($data['name']), 'is_active' => true]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => "Sede {$sede->name} creada. Asígnala a los agentes que la atienden."]);

        return back();
    }

    public function update(Request $request, Tenant $tenant, int $sede): RedirectResponse
    {
        $model = TenantUserController::inTenant($tenant, function () use ($request, $sede) {
            $model = Sede::findOrFail($sede);

            $data = $request->validate(CompanyUsers::sedeRules($model), [], ['name' => 'nombre', 'is_active' => 'estado']);

            $model->update([
                'name' => trim($data['name']),
                'is_active' => (bool) $data['is_active'],
            ]);

            return $model;
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => "Sede {$model->name} actualizada."]);

        return back();
    }
}
