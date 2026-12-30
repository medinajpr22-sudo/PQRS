<?php

namespace App\Enums;

use App\Support\Sla;

/**
 * Tipos de solicitud soportados. Cada empresa decide cuáles habilita,
 * cómo se llaman en su portal y su tiempo de respuesta (ver App\Support\Sla).
 *
 * El orden de los casos es el orden en que se muestran.
 */
enum PqrsType: string
{
    case Peticion = 'peticion';
    case DerechoPeticion = 'derecho_peticion';
    case Queja = 'queja';
    case Reclamo = 'reclamo';
    case Sugerencia = 'sugerencia';
    case Felicitacion = 'felicitacion';
    case Denuncia = 'denuncia';
    case Tutela = 'tutela';

    public function label(): string
    {
        return match ($this) {
            self::Peticion => 'Petición',
            self::DerechoPeticion => 'Derecho de petición',
            self::Queja => 'Queja',
            self::Reclamo => 'Reclamo',
            self::Sugerencia => 'Sugerencia',
            self::Felicitacion => 'Felicitación',
            self::Denuncia => 'Denuncia',
            self::Tutela => 'Tutela',
        };
    }

    /**
     * Definición que ve el ciudadano en el portal (cada empresa puede
     * cambiarla en su formulario). Las empresas de salud suelen decir
     * «…con la prestación del servicio de salud» en el reclamo.
     */
    public function description(): string
    {
        return match ($this) {
            self::DerechoPeticion => 'Solicitud formal que invoca el artículo 23 de la Constitución para obtener una respuesta de fondo dentro del término legal.',
            self::Tutela => 'Acción de tutela notificada a la entidad por un juez, para la protección de un derecho fundamental.',
            self::Peticion => 'Mediante la cual una persona, por motivos de interés general o particular, solicita la intervención de la entidad para la resolución de una situación, la prestación de un servicio, la información o el requerimiento de copia de documentos, entre otros.',
            self::Queja => 'Manifestación de una persona, a través de la cual expresa inconformidad con el actuar de un funcionario de la entidad.',
            self::Reclamo => 'Los usuarios dan a conocer su insatisfacción con la prestación de un servicio o la entrega de un producto de la entidad.',
            self::Sugerencia => 'Recomendación o propuesta que se formula para el mejoramiento de la prestación de los servicios a cargo de la entidad.',
            self::Felicitacion => 'Opiniones o palabras que enaltecen una labor realizada, un servicio o una persona en particular.',
            self::Denuncia => 'Reporte de conductas irregulares o posibles actos de corrupción.',
        };
    }

    /**
     * Plazo por defecto (matriz de tiempos de respuesta de la configuración
     * maestra PQRS-F): derecho de petición 15 días hábiles, petición 10,
     * queja, sugerencia y felicitación 5, y reclamo 72 horas (el de riesgo
     * simple; con niveles de riesgo cada nivel tiene el suyo, ver
     * Sla::defaultRiskSla). La tutela usa el término del formato FO-127.
     *
     * @return array{value: int, unit: string}
     */
    public function defaultSla(): array
    {
        return match ($this) {
            self::DerechoPeticion => ['value' => 15, 'unit' => Sla::BUSINESS_DAYS],
            self::Peticion, self::Tutela => ['value' => 10, 'unit' => Sla::BUSINESS_DAYS],
            self::Queja, self::Sugerencia, self::Felicitacion => ['value' => 5, 'unit' => Sla::BUSINESS_DAYS],
            self::Reclamo => ['value' => 72, 'unit' => Sla::HOURS],
            self::Denuncia => ['value' => 15, 'unit' => Sla::BUSINESS_DAYS],
        };
    }

    /**
     * Tipos que llegan solo por otros medios y no se muestran en el portal
     * mientras la empresa no los active.
     */
    public function enabledByDefault(): bool
    {
        return ! in_array($this, [self::Denuncia, self::DerechoPeticion, self::Tutela], true);
    }

    /**
     * Tipos retirados: ya no se ofrecen en ningún formulario ni en la
     * configuración de las empresas. El caso sigue existiendo solo para
     * mostrar e informar las solicitudes antiguas que lo tengan.
     */
    public function isRetired(): bool
    {
        return $this === self::Denuncia;
    }

    /**
     * Tipos vigentes, en su orden.
     *
     * @return list<self>
     */
    public static function active(): array
    {
        return array_values(array_filter(self::cases(), fn (self $t) => ! $t->isRetired()));
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(fn (self $t) => $t->value, self::cases());
    }

    /**
     * Valores de los tipos vigentes (los que se pueden configurar y radicar).
     *
     * @return list<string>
     */
    public static function activeValues(): array
    {
        return array_map(fn (self $t) => $t->value, self::active());
    }
}
