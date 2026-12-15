<?php

namespace App\Support;

use App\Enums\PqrsType;
use App\Models\Tenant;
use Illuminate\Support\Facades\Validator as ValidatorFactory;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Textos propios de cada empresa (atributo «messages» del tenant):
 *
 *  - received: el correo que confirma que se recibió la PQRSF (texto antes
 *    y después del número de radicado, y la firma).
 *  - templates: plantillas de respuesta rápida para el equipo («Ayuda a
 *    redactar»), con los tipos de solicitud para los que se sugieren.
 *
 * En los textos se pueden usar variables que se llenan solas: {nombre},
 * {radicado}, {empresa}, {tipo}, {asunto}, {fecha}, {sede} y, en las
 * plantillas, {funcionario}. Lo que va entre [corchetes] es lo que el
 * funcionario debe completar en cada respuesta.
 * Vacío = el texto de la plataforma.
 */
final class CompanyMessages
{
    public const MAX_TEMPLATES = 12;

    public const VARIABLES = ['nombre', 'radicado', 'empresa', 'tipo', 'asunto', 'fecha', 'sede', 'funcionario'];

    /**
     * @return array{received: array{intro: string, outro: string, signature: string}, templates: list<array{id: string, title: string, description: string, types: list<string>, body: string}>}
     */
    public static function defaults(): array
    {
        return [
            'received' => ['intro' => '', 'outro' => '', 'signature' => ''],
            'templates' => [],
        ];
    }

    /**
     * Lo guardado, completo y limpio.
     *
     * @return array{received: array{intro: string, outro: string, signature: string}, templates: list<array{id: string, title: string, description: string, types: list<string>, body: string}>}
     */
    public static function for(Tenant $tenant): array
    {
        $saved = $tenant->getAttributes()['messages'] ?? null;

        if (is_string($saved)) {
            $saved = json_decode($saved, true);
        }

        $saved = is_array($saved) ? $saved : [];
        $received = is_array($saved['received'] ?? null) ? $saved['received'] : [];
        $text = fn (mixed $v) => is_string($v) ? $v : '';

        return [
            'received' => [
                'intro' => $text($received['intro'] ?? null),
                'outro' => $text($received['outro'] ?? null),
                'signature' => $text($received['signature'] ?? null),
            ],
            'templates' => array_values(array_filter(array_map(
                fn ($t) => is_array($t) && filled($t['body'] ?? null) ? [
                    'id' => is_string($t['id'] ?? null) ? $t['id'] : 'c_'.Str::lower(Str::random(8)),
                    'title' => $text($t['title'] ?? null),
                    'description' => $text($t['description'] ?? null),
                    'types' => array_values(array_filter((array) ($t['types'] ?? []), fn ($k) => is_string($k) && PqrsType::tryFrom($k) !== null)),
                    'body' => $text($t['body'] ?? null),
                ] : null,
                is_array($saved['templates'] ?? null) ? $saved['templates'] : [],
            ))),
        ];
    }

    /**
     * @param  array<string, mixed>  $input
     */
    public static function validator(array $input): Validator
    {
        return ValidatorFactory::make($input, [
            'received' => ['required', 'array'],
            'received.intro' => ['nullable', 'string', 'max:3000'],
            'received.outro' => ['nullable', 'string', 'max:3000'],
            'received.signature' => ['nullable', 'string', 'max:300'],
            'templates' => ['present', 'array', 'max:'.self::MAX_TEMPLATES],
            'templates.*.id' => ['required', 'string', 'regex:/^c_[a-z0-9]{4,16}$/', 'distinct'],
            'templates.*.title' => ['required', 'string', 'max:80'],
            'templates.*.description' => ['nullable', 'string', 'max:160'],
            'templates.*.types' => ['nullable', 'array'],
            'templates.*.types.*' => [Rule::enum(PqrsType::class)],
            'templates.*.body' => ['required', 'string', 'max:6000'],
        ], [], [
            'received.intro' => 'texto antes del radicado',
            'received.outro' => 'texto después del radicado',
            'received.signature' => 'firma',
            'templates.*.title' => 'nombre de la plantilla',
            'templates.*.description' => 'descripción',
            'templates.*.body' => 'texto de la plantilla',
        ]);
    }

    /**
     * Valida y guarda (lanza los errores de validación).
     *
     * @param  array<string, mixed>  $input
     */
    public static function save(Tenant $tenant, array $input): void
    {
        $data = self::validator($input)->validate();
        $clean = fn (?string $v) => trim(str_replace("\r\n", "\n", (string) $v));

        $tenant->messages = [
            'received' => [
                'intro' => $clean($data['received']['intro'] ?? null),
                'outro' => $clean($data['received']['outro'] ?? null),
                'signature' => $clean($data['received']['signature'] ?? null),
            ],
            'templates' => array_map(fn (array $t) => [
                'id' => $t['id'],
                'title' => $clean($t['title']),
                'description' => $clean($t['description'] ?? null),
                'types' => array_values(array_unique($t['types'] ?? [])),
                'body' => $clean($t['body']),
            ], $data['templates']),
        ];
        $tenant->save();
    }

    /**
     * Reemplaza las variables {nombre}, {radicado}… (las desconocidas se dejan).
     *
     * @param  array<string, string|null>  $values
     */
    public static function fill(string $text, array $values): string
    {
        return (string) preg_replace_callback('/\{([a-z]+)\}/u', fn (array $m) => array_key_exists($m[1], $values)
            ? (string) $values[$m[1]]
            : $m[0], $text);
    }

    /**
     * Párrafos de un texto (separados por una línea en blanco).
     *
     * @return list<string>
     */
    public static function paragraphs(string $text): array
    {
        return array_values(array_filter(array_map('trim', preg_split('/\n\s*\n/u', $text) ?: []), fn ($p) => $p !== ''));
    }
}
