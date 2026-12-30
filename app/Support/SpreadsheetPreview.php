<?php

namespace App\Support;

use DateInterval;
use DateTimeInterface;
use OpenSpout\Reader\XLSX\Reader;
use Throwable;

/**
 * Primeras filas de cada hoja de un Excel, solo como texto, para verlo en el
 * panel sin descargarlo.
 */
final class SpreadsheetPreview
{
    public const MAX_SHEETS = 5;

    public const MAX_ROWS = 100;

    public const MAX_COLUMNS = 25;

    /**
     * @return list<array{name: string, rows: list<list<string>>, truncated: bool}>
     */
    public static function read(string $path): array
    {
        $reader = new Reader;
        $sheets = [];

        try {
            $reader->open($path);

            foreach ($reader->getSheetIterator() as $sheet) {
                $rows = [];
                $truncated = false;

                foreach ($sheet->getRowIterator() as $row) {
                    if (count($rows) >= self::MAX_ROWS) {
                        $truncated = true;
                        break;
                    }

                    $cells = $row->toArray();
                    $truncated = $truncated || count($cells) > self::MAX_COLUMNS;
                    $rows[] = array_map(self::text(...), array_values(array_slice($cells, 0, self::MAX_COLUMNS)));
                }

                $sheets[] = ['name' => $sheet->getName(), 'rows' => $rows, 'truncated' => $truncated];

                if (count($sheets) >= self::MAX_SHEETS) {
                    break;
                }
            }
        } catch (Throwable $e) {
            // Dañado o con clave: el panel ofrece descargarlo.
            report($e);
            abort(422, 'No se pudo leer el archivo.');
        } finally {
            $reader->close();
        }

        return $sheets;
    }

    private static function text(mixed $value): string
    {
        return mb_substr(match (true) {
            $value instanceof DateTimeInterface => $value->format($value->format('H:i:s') === '00:00:00' ? 'Y-m-d' : 'Y-m-d H:i'),
            $value instanceof DateInterval => $value->format('%H:%I:%S'),
            is_bool($value) => $value ? 'Sí' : 'No',
            is_scalar($value) => (string) $value,
            default => '',
        }, 0, 500);
    }
}
