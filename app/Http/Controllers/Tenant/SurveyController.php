<?php

namespace App\Http\Controllers\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Services\SurveyForm;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Encuesta de satisfacción pública (sin iniciar sesión).
 *
 * Cada sede tiene su enlace o QR: /encuesta?sede=neiva deja la sede ya
 * elegida. La marca temporal del envío es created_at.
 */
class SurveyController extends Controller
{
    public function show(Request $request): Response
    {
        $form = $this->form();

        return Inertia::render('tenant/portal/survey', [
            'survey' => $form->forFrontend(),
            'initialSede' => $form->sedeFromParam($request->query('sede')),
            'sedeParam' => $this->sedeParam($request),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $form = $this->form();

        // Campo trampa: oculto para las personas.
        if (filled($request->input('website'))) {
            throw ValidationException::withMessages(['answers' => __('portal.validation.robot')]);
        }

        $data = $request->validate($form->rules(), $form->messages(), $form->attributes());

        $form->save($data, $request->ip());

        $request->session()->flash('survey_done', [
            'sede' => $this->sedeParam($request),
        ]);

        return to_route('tenant.survey.thanks');
    }

    public function thanks(Request $request): Response|RedirectResponse
    {
        $done = $request->session()->get('survey_done');

        if (! is_array($done)) {
            return to_route('tenant.survey.show');
        }

        /** @var Tenant $tenant */
        $tenant = tenant();

        return Inertia::render('tenant/portal/survey-thanks', [
            'title' => $tenant->resolvedSurvey()['title'],
            'message' => $tenant->resolvedSurvey()['thanks'],
            'sedeParam' => $done['sede'] ?? null,
        ]);
    }

    private function form(): SurveyForm
    {
        /** @var Tenant $tenant */
        $tenant = tenant();
        $form = SurveyForm::for($tenant);

        // La empresa puede apagar la encuesta.
        abort_unless($form->survey['enabled'], 404);

        return $form;
    }

    /**
     * El ?sede= del enlace, para volver a la misma sede («Responder otra»).
     */
    private function sedeParam(Request $request): ?string
    {
        $sede = $request->query('sede', $request->input('sede_param'));

        return is_string($sede) && preg_match('/^[A-Za-z0-9-]{1,60}$/', $sede) === 1 ? $sede : null;
    }
}
