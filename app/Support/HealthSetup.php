<?php

namespace App\Support;

use App\Enums\PqrsType;
use App\Models\Sede;
use App\Models\SurveyResponse;
use App\Models\Tenant;
use App\Services\PqrsService;
use App\Services\SurveySettings;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Configuración maestra PQRS-F de las unidades renales (archivo
 * «CONFIGURACIÓN PQRS-F APLICACIÓN» y encuesta «ENCUESTA DE SATISFACCIÓN
 * DEL USUARIO»): sedes, plazos por tipo y por nivel de riesgo, catálogos
 * (áreas, motivos, atributos de calidad, EPS), programas y las preguntas de
 * la encuesta de satisfacción.
 *
 * La aplica el comando pqrs:configurar-salud. Se puede correr varias veces:
 * no duplica sedes (las reconoce por el nombre, sin importar mayúsculas,
 * tildes ni signos) y deja igual lo que ya está como en la matriz.
 */
class HealthSetup
{
    /**
     * Las sedes definitivas, con su país y su ciudad (archivo «LISTADO DE
     * SEDES», diciembre de 2026). Para cambiarlas en todos los servidores se
     * edita esta lista y se corre «pqrs:configurar-salud … --solo-sedes».
     *
     * @var list<array{0: string, 1: string, 2: string}>
     */
    public const SEDES = [
        // Región 1
        ['Apartadó', 'CO', 'Apartadó'],
        ['Apartadó Zona Franca', 'CO', 'Apartadó'],
        ['Bello', 'CO', 'Bello'],
        ['Envigado', 'CO', 'Envigado'],
        ['Itagüí', 'CO', 'Itagüí'],
        ['Junín', 'CO', 'Medellín'],
        ['Nefroprevención Medellín', 'CO', 'Medellín'],
        ['Medellín', 'CO', 'Medellín'],
        ['Rionegro', 'CO', 'Rionegro'],
        ['Rionegro Plaza', 'CO', 'Rionegro'],
        // Región 2
        ['Bogotá', 'CO', 'Bogotá'],
        ['Bogotá Cardio Infantil', 'CO', 'Bogotá'],
        ['Bogotá Hospital Militar', 'CO', 'Bogotá'],
        ['Instituto Nacional del Riñón', 'CO', 'Bogotá'],
        ['Bogotá La Calleja', 'CO', 'Bogotá'],
        ['Bogotá San Rafael', 'CO', 'Bogotá'],
        ['Universidad Nacional', 'CO', 'Bogotá'],
        ['Bogotá CSR', 'CO', 'Bogotá'],
        ['Bogotá CSR Calle 26', 'CO', 'Bogotá'],
        ['Clínica Chía', 'CO', 'Chía'],
        ['Soacha', 'CO', 'Soacha'],
        // Región 3
        ['Duitama', 'CO', 'Duitama'],
        ['Duitama Clínica', 'CO', 'Duitama'],
        ['Pasto', 'CO', 'Pasto'],
        ['Pasto Calle 12', 'CO', 'Pasto'],
        ['Sogamoso', 'CO', 'Sogamoso'],
        ['Tunja', 'CO', 'Tunja'],
        ['Tunja Maldonado', 'CO', 'Tunja'],
        ['Villavicencio', 'CO', 'Villavicencio'],
        ['Yopal', 'CO', 'Yopal'],
        // Región 4
        ['Armenia', 'CO', 'Armenia'],
        ['Armenia Calima', 'CO', 'Armenia'],
        ['Caldas', 'CO', 'Caldas'],
        ['Espinal', 'CO', 'Espinal'],
        ['Garzón', 'CO', 'Garzón'],
        ['Girardot', 'CO', 'Girardot'],
        ['Ibagué', 'CO', 'Ibagué'],
        ['Ibagué Tolima', 'CO', 'Ibagué'],
        ['Neiva', 'CO', 'Neiva'],
        ['Pereira', 'CO', 'Pereira'],
        ['Pereira Álamos', 'CO', 'Pereira'],
        ['Pitalito', 'CO', 'Pitalito'],
        // Región 5
        ['Barrancabermeja', 'CO', 'Barrancabermeja'],
        ['Barrancabermeja Calle 50', 'CO', 'Barrancabermeja'],
        ['Bucaramanga', 'CO', 'Bucaramanga'],
        ['Cúcuta', 'CO', 'Cúcuta'],
        ['Cúcuta Caobos', 'CO', 'Cúcuta'],
        ['Ocaña', 'CO', 'Ocaña'],
        ['Puerto Asís', 'CO', 'Puerto Asís'],
        ['San Gil', 'CO', 'San Gil'],
        ['Tumaco', 'CO', 'Tumaco'],
        // Región 6
        ['Buga', 'CO', 'Buga'],
        ['Sucursal Cali', 'CO', 'Cali'],
        ['Cali San Fernando', 'CO', 'Cali'],
        ['Tequendama', 'CO', 'Cali'],
        ['Cartago', 'CO', 'Cartago'],
        ['Palmira', 'CO', 'Palmira'],
        ['Popayán', 'CO', 'Popayán'],
        ['Popayán San José', 'CO', 'Popayán'],
        ['Tuluá', 'CO', 'Tuluá'],
        // Región 7
        ['Barranquilla', 'CO', 'Barranquilla'],
        ['Barranquilla Calle 47', 'CO', 'Barranquilla'],
        ['Cartagena', 'CO', 'Cartagena'],
        ['Caucasia', 'CO', 'Caucasia'],
        ['Lorica', 'CO', 'Lorica'],
        ['Montería', 'CO', 'Montería'],
        ['Montería Cra 11', 'CO', 'Montería'],
        ['Santa Marta', 'CO', 'Santa Marta'],
        ['Valledupar', 'CO', 'Valledupar'],
        ['Valledupar Santa Rita', 'CO', 'Valledupar'],
        // Región 8
        ['Santo Domingo', 'DO', 'Santo Domingo (Rep. Dominicana)'],
    ];

