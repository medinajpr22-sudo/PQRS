<?php

namespace App\Services;

use App\Models\SurveyResponse;
use App\Support\SurveyDefaults;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use OpenSpout\Common\Entity\Cell;
use OpenSpout\Common\Entity\Cell\DateTimeCell;
use OpenSpout\Common\Entity\Cell\EmptyCell;
use OpenSpout\Common\Entity\Cell\NumericCell;
use OpenSpout\Common\Entity\Cell\StringCell;
use OpenSpout\Common\Entity\Row;
use OpenSpout\Common\Entity\Style\CellVerticalAlignment;
use OpenSpout\Common\Entity\Style\Style;
use OpenSpout\Writer\AutoFilter;
use OpenSpout\Writer\XLSX\Entity\SheetView;
use OpenSpout\Writer\XLSX\Options;
use OpenSpout\Writer\XLSX\Properties;
use OpenSpout\Writer\XLSX\Writer;

/**
 * Respuestas de la encuesta en Excel, con los filtros del tablero.
 * Una fila por respuesta; escalas de 1 a 5 y NPS de 0 a 10 como números,
 * salvo las preguntas con escala con textos, que salen con su texto
 * («Casi siempre», «Probablemente sí»…).
 * Debe llamarse con la base de la empresa activa.
 */
final class SurveyExport
{
    /**
     * @param  list<array<string, mixed>>  $questions  Preguntas resueltas de la encuesta
     */
    public function write(SurveyStats $stats, array $questions, string $path): int
    {
        $temp = storage_path('app/private/exportaciones/'.Str::uuid());
        File::ensureDirectoryExists($temp, 0700);

        try {
            $app = (string) config('app.name');
            $options = new Options(tempFolder: $temp, properties: new Properties(
                title: 'Encuesta de satisfacción',
                application: $app,
                creator: $app,
                lastModifiedBy: $app,
                language: 'es-CO',
            ));

            $columns = [
                ['label' => 'Fecha y hora', 'width' => 17],
                ['label' => 'Sede', 'width' => 20],
                ['label' => 'EPS', 'width' => 22],
                ['label' => 'Programa', 'width' => 22],
            ];

            foreach ($questions as $q) {
                $suffix = match (true) {
                    SurveyDefaults::scale($q) !== [] => '',
                    $q['type'] === SurveyDefaults::RATING => ' (1 = muy mala, 5 = muy buena)',
                    $q['type'] === SurveyDefaults::NPS => ' (0 a 10)',
                    default => '',
                };
                $columns[] = ['label' => $q['label'].$suffix, 'width' => $q['type'] === SurveyDefaults::TEXT ? 50 : 22];
            }

            foreach ($columns as $index => $column) {
                $options->setColumnWidth($column['width'], $index + 1);
            }

            $writer = new Writer($options);
            $writer->openToFile($path);

            $sheet = $writer->getCurrentSheet();
            $sheet->setName('Respuestas');
            $sheet->setSheetView(new SheetView(freezeRow: 2));

            $header = new Style(
                fontBold: true,
                fontColor: 'FFFFFF',
                cellVerticalAlignment: CellVerticalAlignment::CENTER,
                shouldWrapText: true,
                backgroundColor: '5B1A24',
            );
            $writer->addRow(new Row(array_map(fn (array $c) => new StringCell($c['label'], $header), $columns), 45));

            $dateTime = new Style(format: 'dd/mm/yyyy hh:mm');
            $rows = 0;

            foreach ($stats->query()->with('sede:id,name')->lazyById(500) as $response) {
                /** @var SurveyResponse $response */
                $cells = [
                    new DateTimeCell($response->created_at, $dateTime),
                    $this->text($response->sede?->name),
                    $this->text($response->eps),
                    $this->text($response->program),
                ];

                foreach ($questions as $q) {
                    $cells[] = $this->answer($q, $response);
                }

                $writer->addRow(new Row($cells));
                $rows++;
            }

            $sheet->setAutoFilter(new AutoFilter(0, 1, count($columns) - 1, $rows + 1));
            $writer->close();

            return $rows;
        } finally {
            File::deleteDirectory($temp);
        }
    }

    /**
     * @param  array<string, mixed>  $q
     */
    private function answer(array $q, SurveyResponse $response): Cell
    {
        if ($q['builtin'] && $q['key'] === 'pharmacy' && $response->pharmacy_na) {
            return new StringCell(SurveyDefaults::naLabel($q));
        }

        $value = $q['builtin'] ? $response->getAttribute($q['key']) : ($response->answers[$q['key']] ?? null);
        $scale = SurveyDefaults::scale($q);
        // Texto de la opción elegida (las respuestas viejas con otro valor salen como número).
        $level = $scale !== [] && is_numeric($value)
            ? collect($scale)->firstWhere('value', (int) $value)
            : null;

        return match (true) {
            $value === null || $value === '' => new EmptyCell(null),
            $value === SurveyForm::NOT_APPLICABLE => new StringCell(SurveyDefaults::naLabel($q)),
            $q['type'] === SurveyDefaults::YES_NO => new StringCell(filter_var($value, FILTER_VALIDATE_BOOLEAN) ? 'Sí' : 'No'),
            $level !== null => $this->text($level['label']),
            in_array($q['type'], [SurveyDefaults::RATING, SurveyDefaults::NPS], true) && is_numeric($value) => new NumericCell((int) $value, null),
            default => $this->text((string) $value),
        };
    }

    private function text(?string $value): Cell
    {
        // Siempre texto, aunque empiece por «=»: nunca una fórmula.
        return $value === null || $value === '' ? new EmptyCell(null) : new StringCell(mb_substr($value, 0, 32000));
    }
}
