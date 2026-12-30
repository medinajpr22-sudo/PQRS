<?php

namespace App\Services;

use App\Enums\PqrsChannel;
use App\Enums\PqrsType;
use App\Enums\RiskLevel;
use App\Rules\DocumentNumber;
use App\Support\Sla;
use App\Support\UploadLimits;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Validación del formulario interno «Registrar PQRSF» (las que llegan por
 * buzón, correo o radicado escrito). Sigue los bloques del formato FO-127:
 *
 *   1. Ubicación y recepción: sede, canal, fecha y hora de recibido.
 *   2. Peticionario: con nombre o anónimo.
 *   3. Usuario / paciente afectado (empresas de salud).
 *   4. Clasificación: tipo (y nivel de riesgo), resumen, área y motivo de
 *      la queja, o motivo y atributo de la calidad del reclamo. El atributo
 *      solo aplica a los reclamos y se precarga con el grupo de su motivo
 *      (ver qualityAttributeFor).
 *   5. Gestión: el caso queda abierto para gestionarlo después, o se cierra
 *      con la acción tomada y la fecha real de respuesta (close_now).
 */
class PqrsRegistrationRules
{
    /** Documentos que solo se usan en el registro interno. */
    public const EXTRA_DOCUMENT_TYPES = ['OTRO' => 'Otro', 'NR' => 'No refiere'];

    public const NO_REGIME = 'no_refiere';

    /** Archivos que se pueden adjuntar al registrar (p. ej. el escrito escaneado). */
    public const MAX_FILES = 5;

    /**
     * @return array<string, string>
     */
    public static function documentTypes(): array
    {
        return [...PqrsFormRules::documentTypes(), ...self::EXTRA_DOCUMENT_TYPES];
    }

    /**
     * @return array<string, string>
     */
    public static function patientDocumentTypes(): array
    {
        return [...PqrsFormRules::patientDocumentTypes(), ...self::EXTRA_DOCUMENT_TYPES];
    }

    /**
     * @return array<string, string>
     */
    public static function regimes(): array
    {
        return [...PqrsFormRules::healthRegimes(), self::NO_REGIME => 'No refiere'];
    }

    /**
     * Clasificaciones del formulario. Si la empresa usa niveles de riesgo,
     * el reclamo se divide en «Reclamo simple», «priorizado» y «riesgo
     * vital» (como en el formato FO-127): valor «reclamo:vital».
     *
     * @param  array<string, mixed>  $schema
     * @return list<array{value: string, label: string, type: string, type_label: string, risk: string|null, risk_label: string|null, portal: bool, sla: string}>
     */
    public static function classifications(array $schema): array
    {
        $options = [];

        foreach ($schema['types'] as $type) {
            if ($type['key'] === PqrsType::Reclamo->value && ! empty($schema['risk_levels'])) {
                foreach (RiskLevel::cases() as $risk) {
                    $options[] = [
                        'value' => "{$type['key']}:{$risk->value}",
                        'label' => "{$type['label']} · {$risk->label()}",
                        'type' => $type['key'],
                        'type_label' => $type['label'],
                        'risk' => $risk->value,
                        'risk_label' => $risk->label(),
                        'portal' => (bool) $type['enabled'],
                        'sla' => Sla::label(Sla::for($schema, $type['key'], $risk)),
                    ];
                }

                continue;
            }

            $options[] = [
                'value' => $type['key'],
                'label' => $type['label'],
                'type' => $type['key'],
                'type_label' => $type['label'],
                'risk' => null,
                'risk_label' => null,
                'portal' => (bool) $type['enabled'],
                'sla' => Sla::label(Sla::for($schema, $type['key'])),
            ];
        }

        return $options;
    }

    /**
     * «reclamo:vital» → ['reclamo', 'vital']; «queja» → ['queja', null].
     *
     * @return array{0: string, 1: string|null}
     */
    public static function splitClassification(mixed $classification): array
    {
        $classification = is_string($classification) ? trim($classification) : '';

        return [
            Str::before($classification, ':'),
            str_contains($classification, ':') ? Str::after($classification, ':') : null,
        ];
    }

    /**
     * Prepara los datos: separa la clasificación en tipo y nivel de riesgo,
     * limpia documentos y nombres (como en el portal) y, en los reclamos,
     * precarga el atributo de la calidad según el motivo.
     *
     * @param  array<string, mixed>  $input
     * @param  array<string, mixed>|null  $schema  Formulario resuelto de la empresa
     * @return array<string, mixed>
     */
    public static function normalize(array $input, ?array $schema = null): array
    {
        $clean = PqrsFormRules::normalize($input);

        [$clean['type'], $clean['risk_level']] = self::splitClassification($input['classification'] ?? null);

        foreach (['action_taken', 'description'] as $key) {
            if (is_string($input[$key] ?? null)) {
                $clean[$key] = trim($input[$key]);
            }
        }

        if ($schema !== null && $clean['type'] === PqrsType::Reclamo->value) {
            $derived = self::qualityAttributeFor($schema['catalogs'] ?? [], $input['claim_reason'] ?? null);

            if ($derived !== null) {
                $clean['quality_attribute'] = $derived;
            }
        }

        return $clean;
    }

