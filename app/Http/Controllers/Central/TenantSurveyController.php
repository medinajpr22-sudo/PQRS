<?php

namespace App\Http\Controllers\Central;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Services\SurveySettings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * El super administrador también edita la encuesta de cada empresa.
 */
class TenantSurveyController extends Controller
{
    public function update(Request $request, Tenant $tenant): RedirectResponse
    {
        SurveySettings::save($tenant, $request->all());

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Encuesta de satisfacción actualizada.']);

        return back();
    }

    /**
     * Datos de la pestaña «Encuesta» (null si la base de la empresa no responde).
     *
     * @return array<string, mixed>|null
     */
    public static function editorProps(Tenant $tenant): ?array
    {
        return rescue(fn () => [
            ...SurveySettings::forEditor($tenant),
            'links' => $tenant->portalUrl() !== null
                ? $tenant->run(fn () => SurveySettings::links($tenant->portalUrl()))
                : [],
        ], null);
    }
}