    /**
     * Nombre que tenía antes cada sede (hoja SEDES de la matriz PQRS-F) → el
     * del listado: se renombra la misma sede y conserva sus solicitudes. Ojo:
     * «APARTADO» era la de Zona Franca y «RTS Sucursal Apartadó», Apartadó.
     *
     * @var array<string, string>
     */
    public const OLD_NAMES = [
        'RTS Sucursal Apartadó' => 'Apartadó',
        'APARTADO' => 'Apartadó Zona Franca',
        'BELLO' => 'Bello',
        'ENVIGADO' => 'Envigado',
        'ITAGÜÍ' => 'Itagüí',
        'JUNÍN' => 'Junín',
        'MEDELLIN (NEFROPREVENCION)' => 'Nefroprevención Medellín',
        'RTS Sucursal Medellín' => 'Medellín',
        'RIONEGRO' => 'Rionegro',
        'RTS Sucursal Rionegro' => 'Rionegro Plaza',
        'BOGOTÁ' => 'Bogotá',
        'RTS Sucursal Cardioinfantil' => 'Bogotá Cardio Infantil',
        'RTS Sucursal Hospital Militar' => 'Bogotá Hospital Militar',
        'RTS Sucursal Instituto Nacional del Riñón' => 'Instituto Nacional del Riñón',
        'RTS Sucursal La Calleja' => 'Bogotá La Calleja',
        'RTS Sucursal San Rafael' => 'Bogotá San Rafael',
        'RTS Sucursal Universidad Nacional' => 'Universidad Nacional',
        'RTS Sucursal Bogotá CSR' => 'Bogotá CSR',
        'RTS Sucursal Clínica Chía' => 'Clínica Chía',
        'RTS Sucursal Soacha' => 'Soacha',
        'DUITAMA' => 'Duitama',
        'RTS Sucursal Duitama' => 'Duitama Clínica',
        'PASTO' => 'Pasto',
        'RTS Sucursal Pasto' => 'Pasto Calle 12',
        'RTS Sucursal Sogamoso' => 'Sogamoso',
        'TUNJA' => 'Tunja',
        'RTS Sucursal Tunja' => 'Tunja Maldonado',
        'RTS Sucursal Villavicencio' => 'Villavicencio',
        'YOPAL' => 'Yopal',
        'ARMENIA' => 'Armenia',
        'RTS Sucursal Armenia' => 'Armenia Calima',
        'RTS Sucursal Caldas' => 'Caldas',
        'ESPINAL' => 'Espinal',
        'GARZON' => 'Garzón',
        'RTS Sucursal Girardot' => 'Girardot',
        'IBAGUE' => 'Ibagué',
        'RTS Sucursal Tolima' => 'Ibagué Tolima',
        'NEIVA' => 'Neiva',
        'PEREIRA' => 'Pereira',
        'RTS Sucursal Pereira' => 'Pereira Álamos',
        'PITALITO' => 'Pitalito',
        'BARRANCABERMEJA' => 'Barrancabermeja',
        'RTS Sucursal Barrancabermeja' => 'Barrancabermeja Calle 50',
        'RTS Sucursal Bucaramanga' => 'Bucaramanga',
        'CÚCUTA' => 'Cúcuta',
        'RTS Sucursal Cúcuta' => 'Cúcuta Caobos',
        'RTS Sucursal Ocaña' => 'Ocaña',
        'PUERTO ASÍS' => 'Puerto Asís',
        'RTS Sucursal San Gil' => 'San Gil',
        'TUMACO' => 'Tumaco',
        'RTS Sucursal Buga' => 'Buga',
        'RTS Sucursal Cali' => 'Sucursal Cali',
        'RTS Sucursal San Fernando' => 'Cali San Fernando',
        'RTS Sucursal Tequendama' => 'Tequendama',
        'RTS Sucursal Cartago' => 'Cartago',
        'RTS Sucursal Palmira' => 'Palmira',
        'POPAYÁN' => 'Popayán',
        'RTS Sucursal San José de Popayán' => 'Popayán San José',
        'RTS Sucursal Tuluá' => 'Tuluá',
        'BARRANQUILLA' => 'Barranquilla',
        'RTS Sucursal Barranquilla' => 'Barranquilla Calle 47',
        'RTS Sucursal Cartagena' => 'Cartagena',
        'CAUCASIA' => 'Caucasia',
        'LORICA' => 'Lorica',
        'MONTERIA' => 'Montería',
        'RTS Sucursal Montería' => 'Montería Cra 11',
        'RTS Sucursal Santa Marta' => 'Santa Marta',
        'VALLEDUPAR' => 'Valledupar',
        'RTS Sucursal Valledupar' => 'Valledupar Santa Rita',
        'SANTO DOMINGO' => 'Santo Domingo',
    ];

