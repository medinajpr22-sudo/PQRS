<?php

namespace App\Support;

/**
 * Listas que usa la gestión de PQRSF de cada empresa (form_schema.catalogs).
 *
 * Las edita el super administrador (panel central → la empresa →
 * Formulario). Las de salud vienen como plantilla para cargarlas con un clic.
 * Los programas de atención son form_schema.services (ya existían).
 */
class Catalogs
{
    /** Listas simples (una opción por línea). */
    public const LISTS = ['complaint_areas', 'complaint_reasons', 'quality_attributes', 'eps'];

    public const MAX_ITEMS = 80;

    public const MAX_GROUPS = 12;

    /**
     * @return array{complaint_areas: list<string>, complaint_reasons: list<string>, claim_reasons: list<array{group: string, items: list<string>}>, quality_attributes: list<string>, eps: list<string>}
     */
    public static function empty(): array
    {
        return [
            'complaint_areas' => [],
            'complaint_reasons' => [],
            'claim_reasons' => [],
            'quality_attributes' => [],
            'eps' => [],
        ];
    }

    /**
     * Completa las llaves que falten y limpia lo guardado.
     *
     * @param  array<string, mixed>|null  $catalogs
     * @return array<string, mixed>
     */
    public static function normalize(?array $catalogs): array
    {
        $result = self::empty();

        foreach (self::LISTS as $key) {
            $result[$key] = self::cleanList($catalogs[$key] ?? []);
        }

        $result['claim_reasons'] = collect($catalogs['claim_reasons'] ?? [])
            ->filter(fn ($group) => is_array($group) && filled($group['group'] ?? null))
            ->map(fn (array $group) => [
                'group' => trim((string) $group['group']),
                'items' => self::cleanList($group['items'] ?? []),
            ])
            ->values()
            ->all();

        return $result;
    }

    /**
     * @return list<string>
     */
    public static function cleanList(mixed $items): array
    {
        return collect(is_array($items) ? $items : [])
            ->filter(fn ($item) => is_string($item) && trim($item) !== '')
            ->map(fn (string $item) => trim($item))
            ->unique(fn (string $item) => mb_strtolower($item))
            ->values()
            ->all();
    }

    /**
     * Plantilla para IPS renales: la configuración maestra PQRS-F (hojas
     * AREAS_QUEJA, MOTIVOS_QUEJA, MOTIVOS_RECLAMO, ATRIBUTOS_CALIDAD y EPS),
     * con los textos oficiales del formulario.
     *
     * Los motivos de reclamo se agrupan por su atributo de calidad: al elegir
     * el motivo, el atributo se llena solo (ver
     * PqrsRegistrationRules::qualityAttributeFor). Los atributos aplican solo
     * a los reclamos.
     *
     * @return array<string, mixed>
     */
    public static function healthTemplate(): array
    {
        return [
            'complaint_areas' => [
                'Recepción', 'Gerencia', 'Enfermería', 'Grupo de apoyo', 'Médicos',
                'Mantenimiento', 'Servicios generales', 'Orientadores', 'Farmacia',
                'Otros administrativos',
            ],
            'complaint_reasons' => [
                'Trato irrespetuoso y poco humanizado',
                'Información insuficiente o poco clara',
                'Falta de interés o colaboración durante la atención',
                'Demora o falta de respuesta oportuna por parte del funcionario',
            ],
            'claim_reasons' => [
                ['group' => 'Accesibilidad', 'items' => [
                    'Dificultad para acceder a procedimientos',
                    'Dificultad de contacto para obtener cita',
                    'Dificultad para trasladarse a reclamar los medicamentos',
                    'Dificultad para acceder a Bioimpedanciómetro',
                ]],
                ['group' => 'Oportunidad', 'items' => [
                    'Demora en procedimiento',
                    'Demora en asignación de cita',
                    'Demora por disponibilidad de máquina',
                    'Demora en ventanilla para la dispensación de medicamentos',
                    'Demora en la atención',
                ]],
                ['group' => 'Seguridad', 'items' => [
                    'Riesgo locativo baños sucios',
                    'Riesgo locativo áreas sucias',
                    'Riesgo locativo filtraciones',
                    'Riesgo locativo humedad',
                    'Riesgo locativo baños en mal estado',
                    'Fallas en el aire acondicionado',
                    'Sillas deterioradas',
                    'Incidente y/o evento adverso durante la atención',
                    'Incumplimiento de protocolos de seguridad',
                    'Inadecuado almacenamiento, transporte o disposición de residuos',
                    'Falta de elementos de protección personal',
                    'Fallas en máquinas de hemodiálisis',
                    'Fallas en otros equipos biomédicos',
                ]],
                ['group' => 'Continuidad', 'items' => [
                    'Rotación del personal asistencial',
                    'Falla del fluido eléctrico',
                    'Entrega incompleta de insumos o medicamentos',
                    'Medicamento no disponible para su dispensación',
                ]],
            ],
            'quality_attributes' => ['Accesibilidad', 'Oportunidad', 'Seguridad', 'Continuidad'],
            'eps' => self::healthInsurers(),
        ];
    }