    /**
     * Atributo de la calidad de un motivo de reclamo: el grupo del motivo,
     * si ese grupo es uno de los atributos de la empresa (p. ej. «Demora en
     * la atención» está en el grupo «Oportunidad»). Null si el motivo no
     * está en un grupo con nombre de atributo: entonces se elige a mano.
     *
     * @param  array<string, mixed>  $catalogs  form_schema.catalogs
     */
    public static function qualityAttributeFor(array $catalogs, mixed $claimReason): ?string
    {
        if (! is_string($claimReason) || trim($claimReason) === '') {
            return null;
        }

        $group = collect($catalogs['claim_reasons'] ?? [])
            ->first(fn ($g) => is_array($g) && in_array(trim($claimReason), (array) ($g['items'] ?? []), true))['group'] ?? null;

        if (! is_string($group)) {
            return null;
        }

        $key = fn (string $text) => Str::lower(Str::ascii(trim($text)));

        foreach ((array) ($catalogs['quality_attributes'] ?? []) as $attribute) {
            if (is_string($attribute) && $key($attribute) === $key($group)) {
                return $attribute;
            }
        }

        return null;
    }

    /**
     * Motivo de reclamo → atributo de la calidad, para precargarlo en pantalla.
     *
     * @param  array<string, mixed>  $catalogs  form_schema.catalogs
     * @return array<string, string>
     */
    public static function qualityByReason(array $catalogs): array
    {
        $map = [];

        foreach ((array) ($catalogs['claim_reasons'] ?? []) as $group) {
            foreach ((array) ($group['items'] ?? []) as $item) {
                if (is_string($item) && ($attribute = self::qualityAttributeFor($catalogs, $item)) !== null) {
                    $map[$item] = $attribute;
                }
            }
        }

        return $map;
    }

    /**
     * @param  array<string, mixed>  $schema  Formulario resuelto de la empresa
     * @param  list<int>  $sedeIds  Sedes en las que puede registrar quien llena el formulario
     * @param  bool  $sedeRequired  Si la empresa tiene sedes activas
     * @return array<string, mixed>
     */
    public static function rules(array $schema, array $sedeIds, bool $sedeRequired): array
    {
        $catalogs = $schema['catalogs'];
        $anon = 'exclude_if:anonymous,1';
        $isQueja = 'exclude_unless:type,'.PqrsType::Queja->value;
        $isReclamo = 'exclude_unless:type,'.PqrsType::Reclamo->value;

        $rules = [
            // Bloque 1: ubicación y recepción.
            'sede_id' => [$sedeRequired ? 'required' : 'nullable', 'integer', Rule::in($sedeIds)],
            'channel' => ['required', Rule::in(PqrsChannel::internalValues())],
            'received_at' => ['required', 'date', 'before_or_equal:now', 'after:'.now()->subYear()->toDateTimeString()],

            // Bloque 2: peticionario.
            'anonymous' => ['nullable', 'boolean'],
            'requester_name' => [$anon, 'required', 'string', 'max:150'],
            'requester_document_type' => [$anon, 'nullable', Rule::in(array_keys(self::documentTypes()))],
            'requester_document' => [$anon, 'exclude_if:requester_document_type,NR', 'nullable', 'required_with:requester_document_type', 'string', 'max:30', new DocumentNumber('requester_document_type')],
            'requester_phone' => ['nullable', 'string', 'max:30'],
            'requester_email' => ['bail', 'nullable', 'string', 'max:150', ...PqrsFormRules::emailRules()],

            // Bloque 4: clasificación.
            'type' => ['required', Rule::in(array_column($schema['types'], 'key'))],
            'risk_level' => ! empty($schema['risk_levels'])
                ? ['nullable', 'required_if:type,'.PqrsType::Reclamo->value, Rule::enum(RiskLevel::class)]
                : ['prohibited'],
            'description' => ['required', 'string', 'min:10', 'max:5000'],
            'complaint_area' => [$isQueja, ...self::catalogRule($catalogs['complaint_areas'])],
            // Solo los reclamos llevan atributo de la calidad (precargado por el motivo).
            'quality_attribute' => [$isReclamo, ...self::catalogRule($catalogs['quality_attributes'])],

            // Bloque 5: gestión. close_now = cerrar ya con la respuesta que se
            // le dio (acción y fecha obligatorias). Sin cerrar, la fecha se
            // ignora y la acción queda como gestión inicial (nota interna): el
            // caso sigue abierto para gestionarlo y cerrarlo después.
            'close_now' => ['nullable', 'boolean'],
            'action_taken' => ['nullable', 'string', 'min:5', 'max:5000', 'required_with:response_at', 'required_if_accepted:close_now'],
            'response_at' => ['exclude_if:close_now,0,false', 'nullable', 'required_if_accepted:close_now', 'date', 'before_or_equal:now', 'after_or_equal:received_at'],

            ...UploadLimits::rules('attachments', self::MAX_FILES),
        ];

        // El motivo sale de la lista de quejas o de la de reclamos, según el tipo.
        $claimReasons = collect($catalogs['claim_reasons'])->flatMap(fn (array $g) => $g['items'])->unique()->values()->all();

        $rules['complaint_reason'] = [$isQueja, ...self::catalogRule($catalogs['complaint_reasons'])];
        $rules['claim_reason'] = [$isReclamo, ...self::catalogRule($claimReasons)];

        // Bloque 3: usuario o paciente afectado (empresas de salud). Las
        // anónimas del buzón suelen no traer estos datos.
        if (! empty($schema['health_data'])) {
            $rules += [
                'affected_name' => [$anon, 'nullable', 'string', 'max:150'],
                'affected_document_type' => [$anon, 'required', Rule::in(array_keys(self::patientDocumentTypes()))],
                'affected_document' => [$anon, 'exclude_if:affected_document_type,NR', 'required', 'string', 'max:30', new DocumentNumber('affected_document_type')],
                'affected_phone' => [$anon, 'nullable', 'string', 'max:30'],
                'affected_email' => [$anon, 'bail', 'nullable', 'string', 'max:150', ...PqrsFormRules::emailRules()],
                'eps' => [$anon, 'required', 'string', 'max:120', ...($catalogs['eps'] !== [] ? [Rule::in($catalogs['eps'])] : [])],
                'health_regime' => [$anon, 'required', Rule::in(array_keys(self::regimes()))],
            ];
        }

        // Programa de atención: también en las anónimas (se sabe por la sede o el buzón).
        if (! empty($schema['services'])) {
            $rules['service'] = ['required', Rule::in($schema['services'])];
        }

        return $rules;
    }

