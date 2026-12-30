<?php

use App\Enums\PqrsStatus;
use App\Enums\RiskLevel;
use App\Models\Pqrs;
use App\Models\Sede;
use App\Models\Tenant;
use App\Models\User;
use App\Notifications\PqrsReceivedNotification;
use App\Notifications\PqrsRespondedNotification;
use App\Support\Catalogs;
use App\Support\HealthSetup;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use OpenSpout\Common\Entity\Row;
use OpenSpout\Writer\XLSX\Writer;

/*
|--------------------------------------------------------------------------
| Configuración maestra PQRS-F de las unidades renales
|--------------------------------------------------------------------------
|
| Sedes, plazos (incluido el riesgo vital de un menor de edad), tipologías
| de reclamo con su atributo de calidad, EPS, encuesta institucional y el
| registro de PQRSF por los profesionales (abiertas o cerradas). Las ayudas
| (makeCompany, makeHealthCompany, internalSubmission…) están en
| MultiTenantPqrsTest.php.
|
*/

beforeEach(function () {
    $this->withSession(['auth.password_confirmed_at' => time()]);
});

afterEach(function () {
    tenancy()->end();

    Tenant::all()->each(function (Tenant $tenant) {
        File::deleteDirectory(storage_path(config('tenancy.filesystem.suffix_base').$tenant->id));
        File::deleteDirectory(storage_path("app/public/tenants/{$tenant->id}"));
        $tenant->delete();
    });
});

test('the master configuration loads sedes, deadlines, catalogs and the survey', function () {
    [$tenant, $neiva] = makeHealthCompany('salud-maestra');
    $tenant->run(fn () => makeSede('Sede vieja'));

    $this->artisan('pqrs:configurar-salud', ['empresa' => 'no-existe', '--force' => true])->assertFailed();
    $this->artisan('pqrs:configurar-salud', ['empresa' => 'salud-maestra', '--force' => true])->assertSuccessful();

    $sedes = $tenant->run(fn () => Sede::query()->orderBy('id')->get());
    expect($sedes)->toHaveCount(count(HealthSetup::SEDES) + 1)
        // «Neiva» ya existía: queda con el nombre de la lista, sin duplicarse.
        ->and($sedes->firstWhere('id', $neiva->id)->name)->toBe('Neiva')
        ->and($sedes->firstWhere('name', 'Santo Domingo')->country)->toBe('DO')
        ->and($sedes->firstWhere('name', 'Pasto')->country)->toBe('CO')
        ->and($sedes->firstWhere('id', $neiva->id)->city)->toBe('Neiva')
        ->and($sedes->whereNull('city')->pluck('name')->all())->toBe(['Sede vieja'])
        ->and($sedes->where('city', 'Bogotá')->pluck('name')->all())->toContain('Bogotá', 'Bogotá CSR', 'Bogotá CSR Calle 26', 'Bogotá La Calleja')
        ->and($sedes->firstWhere('name', 'Valledupar Santa Rita'))->not->toBeNull()
        ->and($sedes->firstWhere('name', 'Villavicencio'))->not->toBeNull()
        // Las que no están en la lista no se tocan.
        ->and($sedes->firstWhere('name', 'Sede vieja')->is_active)->toBeTrue();

    $schema = $tenant->fresh()->resolvedFormSchema();
    $types = collect($schema['types'])->keyBy('key');
    $claims = collect($schema['catalogs']['claim_reasons']);

    expect($schema['risk_levels'])->toBeTrue()
        ->and($types->keys()->all())->not->toContain('denuncia')
        ->and($types['derecho_peticion'])->toMatchArray(['sla_days' => 15, 'sla_unit' => 'business_days'])
        ->and($types['peticion'])->toMatchArray(['sla_days' => 10, 'sla_unit' => 'business_days'])
        ->and($types['queja'])->toMatchArray(['sla_days' => 5, 'sla_unit' => 'business_days'])
        ->and($types['sugerencia'])->toMatchArray(['sla_days' => 5, 'sla_unit' => 'business_days'])
        ->and($types['felicitacion'])->toMatchArray(['sla_days' => 5, 'sla_unit' => 'business_days'])
        ->and($schema['risk_sla'])->toBe([
            'vital_menor' => ['value' => 8, 'unit' => 'hours'],
            'vital' => ['value' => 24, 'unit' => 'hours'],
            'priorizado' => ['value' => 48, 'unit' => 'hours'],
            'simple' => ['value' => 72, 'unit' => 'hours'],
        ])
        ->and($schema['catalogs']['quality_attributes'])->toBe(['Accesibilidad', 'Oportunidad', 'Seguridad', 'Continuidad'])
        ->and($claims->pluck('group')->all())->toBe(['Accesibilidad', 'Oportunidad', 'Seguridad', 'Continuidad'])
        ->and($claims->sum(fn (array $g) => count($g['items'])))->toBe(26)
        ->and($schema['catalogs']['complaint_areas'])->toContain('Otros administrativos')
        ->and($schema['catalogs']['eps'])->toContain('NUEVA EPS', 'ARS HUMANO', 'NO REFIERE')
        ->and(count($schema['catalogs']['eps']))->toBeLessThanOrEqual(Catalogs::MAX_ITEMS)
        ->and($schema['services'])->toBe(Catalogs::healthPrograms());

    // Encuesta con las preguntas y opciones del formato institucional.
    $survey = collect($tenant->fresh()->resolvedSurvey()['questions'])->keyBy('key');
    expect($survey['experience'])->toMatchArray([
        'options' => ['Muy buena', 'Buena', 'Regular', 'Mala', 'Muy mala'],
        'allow_na' => true,
        'na_label' => 'No responde',
    ])
        ->and($survey['recommend']['options'])->toBe(['Definitivamente sí', 'Probablemente sí', 'Probablemente no', 'Definitivamente no'])
        ->and($survey['humanization']['label'])->toStartWith('¿Siente que Servimos con el Alma')
        ->and($survey['humanization']['options'])->toBe(['Siempre', 'Casi siempre', 'Usualmente no', 'Nunca'])
        ->and($survey['humanization_program']['help'])->toContain('Nefroprevención')
        ->and($survey['pharmacy'])->toMatchArray(['options' => ['Excelente', 'Bueno', 'Malo'], 'allow_na' => true])
        ->and($survey['observations']['required'])->toBeTrue()
        ->and($survey['observations']['help'])->toContain('Sin comentario');

    // Se puede volver a correr (también con el dominio): no duplica nada.
    $this->artisan('pqrs:configurar-salud', ['empresa' => Tenant::subdomainToDomain('salud-maestra'), '--force' => true])->assertSuccessful();
    expect($tenant->run(fn () => Sede::count()))->toBe(count(HealthSetup::SEDES) + 1);
});

