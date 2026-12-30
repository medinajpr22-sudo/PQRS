<?php

use App\Models\Sede;
use App\Models\SurveyResponse;
use App\Models\Tenant;
use App\Models\User;
use App\Support\SurveyDefaults;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\File;
use Inertia\Testing\AssertableInertia as Assert;
use OpenSpout\Reader\XLSX\Reader;

/*
|--------------------------------------------------------------------------
| Encuesta de satisfacción con escalas con textos
|--------------------------------------------------------------------------
|
| El formato institucional («Encuesta de satisfacción del usuario») usa
| opciones con texto: «Definitivamente sí… », «Siempre, Casi siempre…»,
| «Excelente, Bueno, Malo, No aplica». Las ayudas (makeCompany, makeSede,
| portal…) están en MultiTenantPqrsTest.php.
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

const ENC_OBSERVATIONS_HELP = 'Si identifica una respuesta o situación fuera de nuestros estándares de atención que haya generado inconformidad en el usuario, registre el nombre del paciente y el motivo de la inconformidad, con el fin de facilitar su seguimiento y gestión. Si no se identifica ninguna situación de inconformidad, registre «Sin comentario» o, si corresponde, un comentario positivo sobre la atención.';

/**
 * Empresa de salud con una sede, sus EPS y programas.
 *
 * @return array{0: Tenant, 1: Sede, 2: User}
 */
function encCompany(string $id): array
{
    $tenant = makeCompany($id, [
        'services' => ['Hemodiálisis', 'Diálisis peritoneal'],
        'catalogs' => ['eps' => ['NUEVA EPS', 'SANITAS']],
    ]);

    [$sede, $admin] = $tenant->run(fn () => [makeSede('Neiva'), User::first()]);

    return [$tenant, $sede, $admin];
}

/**
 * Preguntas base con las opciones del formato institucional.
 *
 * @param  array<string, array<string, mixed>>  $overrides
 * @return list<array<string, mixed>>
 */
function encInstitutionalQuestions(Tenant $tenant, array $overrides = []): array
{
    $presets = [
        'experience' => [
            'label' => '¿Cómo califica su experiencia global respecto a los servicios de salud recibidos en la unidad renal?',
            'options' => ['Muy buena', 'Buena', 'Regular', 'Mala', 'Muy mala'],
            'allow_na' => true,
            'na_label' => 'No responde',
        ],
        'recommend' => [
            'label' => 'En caso que un familiar o amigo necesitara algún servicio ofertado por nuestra institución, ¿usted le recomendaría nuestra institución?',
            'help' => '',
            'options' => ['Definitivamente sí', 'Probablemente sí', 'Probablemente no', 'Definitivamente no'],
            'allow_na' => true,
            'na_label' => 'No responde',
        ],
        'humanization' => [
            'options' => ['Siempre', 'Casi siempre', 'Usualmente no', 'Nunca'],
        ],
        'humanization_program' => [
            'help' => 'Para el caso de Nefroprevención, la pregunta se enfatizará en las actividades que apliquen para dicho programa, como celebración de cumpleaños a pacientes.',
            'options' => ['Muy satisfecho', 'Satisfecho', 'Medianamente satisfecho', 'Insatisfecho'],
        ],
        'pharmacy' => [
            'options' => ['Excelente', 'Bueno', 'Malo'],
            'allow_na' => true,
            'na_label' => 'No aplica',
        ],
        'observations' => [
            'label' => 'Observaciones',
            'help' => ENC_OBSERVATIONS_HELP,
            'required' => true,
        ],
    ];

    return array_map(
        fn (array $q) => [...$q, ...($presets[$q['key']] ?? []), ...($overrides[$q['key']] ?? [])],
        $tenant->fresh()->resolvedSurvey()['questions'],
    );
}

/**
 * Guarda la encuesta desde el panel de la empresa.
 *
 * @param  list<array<string, mixed>>  $questions
 */
function encSaveSurvey(Tenant $tenant, User $admin, array $questions)
{
    return test()->actingAs($admin)->put(portal($tenant, 'admin/encuestas/preguntas'), [
        'enabled' => true,
        'title' => 'Encuesta de satisfacción del usuario',
        'intro' => '',
        'thanks' => '',
        'questions' => $questions,
    ]);
}

/**
 * @param  array<string, mixed>  $answers
 * @return array<string, mixed>
 */
