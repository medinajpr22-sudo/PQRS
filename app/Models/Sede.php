<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Sede de una empresa (vive en la base de datos de cada empresa).
 *
 * @property int $id
 * @property string $name
 * @property string|null $code Código para el radicado por sede (p. ej. «33»)
 * @property bool $is_active
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class Sede extends Model
{
    protected $fillable = ['name', 'code', 'is_active'];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    /**
     * Sedes para elegir al crear o editar un usuario (las activas primero).
     *
     * @return list<array{value: int, label: string}>
     */
    public static function options(): array
    {
        return array_values(self::query()
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->get(['id', 'name', 'is_active'])
            ->map(fn (self $s) => [
                'value' => $s->id,
                'label' => $s->is_active ? $s->name : "{$s->name} (inactiva)",
            ])
            ->all());
    }

    /**
     * Agentes que atienden esta sede.
     *
     * @return BelongsToMany<User, $this>
     */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class);
    }

    /**
     * @return HasMany<Pqrs, $this>
     */
    public function pqrs(): HasMany
    {
        return $this->hasMany(Pqrs::class);
    }

    /**
     * @param  Builder<self>  $query
     */
    public function scopeActive(Builder $query): void
    {
        $query->where('is_active', true);
    }
}