test('claims take their quality attribute from the reason, other types have none', function () {
    Notification::fake();
    $this->travelTo(Carbon::parse('2026-12-09 15:00:00'));
    [$tenant, $neiva, , $admin] = makeHealthCompany('salud-atributo');

    $this->actingAs($admin)->get(portal($tenant, 'admin/pqrs/registrar'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('qualityByReason.Demora en la atención', 'Oportunidad')
            // El plazo de cada tipo y de cada nivel de riesgo, para el asistente.
            ->where('classifications', fn ($c) => collect($c)->pluck('sla', 'value')->only(['peticion', 'reclamo:vital', 'reclamo:vital_menor'])->all()
                === ['peticion' => '10 días hábiles', 'reclamo:vital' => '24 horas', 'reclamo:vital_menor' => '8 horas'])
            ->where('qualityByReason.Falla del fluido eléctrico', 'Continuidad'));

    // Sin enviar el atributo: se llena con el grupo del motivo.
    $this->actingAs($admin)->post(portal($tenant, 'admin/pqrs'), internalSubmission([
        'sede_id' => $neiva->id,
        'classification' => 'reclamo:simple',
        'claim_reason' => 'Demora en la atención',
    ]))->assertSessionHasNoErrors()->assertRedirect(portal($tenant, 'admin/pqrs/registrar'));

    expect($tenant->run(fn () => Pqrs::latest('id')->first()->only(['type', 'reason_group', 'reason', 'quality_attribute'])))
        ->toBe(['type' => 'reclamo', 'reason_group' => 'Oportunidad', 'reason' => 'Demora en la atención', 'quality_attribute' => 'Oportunidad']);

    // Si llega otro atributo, manda el del motivo.
    $this->actingAs($admin)->post(portal($tenant, 'admin/pqrs'), internalSubmission([
        'sede_id' => $neiva->id,
        'classification' => 'reclamo:priorizado',
        'claim_reason' => 'Riesgo locativo humedad',
        'quality_attribute' => 'Oportunidad',
    ]))->assertSessionHasNoErrors();

    expect($tenant->run(fn () => Pqrs::latest('id')->first()->quality_attribute))->toBe('Seguridad');

    // Una petición no lleva atributo aunque llegue uno.
    $this->actingAs($admin)->post(portal($tenant, 'admin/pqrs'), internalSubmission([
        'sede_id' => $neiva->id,
        'quality_attribute' => 'Seguridad',
    ]))->assertSessionHasNoErrors();

    expect($tenant->run(fn () => Pqrs::latest('id')->first()->quality_attribute))->toBeNull();
});

test('professionals register pqrs and leave them open or close them with the answer', function () {
    Notification::fake();
    $this->travelTo(Carbon::parse('2026-12-09 15:00:00'));
    [$tenant, $neiva] = makeHealthCompany('salud-cierre');
    [$agente, $sinSede] = $tenant->run(fn () => [makeStaff('rosa', sedes: [$neiva]), makeStaff('tomas')]);

    // El menú muestra «Registrar PQRSF» a quien tiene sedes.
    $this->actingAs($agente)->get(portal($tenant, 'admin/pqrs'))
        ->assertInertia(fn (Assert $page) => $page->where('auth.can_register_pqrs', true));
    $this->actingAs($sinSede)->get(portal($tenant, 'admin/pqrs'))
        ->assertInertia(fn (Assert $page) => $page->where('auth.can_register_pqrs', false));

    // Cerrar al registrar exige la acción y la fecha de respuesta.
    $this->actingAs($agente)->post(portal($tenant, 'admin/pqrs'), internalSubmission([
        'sede_id' => $neiva->id,
        'close_now' => '1',
    ]))->assertSessionHasErrors(['action_taken', 'response_at']);

    // Dejarla abierta: la fecha se ignora y la acción queda como gestión inicial.
    $this->actingAs($agente)->post(portal($tenant, 'admin/pqrs'), internalSubmission([
        'sede_id' => $neiva->id,
        'close_now' => '0',
        'action_taken' => 'Se pidió la copia al archivo clínico.',
        'response_at' => '2026-12-08 10:00',
    ]))->assertSessionHasNoErrors();

    $open = $tenant->run(fn () => Pqrs::latest('id')->first());
    expect($open->status)->toBe(PqrsStatus::EnTramite)
        ->and($open->responded_at)->toBeNull()
        ->and($tenant->run(fn () => $open->activities()->where('type', 'note')->value('body')))
        ->toContain('Se pidió la copia al archivo clínico.');

    // Después la responde desde el detalle.
    $this->actingAs($agente)->post(portal($tenant, "admin/pqrs/{$open->radicado}/actividades"), [
        'type' => 'response',
        'body' => 'Se entregó la copia de la historia clínica en la sede.',
        'take' => '1',
        'responded_at' => '2026-12-09 14:00',
    ])->assertSessionHasNoErrors();

    expect($tenant->run(fn () => Pqrs::find($open->id)->responded_at))->not->toBeNull();

    // O la cierra de una vez con la respuesta que se le dio.
    $this->actingAs($agente)->post(portal($tenant, 'admin/pqrs'), internalSubmission([
        'sede_id' => $neiva->id,
        'classification' => 'felicitacion',
        'received_at' => '2026-12-08 10:00',
        'close_now' => '1',
        'action_taken' => 'Se compartió la felicitación con el equipo de enfermería.',
        'response_at' => '2026-12-08 16:30',
    ]))->assertSessionHasNoErrors();

    $closed = $tenant->run(fn () => Pqrs::latest('id')->first());
    expect($closed->status)->toBe(PqrsStatus::Cerrada)
        ->and($closed->responded_at->format('Y-m-d H:i'))->toBe('2026-12-08 16:30');
});

test('claims are typified after filing and a minor at vital risk has 8 hours', function () {
    Notification::fake();
    $this->travelTo(Carbon::parse('2026-12-01 10:00:00'));
    [$tenant, $neiva, , $admin] = makeHealthCompany('salud-tipifica');

    // Reclamo del portal: llega sin motivo.
    $this->post(portal($tenant, 'radicar'), validSubmission(['sede_id' => $neiva->id, 'type' => 'reclamo', 'risk_level' => 'simple']))
        ->assertSessionHasNoErrors();
    $pqrs = $tenant->run(fn () => Pqrs::sole());

    $this->actingAs($admin)->get(portal($tenant, "admin/pqrs/{$pqrs->radicado}"))
        ->assertInertia(fn (Assert $page) => $page
            ->where('classification', 'reclamo:simple')
            ->where('typification.quality_by_reason.Fallas en máquinas de hemodiálisis', 'Seguridad'));

    // El motivo sale de la lista.
    $this->actingAs($admin)->patch(portal($tenant, "admin/pqrs/{$pqrs->radicado}/tipificacion"), ['claim_reason' => 'Otro motivo'])
        ->assertSessionHasErrors('claim_reason');
    $this->actingAs($admin)->patch(portal($tenant, "admin/pqrs/{$pqrs->radicado}/tipificacion"), ['claim_reason' => 'Fallas en máquinas de hemodiálisis'])
        ->assertSessionHasNoErrors();

    expect($tenant->run(fn () => Pqrs::sole()->only(['reason_group', 'reason', 'quality_attribute'])))
        ->toBe(['reason_group' => 'Seguridad', 'reason' => 'Fallas en máquinas de hemodiálisis', 'quality_attribute' => 'Seguridad']);

    // Riesgo vital de un menor de edad: 8 horas desde la radicación; sigue
    // siendo reclamo, así que conserva su tipificación.
    $this->actingAs($admin)->patch(portal($tenant, "admin/pqrs/{$pqrs->radicado}/tipo"), ['type' => 'reclamo:vital_menor'])
        ->assertSessionHasNoErrors();

    $pqrs = $tenant->run(fn () => Pqrs::sole());
    expect($pqrs->risk_level)->toBe(RiskLevel::VitalMenor)
        ->and($pqrs->due_at->format('Y-m-d H:i'))->toBe('2026-12-01 18:00')
        ->and($pqrs->reason)->toBe('Fallas en máquinas de hemodiálisis');
});

test('dominican sedes count their own holidays and open deadlines can be recalculated', function () {
    Notification::fake();
    // Jueves 26 de febrero de 2026: el 27 es festivo en República Dominicana, no en Colombia.
    $this->travelTo(Carbon::parse('2026-02-26 09:00:00'));
    $tenant = makeCompany('salud-plazos', [
        'types' => [['key' => 'peticion', 'sla_days' => 1, 'sla_unit' => 'business_days']],
    ]);
    [$bogota, $santoDomingo] = $tenant->run(fn () => [
        Sede::create(['name' => 'BOGOTÁ']),
        Sede::create(['name' => 'SANTO DOMINGO', 'country' => 'DO']),
    ]);

    $this->post(portal($tenant, 'radicar'), validSubmission(['sede_id' => $bogota->id, 'subject' => 'Colombia']))->assertSessionHasNoErrors();
    $this->post(portal($tenant, 'radicar'), validSubmission(['sede_id' => $santoDomingo->id, 'subject' => 'Dominicana']))->assertSessionHasNoErrors();

    $due = fn () => $tenant->run(fn () => Pqrs::orderBy('id')->get()
        ->mapWithKeys(fn (Pqrs $p) => [$p->subject => $p->due_at->format('Y-m-d')])
        ->all());

    expect($due())->toBe(['Colombia' => '2026-02-27', 'Dominicana' => '2026-03-02']);

    // Plazo nuevo de la petición (10 días hábiles), recalculado en las abiertas.
    // Lo hace el super administrador desde el panel central.
    $schema = $tenant->fresh()->resolvedFormSchema();
    $types = collect($schema['types'])->map(fn (array $t) => $t['key'] === 'peticion' ? [...$t, 'sla_days' => 10] : $t)->all();
    $save = fn (array $extra = []) => actingAsCentralAdmin()
        ->put(central('tenants.form.update', $tenant), [...$schema, 'types' => $types, ...$extra])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    // Sin marcar la casilla, las abiertas conservan su vencimiento.
    $save();
    expect($due())->toBe(['Colombia' => '2026-02-27', 'Dominicana' => '2026-03-02']);

    $save(['recalculate_open' => true]);

    expect($due())->toBe(['Colombia' => '2026-03-12', 'Dominicana' => '2026-03-13'])
        ->and($tenant->run(fn () => Pqrs::where('subject', 'Colombia')->sole()->activities()->latest('id')->value('body')))
        ->toContain('Plazo actualizado')
        ->and($tenant->fresh()->form_schema)->not->toHaveKey('recalculate_open');
});

test('the portal offers sedes with their city and the super admin edits it', function () {
    [$tenant, $neiva] = makeHealthCompany('salud-ciudades');

    $this->actingAs(superAdmin())->withSession(['auth.password_confirmed_at' => time()])
        ->put(central('tenants.sedes.update', ['tenant' => $tenant, 'sede' => $neiva->id]), [
            'name' => 'Neiva', 'city' => ' Neiva ', 'is_active' => '1',
        ])->assertSessionHasNoErrors();

    foreach (['radicar' => 'sedes', 'encuesta' => 'survey.sedes'] as $path => $prop) {
        $this->get(portal($tenant, $path))->assertInertia(fn (Assert $page) => $page
            ->where("{$prop}.0.label", 'Neiva')
            ->where("{$prop}.0.city", 'Neiva')
            // Sin ciudad: el portal la agrupa en «Otras sedes».
            ->where("{$prop}.1.city", null));
    }

    // El panel también la pide al registrar y al trasladar.
    $agente = $tenant->run(fn () => makeStaff('ciudad', sedes: [$neiva]));
    $this->actingAs($agente)->get(portal($tenant, 'admin/pqrs/registrar'))
        ->assertInertia(fn (Assert $page) => $page->has('sedes', 1)->where('sedes.0.city', 'Neiva'));

    $this->actingAs($agente)->post(portal($tenant, 'admin/pqrs'), internalSubmission(['sede_id' => $neiva->id]))
        ->assertSessionHasNoErrors();
    $radicado = $tenant->run(fn () => Pqrs::sole()->radicado);
    $this->actingAs($agente)->get(portal($tenant, "admin/pqrs/{$radicado}"))
        ->assertInertia(fn (Assert $page) => $page->has('sedes', 2)->where('sedes.0.city', 'Neiva'));
});

test('the assignee is shown as the management of the sede when the company sets it', function () {
    Notification::fake();
    [$tenant, $neiva, , $admin] = makeHealthCompany('salud-direccion');
    $agente = $tenant->run(fn () => makeStaff('carla', sedes: [$neiva]));
    $this->actingAs($agente)->post(portal($tenant, 'admin/pqrs'), internalSubmission(['sede_id' => $neiva->id]))
        ->assertSessionHasNoErrors();

    $radicado = $tenant->run(function () use ($agente) {
        Pqrs::sole()->forceFill(['assigned_to' => $agente->id])->save();

        return Pqrs::sole()->radicado;
    });
    $shows = function (User $who, string $name) use ($tenant, $radicado) {
        $this->actingAs($who)->get(portal($tenant, 'admin/pqrs'))
            ->assertInertia(fn (Assert $page) => $page->where('pqrs.data.0.assignee.name', $name));
        $this->actingAs($who)->get(portal($tenant, "admin/pqrs/{$radicado}"))
            ->assertInertia(fn (Assert $page) => $page->where('pqrs.assignee.name', $name));
    };

    // Por defecto, el nombre del usuario.
    $shows($agente, 'Carla');

    $tenant->form_schema = [...$tenant->form_schema, 'assignee_label' => 'Dirección'];
    $tenant->save();
    tenancy()->end(); // La siguiente visita vuelve a leer la empresa.
    $shows($agente, 'Dirección · Sede Neiva');

    // Un administrador ve todas las sedes: sale con su nombre.
    $tenant->run(fn () => Pqrs::sole()->forceFill(['assigned_to' => $admin->id])->save());
    $shows($admin, $admin->name);

    expect((new Sede(['name' => 'BOGOTÁ']))->displayName())->toBe('Sede Bogotá')
        ->and((new Sede(['name' => 'RTS Sucursal La Calleja']))->displayName())->toBe('RTS Sucursal La Calleja');
});

test('the sede list renames the old sedes keeping their pqrs and removes the others', function () {
    [$tenant] = makeHealthCompany('sedes-listado');

    $ids = $tenant->run(function () {
        Sede::query()->delete();
        $ids = collect(['APARTADO', 'RTS Sucursal Apartadó', 'RTS Sucursal La Calleja', 'Sin uso', 'Con solicitudes'])
            ->mapWithKeys(fn (string $name) => [$name => makeSede($name)->id])->all();
        Pqrs::create([
            'radicado' => 'X-1', 'type' => 'peticion', 'sede_id' => $ids['Con solicitudes'], 'status' => PqrsStatus::EnTramite,
            'requester_name' => 'Ana', 'subject' => 'Copia', 'description' => 'Copia de la historia.',
        ]);

        return $ids;
    });

    $before = $tenant->fresh()->form_schema;
    $run = fn (array $options = []) => $this->artisan('pqrs:configurar-salud', ['empresa' => 'sedes-listado', '--solo-sedes' => true, '--force' => true, ...$options]);
    $names = fn () => $tenant->run(fn () => Sede::query()->pluck('name', 'id')->all());

    // Sin pedirlo no se quita ninguna. La segunda vez no cambia nada.
    $run()->assertSuccessful();
    $run()->assertSuccessful();
    expect($names())->toHaveCount(count(HealthSetup::SEDES) + 2)
        ->and($names()[$ids['APARTADO']])->toBe('Apartadó Zona Franca')
        ->and($names()[$ids['RTS Sucursal Apartadó']])->toBe('Apartadó')
        ->and($names()[$ids['RTS Sucursal La Calleja']])->toBe('Bogotá La Calleja')
        ->and($tenant->fresh()->form_schema)->toBe($before);

    // Al pedirlo: se borra la que nunca se usó y se desactiva la otra.
    $run(['--quitar-otras' => true])->assertSuccessful();
    expect($names())->not->toHaveKey($ids['Sin uso'])
        ->and($tenant->run(fn () => Sede::find($ids['Con solicitudes'])->is_active))->toBeFalse()
        ->and($tenant->run(fn () => Sede::active()->count()))->toBe(count(HealthSetup::SEDES));
});

test('pqrs from other channels require the response date and reach the citizen by email', function () {
    Notification::fake();
    $this->travelTo(Carbon::parse('2026-12-09 15:00:30'));
    [$tenant, $neiva, , $admin] = makeHealthCompany('respuesta-buzon');

    $this->actingAs($admin)->post(portal($tenant, 'admin/pqrs'), internalSubmission([
        'sede_id' => $neiva->id, 'requester_email' => 'maria@example.com',
    ]))->assertSessionHasNoErrors();
    Notification::assertSentOnDemandTimes(PqrsReceivedNotification::class, 1);

    $radicado = $tenant->run(fn () => Pqrs::sole()->radicado);
    $reply = portal($tenant, "admin/pqrs/{$radicado}/actividades");
    $answer = ['type' => 'response', 'take' => '1', 'body' => 'Se entregó la copia en la sede.'];

    $this->actingAs($admin)->post($reply, $answer)->assertSessionHasErrors('responded_at');
    $this->actingAs($admin)->post($reply, [...$answer, 'responded_at' => '2026-12-10T10:00'])->assertSessionHasErrors('responded_at');
    // Las notas internas no la piden.
    $this->actingAs($admin)->post($reply, ['type' => 'note', 'body' => 'Se pidió al archivo.'])->assertSessionHasNoErrors();
    Notification::assertSentOnDemandTimes(PqrsRespondedNotification::class, 0);

    $this->actingAs($admin)->post($reply, [...$answer, 'responded_at' => '2026-12-09T15:00'])->assertSessionHasNoErrors();
    Notification::assertSentOnDemandTimes(PqrsRespondedNotification::class, 1);

    // Registrada ya con su respuesta: también le llega.
    $this->actingAs($admin)->post(portal($tenant, 'admin/pqrs'), internalSubmission([
        'sede_id' => $neiva->id, 'requester_email' => 'maria@example.com', 'close_now' => '1',
        'action_taken' => 'Se entregó la copia en la sede.', 'response_at' => '2026-12-09T14:00',
    ]))->assertSessionHasNoErrors();
    Notification::assertSentOnDemandTimes(PqrsRespondedNotification::class, 2);
});

test('agents see the surveys, qr and summary of their own sede only', function () {
    [$tenant, $neiva, $yopal, $admin] = makeHealthCompany('encuesta-agente');
    $agente = $tenant->run(fn () => makeStaff('ana', sedes: [$neiva]));

    foreach ([$neiva, $neiva, $yopal] as $i => $sede) {
        $this->post(portal($tenant, 'encuesta'), surveyAnswers(['observations' => "Observación {$i}"], ['sede_id' => $sede->id]))->assertSessionHasNoErrors();
    }

    // Ni pidiendo la otra sede en la dirección.
    foreach (['' => 2, "?sede={$yopal->id}" => 0] as $query => $total) {
        $this->actingAs($agente)->get(portal($tenant, 'admin/encuestas'.$query))
            ->assertInertia(fn (Assert $page) => $page
                ->where('kpis.total', $total)
                ->has('observations', $total)
                ->has('options.sedes', 1)
                ->where('canManage', false)
                ->has('links', 1)
                ->where('links.0.label', $neiva->name)
                ->where('ranking', fn ($rows) => collect($rows)->pluck('sede_id')->all() === [$neiva->id]));
    }

    $this->actingAs($agente)->get(portal($tenant, 'admin/encuestas/exportar'))->assertForbidden();
    $this->actingAs($agente)->get(portal($tenant, 'admin/encuestas/preguntas'))->assertForbidden();
    $this->actingAs($admin)->get(portal($tenant, 'admin/encuestas'))
        ->assertInertia(fn (Assert $page) => $page->where('kpis.total', 3)->where('canManage', true)->has('links', 0));

    $this->actingAs($agente)->get(portal($tenant, 'admin'))
        ->assertInertia(fn (Assert $page) => $page->where('urgent', null)->where('monthlyTrend', null)->where('bySede', null)->has('byType'));
    $this->actingAs($admin)->get(portal($tenant, 'admin'))
        ->assertInertia(fn (Assert $page) => $page->has('urgent')->has('monthlyTrend', 12)->has('bySede'));
});

test('staff preview the files without downloading them', function () {
    Notification::fake();
    [$tenant, $neiva, $yopal, $admin] = makeHealthCompany('vista-previa');
    $xlsx = tempnam(sys_get_temp_dir(), 'x').'.xlsx';
    $writer = new Writer;
    $writer->openToFile($xlsx);
    $writer->addRow(Row::fromValues(['Fecha', 'Valor']));
    $writer->addRow(Row::fromValues(['2026-12-01', 25]));
    $writer->close();

    $this->actingAs($admin)->post(portal($tenant, 'admin/pqrs'), internalSubmission(['sede_id' => $neiva->id, 'attachments' => [
        UploadedFile::fake()->createWithContent('carta.pdf', "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"),
        UploadedFile::fake()->createWithContent('cuentas.xlsx', (string) file_get_contents($xlsx)),
    ]]))->assertSessionHasNoErrors();

    [$radicado, $files] = $tenant->run(fn () => [Pqrs::sole()->radicado, Pqrs::sole()->attachments()->pluck('id', 'original_name')]);
    $url = fn (string $name) => portal($tenant, "admin/pqrs/{$radicado}/adjuntos/{$files[$name]}/ver");

    $this->actingAs($admin)->get($url('carta.pdf'))->assertOk()
        ->assertHeader('Content-Type', 'application/pdf')
        ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
        ->assertHeader('Content-Security-Policy', "frame-ancestors 'self'");
    $this->actingAs($admin)->getJson($url('cuentas.xlsx'))->assertOk()
        ->assertHeader('X-Frame-Options', 'DENY')
        ->assertJsonPath('sheets.0.rows', [['Fecha', 'Valor'], ['2026-12-01', '25']]);

    // Un agente de otra sede no los ve.
    $otro = $tenant->run(fn () => makeStaff('luis', sedes: [$yopal]));
    $this->actingAs($otro)->get($url('carta.pdf'))->assertNotFound();
});

test('staff registrations always email the requester and say when no email goes out', function () {
    Notification::fake();
    config(['pqrs.mail.acks_per_address' => 1]);
    [$tenant, $neiva, , $admin] = makeHealthCompany('acuse-interno');

    // El tope diario es contra robots del portal: el personal no lo tiene.
    foreach (range(1, 3) as $i) {
        $this->actingAs($admin)->post(portal($tenant, 'admin/pqrs'), internalSubmission([
            'sede_id' => $neiva->id, 'requester_email' => 'maria@example.com',
        ]))->assertSessionHasNoErrors();
    }

    Notification::assertSentOnDemandTimes(PqrsReceivedNotification::class, 3);

    // Sin correo no se envía nada, y el detalle no promete la consulta pública.
    $this->actingAs($admin)->post(portal($tenant, 'admin/pqrs'), internalSubmission(['sede_id' => $neiva->id]))
        ->assertSessionHasNoErrors();
    Notification::assertSentOnDemandTimes(PqrsReceivedNotification::class, 3);

    [$with, $without] = $tenant->run(fn () => Pqrs::orderBy('id')->pluck('radicado')->only([0, 3])->values()->all());
    $this->actingAs($admin)->get(portal($tenant, "admin/pqrs/{$with}"))
        ->assertInertia(fn ($page) => $page->where('pqrs.can_track', true));
    $this->actingAs($admin)->get(portal($tenant, "admin/pqrs/{$without}"))
        ->assertInertia(fn ($page) => $page->where('pqrs.can_track', false));
});

test('the average response time counts from the day the request was received', function () {
    Notification::fake();
    [$tenant, $neiva, , $admin] = makeHealthCompany('promedio');

    // Recibida hace 6 días y respondida hace 2, pero digitada hoy: son 4 días.
    $this->actingAs($admin)->post(portal($tenant, 'admin/pqrs'), internalSubmission([
        'sede_id' => $neiva->id,
        'received_at' => now()->subDays(6)->format('Y-m-d\TH:i'),
        'close_now' => '1',
        'action_taken' => 'Se le entregó la copia de la historia clínica.',
        'response_at' => now()->subDays(2)->format('Y-m-d\TH:i'),
    ]))->assertSessionHasNoErrors();

    $this->actingAs($admin)->get(portal($tenant, 'admin'))
        ->assertInertia(fn ($page) => $page->where('stats.avg_response_days', fn ($days) => (float) $days === 4.0));
});

test('each role reaches only its own screens and data', function () {
    Notification::fake();
    [$tenant, $neiva, $yopal, $admin] = makeHealthCompany('permisos');
    $agente = $tenant->run(fn () => makeStaff('carla', sedes: [$neiva]));

    foreach ([$neiva, $yopal] as $sede) {
        $this->actingAs($admin)->post(portal($tenant, 'admin/pqrs'), internalSubmission([
            'sede_id' => $sede->id,
            'attachments' => [UploadedFile::fake()->create('carta.pdf', 10, 'application/pdf')],
        ]))->assertSessionHasNoErrors();
    }

    [$propia, $ajena] = $tenant->run(fn () => [
        Pqrs::where('sede_id', $neiva->id)->with('attachments')->sole(),
        Pqrs::where('sede_id', $yopal->id)->with('attachments')->sole(),
    ]);
    $file = fn (Pqrs $of, Pqrs $from, string $end = '') => "admin/pqrs/{$of->radicado}/adjuntos/{$from->attachments->first()->id}{$end}";

    $both = ['admin', 'admin/pqrs', 'admin/pqrs/registrar', 'admin/encuestas', 'admin/ayuda',
        "admin/pqrs/{$propia->radicado}", $file($propia, $propia), $file($propia, $propia, '/ver')];
    $adminOnly = ['admin/pqrs/exportar', 'admin/informes', 'admin/informes/fo-127', 'admin/encuestas/exportar', 'admin/encuestas/preguntas'];
    $otherSede = ["admin/pqrs/{$ajena->radicado}", $file($ajena, $ajena), $file($ajena, $ajena, '/ver')];

    foreach ([...$both, ...$adminOnly, ...$otherSede] as $path) {
        expect($this->actingAs($admin)->get(portal($tenant, $path))->getStatusCode())->toBe(200, "admin: {$path}");
    }
    foreach ($both as $path) {
        expect($this->actingAs($agente)->get(portal($tenant, $path))->getStatusCode())->toBe(200, "agente: {$path}");
    }
    foreach ($adminOnly as $path) {
        expect($this->actingAs($agente)->get(portal($tenant, $path))->getStatusCode())->toBe(403, "agente: {$path}");
    }
    // Lo de otra sede no existe para él, ni pidiendo su archivo con un radicado propio.
    foreach ([...$otherSede, $file($propia, $ajena)] as $path) {
        expect($this->actingAs($agente)->get(portal($tenant, $path))->getStatusCode())->toBe(404, "agente: {$path}");
    }

    $actions = [
        ['patch', 'estado', ['status' => 'cerrada', 'reason' => 'No corresponde.']],
        ['patch', 'asignacion', ['assigned_to' => $agente->id]],
        ['patch', 'sede', ['sede_id' => $neiva->id]],
        ['patch', 'tipo', ['type' => 'queja']],
        ['patch', 'tipificacion', []],
        ['post', 'actividades', ['type' => 'note', 'body' => 'Una nota ajena.']],
    ];
    foreach ($actions as [$method, $action, $data]) {
        $this->actingAs($agente)->{$method}(portal($tenant, "admin/pqrs/{$ajena->radicado}/{$action}"), $data)->assertNotFound();
    }

    // Tampoco registra ni filtra encuestas en una sede que no es suya.
    $this->actingAs($agente)->post(portal($tenant, 'admin/pqrs'), internalSubmission(['sede_id' => $yopal->id]))
        ->assertSessionHasErrors('sede_id');
    $this->actingAs($agente)->put(portal($tenant, 'admin/encuestas/preguntas'), [])->assertForbidden();

    auth()->logout();
    foreach ([...$both, ...$adminOnly] as $path) {
        $this->get(portal($tenant, $path))->assertRedirect(portal($tenant, 'admin/login'));
    }
});
