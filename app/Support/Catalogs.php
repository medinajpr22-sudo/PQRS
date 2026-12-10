<?php

namespace App\Support;

/**
 * Listas que usa la gestión de PQRSF de cada empresa (form_schema.catalogs).
 *
 * Cada empresa las edita (panel central → Formulario, o su propio panel →
 * Catálogos). Las de salud vienen como plantilla para cargarlas con un clic.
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
     * Plantilla para IPS (formato FO-127 de gestión de PQRS-F).
     *
     * @return array<string, mixed>
     */
    public static function healthTemplate(): array
    {
        return [
            'complaint_areas' => [
                'Recepción', 'Gerencia', 'Enfermería', 'Grupo de apoyo', 'Médicos',
                'Mantenimiento', 'Servicios generales', 'Orientadores', 'Farmacia',
            ],
            'complaint_reasons' => [
                'Trato irrespetuoso y poco humanizado',
                'Información insuficiente o poco clara',
                'Falta de interés o colaboración durante la atención',
                'Demora o falta de respuesta oportuna por parte del funcionario',
            ],
            'claim_reasons' => [
                ['group' => 'Acceso / Citas', 'items' => [
                    'Dificultad para acceder a procedimientos',
                    'Dificultad de contacto para obtener cita',
                    'Dificultad para trasladarse a reclamar medicamentos',
                    'Dificultad para acceder a bioimpedanciómetro',
                ]],
                ['group' => 'Demoras', 'items' => [
                    'Demora en procedimiento',
                    'Demora en asignación de cita',
                    'Demora por disponibilidad de máquina',
                    'Demora en ventanilla para dispensación de medicamentos',
                    'Demora en la atención',
                ]],
                ['group' => 'Infraestructura / Riesgo locativo', 'items' => [
                    'Baños sucios', 'Áreas sucias', 'Filtraciones', 'Humedad', 'Baños en mal estado',
                    'Fallas en aire acondicionado', 'Sillas deterioradas', 'Falla del fluido eléctrico',
                ]],
                ['group' => 'Seguridad / Biomédica / Insumos', 'items' => [
                    'Incidente y/o evento adverso durante la atención',
                    'Incumplimiento de protocolos de seguridad',
                    'Inadecuado almacenamiento o disposición de residuos',
                    'Falta de elementos de protección personal (EPP)',
                    'Fallas en máquinas de hemodiálisis',
                    'Fallas en otros equipos biomédicos',
                    'Rotación del personal asistencial',
                    'Entrega incompleta de insumos o medicamentos',
                    'Medicamento no disponible para dispensación',
                ]],
            ],
            'quality_attributes' => ['Accesibilidad', 'Oportunidad', 'Seguridad', 'Pertinencia', 'Continuidad'],
            // Lista de partida: revísala contra el listado vigente de la Supersalud.
            'eps' => [
                'Aliansalud', 'Anas Wayuu', 'Asmet Salud', 'Cajacopi Atlántico', 'Capital Salud',
                'Capresoca', 'Comfachocó', 'Comfaoriente', 'Comfenalco Valle', 'Compensar',
                'Coosalud', 'Dusakawi', 'EPS Familiar de Colombia', 'Emssanar', 'Famisanar',
                'Mallamas', 'Mutual Ser', 'Nueva EPS', 'Pijaos Salud', 'Salud Bolívar',
                'Salud Total', 'Sanitas', 'Savia Salud', 'SOS (Servicio Occidental de Salud)', 'Sura',
                'Régimen especial o de excepción', 'Particular', 'No refiere',
            ],
        ];
    }

    /**
     * Programas de atención sugeridos para IPS renales (form_schema.services).
     *
     * @return list<string>
     */
    public static function healthPrograms(): array
    {
        return ['Hemodiálisis', 'Diálisis peritoneal', 'Nefroprevención', 'Consulta externa'];
    }
}
