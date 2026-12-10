<?php

namespace App\Http\Controllers\Tenant\Admin;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Services\SurveySettings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Preguntas de la encuesta y enlaces/QR por sede (administrador de la empresa).
 */
class SurveySettingsController extends Controller
{
    public function edit(Request $request): Response
    {
        /** @var Tenant $tenant */
        $tenant = tenant();

        return Inertia::render('tenant/admin/surveys/settings', [
            ...SurveySettings::forEditor($tenant),
            'links' => SurveySettings::links($request->getSchemeAndHttpHost()),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        /** @var Tenant $tenant */
        $tenant = tenant();

        SurveySettings::save($tenant, $request->all());

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Encuesta actualizada.']);

        return back();
    }
}
