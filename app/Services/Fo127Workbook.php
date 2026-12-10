<?php

namespace App\Services;

use DateTimeInterface;
use RuntimeException;
use ZipArchive;

/**
 * Llena la plantilla del formato FO-127 («Informe consolidado de gestión
 * PQRS-F», resources/templates/FO-127.xlsx) tal como la usa la empresa:
 *
 *   - «REGISTRO CONSOLIDADO»: una fila por PQRSF desde la fila 8.
 *   - «INFORME POR SEDE»: sus fórmulas y sus cuatro gráficas se recalculan
 *     al abrir el archivo (sede y fechas ya puestas).
 *   - «LISTADOS» (oculta): las listas de la empresa (sedes, programas,
 *     clasificaciones…), que usan las listas desplegables.
 *
 * Se trabaja sobre el XML de la plantilla para conservar todo su formato,
 * fórmulas, gráficas y comentarios. No depende de Laravel.
 */
final class Fo127Workbook
{
    /** Primera fila de datos y última fila que traen las fórmulas de la plantilla. */
    private const FIRST_ROW = 8;

    private const TEMPLATE_LAST_ROW = 164;

    /** Columnas de datos del registro consolidado (la A es el consecutivo). */
    public const COLUMNS = ['B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y'];

    /** Columnas con fecha (se guardan como fecha de Excel). */
    private const DATE_COLUMNS = ['Q', 'U'];

    /** Columnas con número. */
    private const NUMBER_COLUMNS = ['X'];