function encAnswers(int $sedeId, array $answers = []): array
{
    return [
        'sede_id' => $sedeId,
        'eps' => 'NUEVA EPS',
        'program' => 'Hemodiálisis',
        'answers' => array_merge([
            'experience' => 4,
            'recommend' => 8,
            'rights' => true,
            'humanization' => 2,
            'humanization_program' => 5,
            'pharmacy' => 'na',
            'observations' => 'Sin comentario',
        ], $answers),
    ];
}

test('a labeled scale maps each option onto the usual scale values', function () {
    expect(SurveyDefaults::scaleValues('rating', 4))->toBe([5, 4, 2, 1])
        ->and(SurveyDefaults::scaleValues('rating', 3))->toBe([5, 3, 1])
        ->and(SurveyDefaults::scaleValues('nps', 4))->toBe([10, 8, 3, 0])
        ->and(SurveyDefaults::scaleValues('nps', 6))->toBe([])
        ->and(SurveyDefaults::scale(['type' => 'nps', 'options' => ['Sí', 'No']]))
        ->toBe([['value' => 10, 'label' => 'Sí'], ['value' => 0, 'label' => 'No']])
        // Sin textos (o con textos que no alcanzan) es la escala normal.
        ->and(SurveyDefaults::scale(['type' => 'rating', 'options' => []]))->toBe([])
        ->and(SurveyDefaults::scale(['type' => 'choice', 'options' => ['A', 'B']]))->toBe([]);

    $merged = collect(SurveyDefaults::merge(['questions' => [
        ['key' => 'humanization', 'options' => ['Solo una']],
        ['key' => 'pharmacy', 'options' => ['Excelente', '', ' Bueno ', 'Malo'], 'na_label' => ' No aplica '],
        // «No aplica» solo en escalas.
        ['key' => 'rights', 'allow_na' => true],
    ]])['questions'])->keyBy('key');

    expect($merged['humanization']['options'])->toBe([])
        ->and($merged['pharmacy']['options'])->toBe(['Excelente', 'Bueno', 'Malo'])
        ->and($merged['pharmacy']['na_label'])->toBe('No aplica')
        ->and($merged['rights']['allow_na'])->toBeFalse()
        ->and($merged['experience']['na_label'])->toBe('');
});