    /**
     * Obligatorio y dentro de la lista si la empresa la llenó; opcional si no.
     *
     * @param  list<string>  $items
     * @return list<mixed>
     */
    protected static function catalogRule(array $items): array
    {
        return $items === []
            ? ['nullable', 'string', 'max:150']
            : ['required', Rule::in($items)];
    }

    /**
     * @return array<string, string>
     */
    public static function attributes(): array
    {
        return [
            'sede_id' => 'sede',
            'channel' => 'canal de presentación',
            'received_at' => 'fecha y hora de recibido',
            'requester_name' => 'nombre del peticionario',
            'requester_document_type' => 'tipo de documento del peticionario',
            'requester_document' => 'número de identificación del peticionario',
            'requester_phone' => 'teléfono del peticionario',
            'requester_email' => 'correo del peticionario',
            'affected_name' => 'nombre del usuario o paciente',
            'affected_document_type' => 'tipo de documento del usuario',
            'affected_document' => 'número de identificación del usuario',
            'affected_phone' => 'teléfono del usuario',
            'affected_email' => 'correo del usuario',
            'eps' => 'EPS',
            'health_regime' => 'régimen',
            'service' => 'programa de atención',
            'type' => 'clasificación',
            'risk_level' => 'nivel de riesgo',
            'description' => 'resumen del comentario',
            'complaint_area' => 'área a la que va dirigida',
            'complaint_reason' => 'motivo de la queja',
            'claim_reason' => 'motivo del reclamo',
            'quality_attribute' => 'atributo de la calidad',
            'close_now' => 'estado del caso',
            'action_taken' => 'acción tomada',
            'response_at' => 'fecha de respuesta al usuario',
            'attachments.*' => 'archivo adjunto',
        ];
    }

    /**
     * @return array<string, string>
     */
    public static function messages(): array
    {
        return [
            'received_at.before_or_equal' => 'La fecha de recibido no puede ser futura.',
            'received_at.after' => 'La fecha de recibido no puede tener más de un año.',
            'response_at.before_or_equal' => 'La fecha de respuesta no puede ser futura.',
            'response_at.after_or_equal' => 'La fecha de respuesta no puede ser anterior a la de recibido.',
            'action_taken.required_with' => 'Escribe la acción tomada: hay una fecha de respuesta sin gestión.',
            'action_taken.required_if_accepted' => 'Para cerrar el caso escribe la acción tomada (la respuesta que se le dio al usuario).',
            'response_at.required_if_accepted' => 'Para cerrar el caso indica la fecha en que se le respondió al usuario.',
            ...PqrsFormRules::emailMessages(),
        ];
    }
}
