<?php

namespace App\Http\Controllers\Central;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Support\CompanyMessages;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * Correo de «solicitud recibida» y plantillas de respuesta rápida de cada
 * empresa: los administra solo el super administrador.
 */
class TenantMessageController extends Controller
{
    public function update(Request $request, Tenant $tenant): RedirectResponse
    {
        CompanyMessages::save($tenant, $request->all());

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Correos y plantillas guardados.']);

        return back();
    }

    /**
     * Datos de la pestaña «Correos y plantillas».
     *
     * @return array<string, mixed>
     */
    public static function editorProps(Tenant $tenant): array
    {
        return [
            'messages' => CompanyMessages::for($tenant),
            'types' => collect($tenant->resolvedFormSchema()['types'] ?? [])
                ->filter(fn (array $t) => $t['enabled'] ?? true)
                ->map(fn (array $t) => ['value' => $t['key'], 'label' => $t['label']])
                ->values()
                ->all(),
            'maxTemplates' => CompanyMessages::MAX_TEMPLATES,
        ];
    }
}