    /**
     * Aplica toda la configuración a la empresa.
     *
     * @return array{sedes: array{created: list<string>, updated: list<string>, inactive: list<string>, others: list<string>, deleted: list<string>, deactivated: list<string>}, recalculated: int|null}
     */
    public static function apply(Tenant $tenant, bool $recalculate = false, bool $prune = false): array
    {
        $tenant->form_schema = TenantDefaults::mergeFormSchema(
            self::formSchema($tenant->resolvedFormSchema()),
            $tenant->portalLocale(),
        );
        $tenant->save();

        SurveySettings::save($tenant, self::survey($tenant->surveySettings()));

        return $tenant->run(fn () => [
            'sedes' => self::syncSedes($prune),
            'recalculated' => $recalculate ? app(PqrsService::class)->recalculateDeadlines($tenant) : null,
        ]);
    }

    /**
     * El formulario de la empresa con la matriz aplicada: niveles de riesgo
     * y datos del paciente activos, plazos por tipo y por nivel de riesgo,
     * catálogos y programas. El resto (tipos habilitados, textos, campos)
     * queda como estaba.
     *
     * @param  array<string, mixed>  $schema  Formulario resuelto
     * @return array<string, mixed>
     */
    public static function formSchema(array $schema): array
    {
        $schema['risk_levels'] = true;
        $schema['health_data'] = true;

        $schema['types'] = array_map(function (array $type) {
            $sla = PqrsType::tryFrom((string) ($type['key'] ?? ''))?->defaultSla();

            return $sla === null ? $type : [...$type, 'sla_days' => $sla['value'], 'sla_unit' => $sla['unit']];
        }, $schema['types'] ?? []);

        $schema['risk_sla'] = Sla::defaultRiskSla();
        $schema['catalogs'] = Catalogs::normalize(Catalogs::healthTemplate());
        $schema['services'] = Catalogs::healthPrograms();
        // El responsable se muestra como «Dirección · Sede Bello».
        $schema['assignee_label'] = 'Dirección';

        return $schema;
    }