    /**
     * @param  list<array<string, string|int|DateTimeInterface|null>>  $rows  Filas con llaves B…Y
     * @param  array{sede: string, from: DateTimeInterface, to: DateTimeInterface}  $summary  Sede y fechas de la hoja «INFORME POR SEDE»
     * @param  array<string, list<string|int>>  $lists  Columnas de «LISTADOS» (A, B, C, D, F, G, H, I)
     */
    public static function write(string $template, string $path, array $rows, array $summary, array $lists): void
    {
        if (! copy($template, $path)) {
            throw new RuntimeException('No se pudo copiar la plantilla del FO-127.');
        }

        $zip = new ZipArchive;

        if ($zip->open($path) !== true) {
            throw new RuntimeException('La plantilla del FO-127 no es un archivo de Excel válido.');
        }

        $last = max(self::TEMPLATE_LAST_ROW, self::FIRST_ROW + count($rows) - 1);
        $shift = $last - self::TEMPLATE_LAST_ROW;
        $listSizes = array_map(fn (array $items) => max(1, count($items)), $lists);

        $sheet1 = self::read($zip, 'xl/worksheets/sheet1.xml');
        $zip->addFromString('xl/worksheets/sheet1.xml', self::registerSheet($sheet1, $rows, $last, $shift, $listSizes));

        $sheet2 = self::read($zip, 'xl/worksheets/sheet2.xml');
        $zip->addFromString('xl/worksheets/sheet2.xml', self::summarySheet($sheet2, $summary, $last, $listSizes));

        $sheet3 = self::read($zip, 'xl/worksheets/sheet3.xml');
        $zip->addFromString('xl/worksheets/sheet3.xml', self::listsSheet($sheet3, $lists));

        $workbook = self::read($zip, 'xl/workbook.xml');
        $workbook = preg_replace('/(\'REGISTRO CONSOLIDADO\'!\$A\$1:\$Y\$)(\d+)/', '${1}'.(168 + $shift), $workbook);
        $workbook = preg_replace('/(\'REGISTRO CONSOLIDADO\'!\$A\$7:)\$W\$\d+/', '${1}$Y$'.$last, (string) $workbook);
        $zip->addFromString('xl/workbook.xml', (string) $workbook);

        $zip->close();
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @param  array<string, int>  $listSizes
     */
    private static function registerSheet(string $xml, array $rows, int $last, int $shift, array $listSizes): string
    {
        preg_match('/<sheetData>(.*)<\/sheetData>/s', $xml, $m);
        preg_match_all('/<row r="(\d+)"[^>]*>.*?<\/row>|<row r="(\d+)"[^>]*\/>/s', $m[1], $found, PREG_SET_ORDER);

        $templateRows = [];
        foreach ($found as $row) {
            $templateRows[(int) ($row[1] !== '' ? $row[1] : $row[2])] = $row[0];
        }

        // Estilo de cada columna en una fila de datos de la plantilla.
        preg_match_all('/<c r="([A-Z]+)'.self::FIRST_ROW.'" s="(\d+)"/', $templateRows[self::FIRST_ROW], $styleMatches, PREG_SET_ORDER);
        $styles = [];
        foreach ($styleMatches as $style) {
            $styles[$style[1]] = $style[2];
        }

        $out = '';

        foreach ($templateRows as $r => $row) {
            if ($r < self::FIRST_ROW) {
                $out .= $row;
            }
        }

        foreach (array_values($rows) as $i => $data) {
            $r = self::FIRST_ROW + $i;
            $cells = self::cell('A', $r, $styles['A'] ?? null, $i + 1);

            foreach (self::COLUMNS as $col) {
                $cells .= self::cell($col, $r, $styles[$col] ?? null, $data[$col] ?? null);
            }

            $out .= '<row r="'.$r.'">'.$cells.'</row>';
        }

        // Filas vacías de la plantilla que sobran (con su formato) y las de totales al final.
        for ($r = self::FIRST_ROW + count($rows); $r <= self::TEMPLATE_LAST_ROW; $r++) {
            $out .= $templateRows[$r] ?? '';
        }

        foreach ($templateRows as $r => $row) {
            if ($r > self::TEMPLATE_LAST_ROW) {
                $out .= $shift === 0 ? $row : self::shiftRow($row, $r, $r + $shift);
            }
        }

        $xml = str_replace($m[0], '<sheetData>'.$out.'</sheetData>', $xml);

        // Rangos que llegaban hasta la fila 164: ahora hasta la última fila con datos.
        $xml = self::extendRanges($xml, $last);
        $xml = preg_replace('/<dimension ref="A1:Z\d+"\s*\/>/', '<dimension ref="A1:Z'.(168 + $shift).'" />', $xml);
        $xml = preg_replace('/<autoFilter ref="[^"]+"\s*\/>/', '<autoFilter ref="A7:Y'.$last.'" />', (string) $xml);
        $xml = preg_replace('/<rowBreaks[^>]*>.*?<\/rowBreaks>/s', '', (string) $xml);

        if ($shift > 0) {
            $xml = preg_replace_callback('/<mergeCell ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"/', function (array $mc) use ($shift) {
                $a = (int) $mc[2] > self::TEMPLATE_LAST_ROW ? (int) $mc[2] + $shift : (int) $mc[2];
                $b = (int) $mc[4] > self::TEMPLATE_LAST_ROW ? (int) $mc[4] + $shift : (int) $mc[4];

                return '<mergeCell ref="'.$mc[1].$a.':'.$mc[3].$b.'"';
            }, (string) $xml);
        }

        return self::extendLists((string) $xml, $listSizes);
    }

    /**
     * @param  array{sede: string, from: DateTimeInterface, to: DateTimeInterface}  $summary
     * @param  array<string, int>  $listSizes
     */
    private static function summarySheet(string $xml, array $summary, int $last, array $listSizes): string
    {
        $xml = preg_replace('/<c r="B7" s="(\d+)"[^>]*?(?:\/>|>.*?<\/c>)/s', '<c r="B7" s="$1" t="inlineStr"><is><t>'.self::escape($summary['sede']).'</t></is></c>', $xml);
        $xml = preg_replace('/<c r="F7" s="(\d+)"[^>]*?(?:\/>|>.*?<\/c>)/s', '<c r="F7" s="$1"><v>'.self::serial($summary['from']).'</v></c>', (string) $xml);
        $xml = preg_replace('/<c r="I7" s="(\d+)"[^>]*?(?:\/>|>.*?<\/c>)/s', '<c r="I7" s="$1"><v>'.self::serial($summary['to']).'</v></c>', (string) $xml);

        return self::extendLists(self::extendRanges((string) $xml, $last), $listSizes);
    }

    /**
     * Reescribe la hoja «LISTADOS» con las listas de la empresa, conservando
     * el encabezado y el formato de cada columna.
     *
     * @param  array<string, list<string|int>>  $lists
     */
    private static function listsSheet(string $xml, array $lists): string
    {
        preg_match('/<sheetData>(.*)<\/sheetData>/s', $xml, $m);
        preg_match('/<row r="1"[^>]*>.*?<\/row>/s', $m[1], $header);
        preg_match('/<row r="2"[^>]*>.*?<\/row>/s', $m[1], $second);
        preg_match_all('/<c r="([A-Z]+)2" s="(\d+)"/', $second[0] ?? '', $styleMatches, PREG_SET_ORDER);

        $styles = [];
        foreach ($styleMatches as $style) {
            $styles[$style[1]] = $style[2];
        }

        $height = max(1, ...array_map('count', array_values($lists)));
        $out = $header[0] ?? '';

        for ($i = 0; $i < $height; $i++) {
            $r = $i + 2;
            $cells = '';

            foreach (['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'] as $col) {
                if (isset($lists[$col][$i])) {
                    $cells .= self::cell($col, $r, $styles[$col] ?? null, $lists[$col][$i]);
                }
            }

            $out .= '<row r="'.$r.'">'.$cells.'</row>';
        }

        $xml = str_replace($m[0], '<sheetData>'.$out.'</sheetData>', $xml);

        return (string) preg_replace('/<dimension ref="[^"]+"\s*\/>/', '<dimension ref="A1:I'.($height + 1).'" />', $xml);
    }

    /**
     * $B$8:$B$164 → $B$8:$B$<última> en fórmulas, validaciones y formatos.
     */
    private static function extendRanges(string $xml, int $last): string
    {
        if ($last === self::TEMPLATE_LAST_ROW) {
            return $xml;
        }

        return (string) preg_replace('/(\$?[A-Z]{1,2}\$?'.self::FIRST_ROW.':\$?[A-Z]{1,2}\$?)'.self::TEMPLATE_LAST_ROW.'(?!\d)/', '${1}'.$last, $xml);
    }

    /**
     * Las listas desplegables apuntan a «LISTADOS»: se ajustan al tamaño
     * de cada lista de la empresa.
     *
     * @param  array<string, int>  $sizes
     */
    private static function extendLists(string $xml, array $sizes): string
    {
        return (string) preg_replace_callback(
            "/'LISTADOS'!(\\$?)([A-I])(\\$?)2:(\\$?)([A-I])(\\$?)(\\d+)/",
            fn (array $l) => "'LISTADOS'!{$l[1]}{$l[2]}{$l[3]}2:{$l[4]}{$l[5]}{$l[6]}".(1 + ($sizes[$l[2]] ?? ((int) $l[7] - 1))),
            $xml,
        );
    }

    private static function shiftRow(string $row, int $from, int $to): string
    {
        $row = preg_replace('/<row r="'.$from.'"/', '<row r="'.$to.'"', $row, 1);

        return (string) preg_replace('/(<c r="[A-Z]+)'.$from.'"/', '${1}'.$to.'"', (string) $row);
    }

    private static function cell(string $col, int $r, ?string $style, mixed $value): string
    {
        $ref = $col.$r;
        $s = $style !== null ? ' s="'.$style.'"' : '';

        if ($value === null || $value === '') {
            return '<c r="'.$ref.'"'.$s.' />';
        }

        if ($value instanceof DateTimeInterface || (in_array($col, self::DATE_COLUMNS, true) && is_numeric($value))) {
            return '<c r="'.$ref.'"'.$s.'><v>'.($value instanceof DateTimeInterface ? self::serial($value) : $value).'</v></c>';
        }

        if (is_int($value) || is_float($value) || (in_array($col, self::NUMBER_COLUMNS, true) && is_numeric($value))) {
            return '<c r="'.$ref.'"'.$s.' t="n"><v>'.$value.'</v></c>';
        }

        // Texto: siempre como texto (un «=…» escrito por el ciudadano no es una fórmula).
        $text = mb_substr((string) $value, 0, 32000);

        return '<c r="'.$ref.'"'.$s.' t="inlineStr"><is><t xml:space="preserve">'.self::escape($text).'</t></is></c>';
    }

    /**
     * Número de serie de Excel (días desde el 30/12/1899), solo la fecha.
     */
    private static function serial(DateTimeInterface $date): int
    {
        $day = new \DateTimeImmutable($date->format('Y-m-d'), new \DateTimeZone('UTC'));
        $epoch = new \DateTimeImmutable('1899-12-30', new \DateTimeZone('UTC'));

        return (int) $epoch->diff($day)->days;
    }

    private static function escape(string $text): string
    {
        // Sin caracteres de control (XML no los admite).
        $text = (string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', '', $text);

        return htmlspecialchars($text, ENT_XML1 | ENT_QUOTES, 'UTF-8');
    }

    private static function read(ZipArchive $zip, string $name): string
    {
        $content = $zip->getFromName($name);

        if ($content === false) {
            throw new RuntimeException("La plantilla del FO-127 no tiene {$name}.");
        }

        return $content;
    }
}
