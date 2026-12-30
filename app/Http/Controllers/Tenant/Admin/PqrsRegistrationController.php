<?php

namespace App\Http\Controllers\Tenant\Admin;

use App\Enums\PqrsChannel;
use App\Http\Controllers\Controller;
use App\Models\Sede;
use App\Models\Tenant;
use App\Models\User;
use App\Services\PqrsFormRules;
use App\Services\PqrsRegistrationRules;
use App\Services\PqrsService;
use App\Support\UploadLimits;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

/**
 * «Registrar PQRSF»: el equipo registra las que llegan por buzón de
 * sugerencias, correo electrónico o radicado escrito, para que todas
 * (también las del portal) queden en el mismo listado, con sus plazos e
 * informes.
 *
 * El administrador registra en cualquier sede; un agente, solo en las suyas.
 */
class PqrsRegistrationController extends Controller
{
    public function create(Request $request): Response
    {
        /** @var Tenant $tenant */
        $tenant = tenant();
        $schema = $tenant->resolvedFormSchema();
        $sedes = $this->sedesFor($request->user());

        return Inertia::render('tenant/admin/pqrs/create', [
            'sedes' => $sedes->map(fn (Sede $s) => ['value' => $s->id, 'label' => $s->name, 'city' => $s->city])->values(),
            'channels' => PqrsChannel::internalOptions(),
            'classifications' => PqrsRegistrationRules::classifications($schema),
            'documentTypes' => PqrsFormRules::options(PqrsRegistrationRules::documentTypes()),
            'patientDocumentTypes' => PqrsFormRules::options(PqrsRegistrationRules::patientDocumentTypes()),
            'regimes' => PqrsFormRules::options(PqrsRegistrationRules::regimes()),
            'healthData' => (bool) $schema['health_data'],
            'services' => $schema['services'],
            'catalogs' => $schema['catalogs'],
            // Atributo de la calidad que le corresponde a cada motivo de reclamo.
            'qualityByReason' => (object) PqrsRegistrationRules::qualityByReason($schema['catalogs']),
            'attachmentRules' => UploadLimits::forFrontend(),
            'maxFiles' => PqrsRegistrationRules::MAX_FILES,
        ]);
    }

    public function store(Request $request, PqrsService $service): RedirectResponse
    {
        /** @var Tenant $tenant */
        $tenant = tenant();
        $schema = $tenant->resolvedFormSchema();
        $sedeIds = $this->sedesFor($request->user())->pluck('id')->map(fn ($id) => (int) $id)->all();

        $request->merge(PqrsRegistrationRules::normalize($request->all(), $schema));

        $data = $request->validate(
            PqrsRegistrationRules::rules($schema, $sedeIds, $sedeIds !== []),
            [
                ...PqrsRegistrationRules::messages(),
                ...UploadLimits::messages('attachments', PqrsRegistrationRules::MAX_FILES),
            ],
            PqrsRegistrationRules::attributes(),
        );

        $pqrs = $service->register($tenant, $request->user(), $data, array_values($request->file('attachments', [])));

        // El asistente muestra el radicado y deja registrar otra enseguida.
        // Y dice si salió un correo: sin correo del peticionario no se envía nada.
        Inertia::flash('registered', $pqrs->radicado);
        Inertia::flash('registeredEmail', $pqrs->requester_email);

        return to_route('tenant.admin.pqrs.create');
    }

    /**
     * Sedes activas en las que puede registrar. Un agente sin sedes no
     * puede registrar (no vería la PQRSF después).
     *
     * @return Collection<int, Sede>
     */
    protected function sedesFor(User $user): Collection
    {
        $sedes = Sede::active()->orderBy('name')->get(['id', 'name', 'city']);

        if ($user->isAdmin()) {
            return $sedes;
        }

        $mine = $user->accessibleSedeIds() ?? [];
        $sedes = $sedes->filter(fn (Sede $s) => in_array($s->id, $mine, true))->values();

        abort_if($sedes->isEmpty(), 403, 'Para registrar PQRSF necesitas tener al menos una sede asignada.');

        return $sedes;
    }
}