test('patients answer the survey with the institutional answer options', function () {
    [$tenant, $sede, $admin] = encCompany('encescala');

    encSaveSurvey($tenant, $admin, encInstitutionalQuestions($tenant))->assertSessionHasNoErrors();

    $this->app['auth']->forgetGuards();
    $this->get(portal($tenant, 'encuesta'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('tenant/portal/survey')
            ->where('survey.questions.0.key', 'experience')
            ->where('survey.questions.0.scale.0', ['value' => 5, 'label' => 'Muy buena'])
            ->where('survey.questions.0.na_label', 'No responde')
            ->where('survey.questions.1.scale', [
                ['value' => 10, 'label' => 'Definitivamente sí'],
                ['value' => 8, 'label' => 'Probablemente sí'],
                ['value' => 3, 'label' => 'Probablemente no'],
                ['value' => 0, 'label' => 'Definitivamente no'],
            ])
            // La ayuda por defecto («0 = nada probable…») no aplica con textos.
            ->where('survey.questions.1.help', '')
            ->where('survey.questions.3.scale.2', ['value' => 2, 'label' => 'Usualmente no'])
            ->where('survey.questions.5.scale', [
                ['value' => 5, 'label' => 'Excelente'],
                ['value' => 3, 'label' => 'Bueno'],
                ['value' => 1, 'label' => 'Malo'],
            ])
            ->where('survey.questions.6.help', ENC_OBSERVATIONS_HELP)
            ->where('survey.questions.6.required', true)
            // Sí / No y texto no tienen escala.
            ->where('survey.questions.2.scale', []));

    $this->post(portal($tenant, 'encuesta'), encAnswers($sede->id))
        ->assertSessionHasNoErrors()
        ->assertRedirect(portal($tenant, 'encuesta/gracias'));

    $saved = $tenant->run(fn () => SurveyResponse::sole());
    expect($saved->experience)->toBe(4)
        ->and($saved->recommend)->toBe(8)
        ->and($saved->humanization)->toBe(2)
        ->and($saved->humanization_program)->toBe(5)
        ->and($saved->pharmacy)->toBeNull()
        ->and($saved->pharmacy_na)->toBeTrue()
        ->and($saved->answers)->toBeNull();

    // Solo valen los valores de cada escala; la observación es obligatoria.
    $this->post(portal($tenant, 'encuesta'), encAnswers($sede->id, [
        'humanization' => 3,
        'recommend' => 9,
        'pharmacy' => 4,
        'observations' => null,
    ]))->assertSessionHasErrors(['answers.humanization', 'answers.recommend', 'answers.pharmacy', 'answers.observations']);
    // «Sí / No» no admite «No aplica».
    $this->post(portal($tenant, 'encuesta'), encAnswers($sede->id, ['rights' => 'na']))
        ->assertSessionHasErrors('answers.rights');

    // «No responde» en la experiencia y la recomendación queda sin valor.
    $this->post(portal($tenant, 'encuesta'), encAnswers($sede->id, [
        'experience' => 'na',
        'recommend' => 'na',
        'pharmacy' => 1,
    ]))->assertSessionHasNoErrors();

    $last = $tenant->run(fn () => SurveyResponse::latest('id')->first());
    expect($last->experience)->toBeNull()
        ->and($last->recommend)->toBeNull()
        ->and($last->pharmacy)->toBe(1)
        ->and($last->pharmacy_na)->toBeFalse();
});

test('the survey editor validates the scale texts', function () {
    [$tenant, , $admin] = encCompany('enceditor');
    $index = fn (array $questions, string $key) => collect($questions)->search(fn ($q) => $q['key'] === $key);

    $one = encInstitutionalQuestions($tenant, ['humanization' => ['options' => ['Siempre']]]);
    encSaveSurvey($tenant, $admin, $one)
        ->assertSessionHasErrors("questions.{$index($one, 'humanization')}.options");

    $six = encInstitutionalQuestions($tenant, ['recommend' => ['options' => ['1', '2', '3', '4', '5', '6']]]);
    encSaveSurvey($tenant, $admin, $six)
        ->assertSessionHasErrors("questions.{$index($six, 'recommend')}.options");

    $longNa = encInstitutionalQuestions($tenant, ['pharmacy' => ['na_label' => str_repeat('x', 41)]]);
    encSaveSurvey($tenant, $admin, $longNa)
        ->assertSessionHasErrors("questions.{$index($longNa, 'pharmacy')}.na_label");

    $longHelp = encInstitutionalQuestions($tenant, ['observations' => ['help' => str_repeat('x', 601)]]);
    encSaveSurvey($tenant, $admin, $longHelp)
        ->assertSessionHasErrors("questions.{$index($longHelp, 'observations')}.help");

    // Una pregunta propia de escala también puede llevar textos.
    $custom = [...encInstitutionalQuestions($tenant), [
        'key' => 'q_trato001', 'type' => 'rating', 'label' => '¿Cómo lo trató el personal de enfermería?',
        'help' => '', 'required' => true, 'enabled' => true, 'allow_na' => false, 'na_label' => '',
        'options' => ['Excelente', 'Bueno', 'Regular', 'Malo'],
    ]];
    encSaveSurvey($tenant, $admin, $custom)->assertSessionHasNoErrors();

    $survey = $tenant->fresh()->resolvedSurvey();
    $byKey = collect($survey['questions'])->keyBy('key');
    expect($byKey['q_trato001']['options'])->toBe(['Excelente', 'Bueno', 'Regular', 'Malo'])
        ->and($byKey['pharmacy']['na_label'])->toBe('No aplica')
        ->and($byKey['observations']['help'])->toBe(ENC_OBSERVATIONS_HELP);

    // Volver a la escala normal: sin textos.
    $classic = encInstitutionalQuestions($tenant, ['humanization' => ['options' => []]]);
    encSaveSurvey($tenant, $admin, $classic)->assertSessionHasNoErrors();
    expect(collect($tenant->fresh()->resolvedSurvey()['questions'])->firstWhere('key', 'humanization')['options'])->toBe([]);
});

test('the dashboard and the excel use the scale texts', function () {
    $this->travelTo(Carbon::parse('2026-12-10 09:00:00'));
    [$tenant, $sede, $admin] = encCompany('enctablero');

    $questions = [...encInstitutionalQuestions($tenant), [
        'key' => 'q_trato001', 'type' => 'nps', 'label' => '¿Volvería a la unidad?',
        'help' => '', 'required' => false, 'enabled' => true, 'allow_na' => true, 'na_label' => 'No sabe',
        'options' => ['Sí', 'Tal vez', 'No'],
    ]];
    encSaveSurvey($tenant, $admin, $questions)->assertSessionHasNoErrors();
    $this->app['auth']->forgetGuards();

    foreach ([
        ['recommend' => 10, 'humanization' => 5, 'q_trato001' => 10],
        ['recommend' => 8, 'humanization' => 4, 'q_trato001' => 5],
        ['recommend' => 3, 'humanization' => 4, 'experience' => 2, 'pharmacy' => 3, 'q_trato001' => 'na'],
    ] as $answers) {
        $this->post(portal($tenant, 'encuesta'), encAnswers($sede->id, $answers))->assertSessionHasNoErrors();
    }

    expect($tenant->run(fn () => SurveyResponse::latest('id')->first()->answers))->toBe(['q_trato001' => 'na']);

    $this->actingAs($admin)->get(portal($tenant, 'admin/encuestas'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('tenant/admin/surveys/index')
            ->where('kpis.total', 3)
            // «Definitivamente sí» y «Probablemente sí»: 2 de 3.
            ->where('kpis.would_recommend', 66.7)
            // Promotor 1 − detractor 1.
            ->where('kpis.nps', 0)
            ->where('distribution.1', ['value' => 4, 'count' => 2, 'label' => 'Buena'])
            ->where('scales.0.key', 'recommend')
            ->where('scales.0.options.1', ['label' => 'Probablemente sí', 'value' => 1])
            ->where('scales.1.key', 'humanization')
            ->where('scales.1.options', [
                ['label' => 'Siempre', 'value' => 1],
                ['label' => 'Casi siempre', 'value' => 2],
                ['label' => 'Usualmente no', 'value' => 0],
                ['label' => 'Nunca', 'value' => 0],
            ])
            // Farmacia también cuenta «No aplica».
            ->where('scales.3.key', 'pharmacy')
            ->where('scales.3.options.3', ['label' => 'No aplica', 'value' => 2])
            ->where('custom.0.options', [
                ['label' => 'Sí', 'value' => 1],
                ['label' => 'Tal vez', 'value' => 1],
                ['label' => 'No', 'value' => 0],
            ]));

    $response = $this->actingAs($admin)->get(portal($tenant, 'admin/encuestas/exportar'));
    $response->assertOk();

    $reader = new Reader;
    $reader->open($response->baseResponse->getFile()->getPathname());
    $rows = [];
    foreach ($reader->getSheetIterator() as $sheet) {
        foreach ($sheet->getRowIterator() as $row) {
            $rows[] = $row->toArray();
        }
    }
    $reader->close();
    @unlink($response->baseResponse->getFile()->getPathname());

    $cells = collect($rows)->flatten();
    expect($rows)->toHaveCount(4)
        // Con textos, el encabezado no dice «(0 a 10)».
        ->and(collect($rows[0])->contains(fn ($h) => is_string($h) && str_contains($h, '(0 a 10)')))->toBeFalse()
        ->and($cells->containsStrict('Probablemente sí'))->toBeTrue()
        ->and($cells->containsStrict('Casi siempre'))->toBeTrue()
        ->and($cells->containsStrict('Mala'))->toBeTrue()
        ->and($cells->containsStrict('No aplica'))->toBeTrue()
        ->and($cells->containsStrict('No sabe'))->toBeTrue();
});

test('classic scales can offer not applicable without breaking the numeric columns', function () {
    [$tenant, $sede, $admin] = encCompany('encclasica');

    $questions = array_map(fn (array $q) => match ($q['key']) {
        'experience', 'recommend' => [...$q, 'allow_na' => true, 'na_label' => 'No responde'],
        default => $q,
    }, $tenant->fresh()->resolvedSurvey()['questions']);
    encSaveSurvey($tenant, $admin, $questions)->assertSessionHasNoErrors();
    $this->app['auth']->forgetGuards();

    $this->get(portal($tenant, 'encuesta'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('survey.questions.0.scale', [])
            ->where('survey.questions.1.allow_na', true)
            // Sin textos, la recomendación conserva su ayuda del 0 al 10.
            ->where('survey.questions.1.help', fn (string $help) => $help !== ''));

    $answers = ['experience' => 'na', 'recommend' => 'na', 'humanization' => 4, 'humanization_program' => 3, 'pharmacy' => 4];
    $this->post(portal($tenant, 'encuesta'), encAnswers($sede->id, $answers))->assertSessionHasNoErrors();
    $this->post(portal($tenant, 'encuesta'), encAnswers($sede->id, [...$answers, 'experience' => 3, 'recommend' => 9]))
        ->assertSessionHasNoErrors();
    $this->post(portal($tenant, 'encuesta'), encAnswers($sede->id, [...$answers, 'recommend' => 11]))
        ->assertSessionHasErrors('answers.recommend');

    [$first, $second] = $tenant->run(fn () => SurveyResponse::orderBy('id')->get()->all());
    expect($first->experience)->toBeNull()
        ->and($first->recommend)->toBeNull()
        ->and($second->experience)->toBe(3)
        ->and($second->recommend)->toBe(9);
});
