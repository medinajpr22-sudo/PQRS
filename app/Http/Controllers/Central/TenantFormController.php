<?php

namespace App\Http\Controllers\Central;

use App\Http\Controllers\Controller;
use App\Http\Requests\Central\UpdateTenantFormRequest;
use App\Models\Tenant;
use App\Services\PqrsService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class TenantFormController extends Controller
{
    public function update(UpdateTenantFormRequest $request, Tenant $tenant, PqrsService $service): RedirectResponse
    {
        $tenant->form_schema = $request->schema();
        $tenant->save();

        $message = 'Formulario PQRS actualizado.';

        if ($request->boolean('recalculate_open')) {
            // Sin autor: el super administrador no es un usuario de la empresa.
            $changed = $tenant->run(fn () => $service->recalculateDeadlines($tenant));
            $message .= $changed === 0
                ? ' Las PQRSF abiertas ya tenían el plazo correcto.'
                : " Se recalculó el vencimiento de {$changed} PQRSF abierta".($changed === 1 ? '' : 's').'.';
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }
}
