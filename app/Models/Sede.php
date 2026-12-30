<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Sede de una empresa (vive en la base de datos de cada empresa).
 *
 * @property int $id
 * @property string $name
 * @property string|null $city Ciudad: el portal la pide antes que la sede
 * @property string|null $code Código para el radicado por sede (p. ej. «33»)
 * @property string $country País (ISO, «CO» o «DO»): sus festivos no son días hábiles
 * @property bool $is_active
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class Sede extends Model
{
    protected $fillable = ['name', 'city', 'code', 'country', 'is_active'];

    /** @var array<string, mixed> */
    protected $attributes = [
        'country' => 'CO',
    ];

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
     * Nombre para mostrar en un texto: «BELLO» → «Sede Bello». Los que ya
     * dicen qué son («Sede…», «RTS Sucursal…») quedan igual.
     */
    public function displayName(): string
    {
        if (preg_match('/^(sede|sucursal|rts)\b/iu', $this->name) === 1) {
            return $this->name;
        }

        return 'Sede '.(mb_strtoupper($this->name) === $this->name ? Str::title($this->name) : $this->name);
    }

    /**
     * Sedes activas con su ciudad, para elegir primero la ciudad y luego la
     * sede (portal, encuesta, registro interno y traslado).
     *
     * @return Collection<int, array{value: int, label: string, city: string|null}>
     */
    public static function portalOptions(): Collection
    {
        return self::query()->active()->orderBy('name')->get(['id', 'name', 'city'])
            ->toBase()
            ->map(fn (self $s) => ['value' => $s->id, 'label' => $s->name, 'city' => $s->city])
            ->values();
    }

    /**
     * País de una sede para contar los días hábiles (null si no hay sede).
     */
    public static function countryOf(?int $sedeId): ?string
    {
        return $sedeId !== null ? self::query()->whereKey($sedeId)->value('country') : null;
    }

    /**
     * Países que se pueden elegir para una sede.
     *
     * @return list<array{value: string, label: string}>
     */
    public static function countryOptions(): array
    {
        return collect((array) config('pqrs.countries', []))
            ->map(fn (string $label, string $code) => ['value' => $code, 'label' => $label])
            ->values()
            ->all();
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