    /**
     * La encuesta para guardar con SurveySettings::save: las preguntas base
     * con los textos y opciones del formulario institucional, seguidas de las
     * preguntas propias que ya tuviera la empresa. El título, la presentación,
     * el agradecimiento y si está activa quedan como estaban.
     *
     * @param  array<string, mixed>  $current  Encuesta guardada (SurveyDefaults::merge)
     * @return array<string, mixed>
     */
    public static function survey(array $current): array
    {
        $custom = array_values(array_filter(
            $current['questions'] ?? [],
            fn (array $q) => empty($q['builtin']),
        ));

        return [
            'enabled' => (bool) ($current['enabled'] ?? true),
            'title' => (string) ($current['title'] ?? ''),
            'intro' => (string) ($current['intro'] ?? ''),
            'thanks' => (string) ($current['thanks'] ?? ''),
            'questions' => [...self::surveyQuestions(), ...$custom],
        ];
    }

    /**
     * Preguntas de la encuesta institucional, en su orden. La sede, la EPS
     * y el programa ya los pide el formulario (salen de las sedes activas,
     * del catálogo de EPS y de los programas).
     *
     * @return list<array<string, mixed>>
     */
    public static function surveyQuestions(): array
    {
        $question = fn (string $key, string $label, array $extra = []) => [
            ...SurveyDefaults::builtin($key),
            'label' => $label,
            'required' => true,
            ...$extra,
        ];

        return [
            $question('experience', '¿Cómo califica su experiencia global respecto a los servicios de salud recibidos en la unidad renal?', [
                'options' => ['Muy buena', 'Buena', 'Regular', 'Mala', 'Muy mala'],
                'allow_na' => true,
                'na_label' => 'No responde',
            ]),
            $question('recommend', 'En caso de que un familiar o amigo necesitara algún servicio ofertado por nuestra institución, ¿usted le recomendaría nuestra institución?', [
                'options' => ['Definitivamente sí', 'Probablemente sí', 'Probablemente no', 'Definitivamente no'],
                'allow_na' => true,
                'na_label' => 'No responde',
            ]),
            $question('rights', '¿Se le dieron a conocer los derechos y deberes?'),
            $question('humanization', '¿Siente que Servimos con el Alma, que somos capaces de ponernos en su lugar para entender sus necesidades y asumirlas como propias?', [
                'options' => ['Siempre', 'Casi siempre', 'Usualmente no', 'Nunca'],
                'allow_na' => false,
            ]),
            $question('humanization_program', '¿Qué tan satisfecho está con el programa de humanización, como celebraciones especiales, cumpleaños, paciente del mes, semana de la música, semana de juegos y campañas institucionales?', [
                'help' => 'Para el caso de Nefroprevención, la pregunta se enfatizará en las actividades que apliquen para dicho programa, como la celebración de cumpleaños a pacientes.',
                'options' => ['Muy satisfecho', 'Satisfecho', 'Medianamente satisfecho', 'Insatisfecho'],
                'allow_na' => false,
            ]),
            $question('pharmacy', '¿Cómo califica la amabilidad y administración del servicio farmacéutico de la institución?', [
                'options' => ['Excelente', 'Bueno', 'Malo'],
                'allow_na' => true,
                'na_label' => 'No aplica',
            ]),
            $question('observations', 'Observaciones', [
                'help' => 'Si identifica una respuesta o situación fuera de nuestros estándares de atención que haya generado inconformidad en el usuario, registre el nombre del paciente y el motivo de la inconformidad, con el fin de facilitar su seguimiento y gestión. Si no se identifica ninguna situación de inconformidad, registre «Sin comentario» o, si corresponde, un comentario positivo sobre la atención.',
            ]),
        ];
    }

