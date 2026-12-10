<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Una respuesta anónima de la encuesta de satisfacción.
 *
 * @property int $id
 * @property int|null $sede_id
 * @property string|null $eps
 * @property string|null $program
 * @property int|null $experience 1 (muy mala) a 5 (muy buena)
 * @property int|null $recommend 0 a 10 (NPS)
 * @property bool|null $rights ¿Conoce sus derechos y deberes?
 * @property int|null $humanization
 * @property int|null $humanization_program
 * @property int|null $pharmacy
 * @property bool $pharmacy_na Respondió «No aplica» en farmacia
 * @property string|null $observations
 * @property array<string, mixed>|null $answers Preguntas propias de la empresa
 * @property string|null $ip_hash
 * @property Carbon $created_at Marca temporal del envío
 * @property-read Sede|null $sede
 */
class SurveyResponse extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'experience' => 'integer',
            'recommend' => 'integer',
            'rights' => 'boolean',
            'humanization' => 'integer',
            'humanization_program' => 'integer',
            'pharmacy' => 'integer',
            'pharmacy_na' => 'boolean',
            'answers' => 'array',
        ];
    }

    /**
     * @return BelongsTo<Sede, $this>
     */
    public function sede(): BelongsTo
    {
        return $this->belongsTo(Sede::class);
    }
}