    /**
     * EPS y aseguradores de Colombia (listado de aseguradores), las ARS de
     * República Dominicana (sede Santo Domingo) y «No refiere».
     *
     * @return list<string>
     */
    public static function healthInsurers(): array
    {
        return [
            // Colombia
            'AIC',
            'ALIANSALUD E.P.S',
            'ALLIANZ SEGURO DE VIDA S.A',
            'ANAS WAYUU EPS INDÍGENA',
            'ASMET SALUD',
            'CAJA DE COMPENSACIÓN FAMILIAR DEL ORIENTE COLOMBIANO - COMFAORIENTE',
            'CAJA DE PREVISION SOCIAL DE LA UNIVERSIDAD INDUSTRIAL DE SANTANDER',
            'CAJACOPI',
            'CAPITAL SALUD EPS S.A.S',
            'CAPRESOCA',
            'CLINICA PANAMERICANA',
            'COLMEDICA MEDICINA PREPAGADA',
            'COLPATRIA MEDICINA PREPAGADA',
            'COLSANITAS MEDICINA PREPAGADA',
            'COMFACHOCÓ',
            'COMFENALCO',
            'COMFENALCO VALLE E.P.S',
            'COMPAÑÍA DE SEGUROS BOLIVAR',
            'COMPAÑÍA SURAMERICANA DE SEGUROS DE VIDA',
            'COMPENSAR',
            'COOSALUD',
            'COSMITET',
            'DAVITA',
            'DAVITA S.A.S. - EJERCITO',
            'DAVITA S.A.S. - POLICIA',
            'DUSAKAWI',
            'ECOPETROL S.A',
            'EMCOSALUD',
            'EMPRESAS PÚBLICAS DE MEDELLÍN - DEPARTAMENTO MÉDICO, ANTIOQUIA, MEDELLÍN',
            'EMSSANAR',
            'EPS SURA Y MEDICINA PREPAGADA',
            'FAMISANAR',
            'FIDUPREVISORA',
            'FUERZAS ARMADAS',
            'HOSPITAL MILITAR CENTRAL - ARMADA',
            'HOSPITAL MILITAR CENTRAL - EJÉRCITO',
            'HOSPITAL MILITAR CENTRAL - HOMIC',
            'MALLAMAS',
            'MEDPLUS MEDICINA PREPAGADA S.A',
            'MUTUAL SER',
            'NUEVA EPS',
            'PARTICULARES',
            'PIJAOS SALUD',
            'PROMOTORA CLINICA ZONA FRANCA DE URABA',
            'SALUD TOTAL',
            'SANIDAD MILITAR - EJERCITO',
            'SANITAS',
            'SAVIA SALUD',
            'SERVICIO OCCIDENTAL DE SALUD SOS EPS',
            'SUMIMEDICAL',
            'UDEA',
            'UNISALUD',
            'UNIVERSIDAD DE ANTIOQUIA',
            'UNIVERSIDAD DEL CAUCA',
            'UNIVERSIDAD DEL VALLE',
            // República Dominicana (ARS)
            'SENASA CONTRIBUTIVO',
            'SENASA JUBILADOS Y PENSIONADOS',
            'SENASA SUBSIDIADO',
            'ARS HUMANO',
            'ARS RENACER',
            'ARS FUTURO',
            'ARS APS',
            'ARS MAPFRE SALUD',
            'ARS MONUMENTAL',
            'ARS GMA',
            'ARS ASEMAP',
            'ARS UNIVERSAL',
            'ARS YUNEN',
            'ARS UASD',
            'ARS RESERVAS',
            'ARS PRIMERA DE HUMANO',
            'NO REFIERE',
        ];
    }

    /**
     * Programas de atención de las IPS renales (form_schema.services), como
     * en la encuesta de satisfacción.
     *
     * @return list<string>
     */
    public static function healthPrograms(): array
    {
        return [
            'Hemodiálisis',
            'Diálisis peritoneal',
            'Consulta externa nefrología adultos',
            'Consulta externa nefrología pediátrica',
            'Consulta externa nefroprevención',
        ];
    }
}