    /**
     * Deja las sedes como en la lista: crea las que falten y pone el nombre,
     * la ciudad y el país en las que ya existían (también con su nombre
     * anterior). Debe correr con la base de la empresa activa.
     *
     * Con $prune también quita las que no están en la lista: las borra si
     * nunca se usaron y desactiva las que tienen solicitudes o encuestas.
     *
     * @return array{created: list<string>, updated: list<string>, inactive: list<string>, others: list<string>, deleted: list<string>, deactivated: list<string>}
     */
    public static function syncSedes(bool $prune = false): array
    {
        return DB::connection((new Sede)->getConnectionName())->transaction(function () use ($prune) {
            /** @var Collection<int, Sede> $free */
            $free = Sede::query()->orderBy('id')->get()->keyBy('id');
            $matches = [];

            // De lo más seguro a lo menos: nombre exacto, nombre anterior
            // exacto y, al final, sin importar mayúsculas, tildes ni signos.
            // Cada vuelta termina con toda la lista antes de la siguiente
            // («APARTADO» y «Apartadó» son dos sedes distintas).
            $oldNames = [];
            foreach (self::OLD_NAMES as $old => $new) {
                $oldNames[$new][] = $old;
            }

            $rounds = [
                fn (Sede $s, string $name) => $s->name === $name,
                fn (Sede $s, string $name) => in_array($s->name, $oldNames[$name] ?? [], true),
                fn (Sede $s, string $name) => self::sedeKey($s->name) === self::sedeKey($name),
                fn (Sede $s, string $name) => in_array(self::sedeKey($s->name), array_map(self::sedeKey(...), $oldNames[$name] ?? []), true),
            ];

            foreach ($rounds as $matchesName) {
                foreach (self::SEDES as [$name]) {
                    $sede = isset($matches[$name]) ? null : $free->first(fn (Sede $s) => $matchesName($s, $name));

                    if ($sede !== null) {
                        $matches[$name] = $sede;
                        $free->forget($sede->id);
                    }
                }
            }

            $report = ['created' => [], 'updated' => [], 'inactive' => [], 'others' => [], 'deleted' => [], 'deactivated' => []];

            foreach (self::SEDES as [$name, $country, $city]) {
                $sede = $matches[$name] ?? null;

                if ($sede === null) {
                    Sede::create(['name' => $name, 'city' => $city, 'country' => $country, 'is_active' => true]);
                    $report['created'][] = $name;

                    continue;
                }

                $sede->fill(['name' => $name, 'city' => $city, 'country' => $country]);

                if ($sede->isDirty()) {
                    $sede->save();
                    $report['updated'][] = $name;
                }

                if (! $sede->is_active) {
                    $report['inactive'][] = $name;
                }
            }

            foreach ($free as $sede) {
                if (! $prune) {
                    $report['others'][] = $sede->name;
                } elseif ($sede->pqrs()->exists() || SurveyResponse::query()->where('sede_id', $sede->id)->exists()) {
                    $sede->update(['is_active' => false]);
                    $report['deactivated'][] = $sede->name;
                } else {
                    $sede->delete();
                    $report['deleted'][] = $sede->name;
                }
            }

            return $report;
        });
    }

    /**
     * Llave para reconocer una sede: sin tildes, mayúsculas ni signos
     * («Medellín (Nefroprevención)» = «MEDELLIN NEFROPREVENCION»).
     */
    public static function sedeKey(string $name): string
    {
        return trim((string) preg_replace('/[^a-z0-9]+/', ' ', Str::lower(Str::ascii($name))));
    }
}
