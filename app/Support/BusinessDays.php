<?php

namespace App\Support;

use Carbon\CarbonImmutable;
use DateTimeInterface;

/**
 * Cálculo de días hábiles: lunes a viernes, sin los festivos del país de la
 * sede. Colombia (por defecto): festivos calculados automáticamente más los
 * días extra de config('pqrs.holidays'). Otros países (p. ej. la sede de
 * Santo Domingo, República Dominicana): la lista de
 * config('pqrs.holidays_by_country').
 */
class BusinessDays
{
    public const DEFAULT_COUNTRY = 'CO';

    /**
     * Fecha de vencimiento: $days días hábiles contados desde el día siguiente
     * a $from (art. 14 Ley 1755 de 2015). Vence al final de ese día.
     */
    public static function add(DateTimeInterface $from, int $days, ?string $country = null): CarbonImmutable
    {
        $date = CarbonImmutable::instance($from);

        while ($days > 0) {
            $date = $date->addDay();

            if (self::isBusinessDay($date, $country)) {
                $days--;
            }
        }

        return $date->endOfDay();
    }

    public static function isBusinessDay(DateTimeInterface $date, ?string $country = null): bool
    {
        $date = CarbonImmutable::instance($date);

        return ! $date->isWeekend()
            && ! in_array($date->toDateString(), self::holidays($date->year, $country), true);
    }

    /**
     * @return list<string> Fechas en formato Y-m-d
     */
    public static function holidays(int $year, ?string $country = null): array
    {
        $country = strtoupper($country ?: self::DEFAULT_COUNTRY);

        if ($country !== self::DEFAULT_COUNTRY) {
            return array_values(array_filter(
                (array) config("pqrs.holidays_by_country.{$country}", []),
                fn ($day) => is_string($day) && str_starts_with($day, "{$year}-"),
            ));
        }

        $national = config('pqrs.colombian_holidays', true) ? ColombianHolidays::forYear($year) : [];

        return [...$national, ...config('pqrs.holidays', [])];
    }
}
