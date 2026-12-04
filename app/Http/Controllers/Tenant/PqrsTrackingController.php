<?php

namespace App\Http\Controllers\Tenant;

use App\Enums\PqrsStatus;
use App\Http\Controllers\Controller;
use App\Models\Pqrs;
use App\Models\PqrsActivity;
use App\Models\PqrsAttachment;
use App\Models\Tenant;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Consulta pública del estado de una PQRSF (radicado + correo).
 */
class PqrsTrackingController extends Controller
{
    /** Intentos fallidos por correo o por radicado, cada hora. */
    private const MAX_FAILED_ATTEMPTS = 8;

    /**
     * Minutos que dura el acceso a una consulta. En un computador compartido
     * (la sala de espera de una clínica), quien llegue después no puede
     * volver atrás y ver la solicitud ni los adjuntos del anterior.
     */
    public const ACCESS_MINUTES = 30;

    public function create(Request $request): Response
    {
        // La barra «Hacer seguimiento» del inicio trae el radicado ya escrito;
        // el correo se pide aquí para que nadie consulte solicitudes ajenas.
        return Inertia::render('tenant/portal/track', [
            'radicado' => is_string($radicado = $request->query('radicado')) ? (Str::upper(trim($radicado)) ?: null) : null,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'radicado' => ['required', 'string', 'max:40'],
            // Correo, o el código de consulta de las solicitudes anónimas sin correo.
            'email' => ['required', 'string', 'max:150'],
        ], [], ['radicado' => __('portal.attributes.radicado'), 'email' => __('portal.attributes.tracking')]);

        $radicado = Str::upper(trim($data['radicado']));
        $isCode = ! str_contains($data['email'], '@');
        $email = $isCode ? Str::upper(trim($data['email'])) : Str::lower(trim($data['email']));

        // Los radicados son consecutivos: además del tope por conexión, se
        // limitan los intentos fallidos por correo y por radicado, para que
        // nadie pruebe números con el correo de otra persona (o al revés).
        // El del radicado va por conexión: si no, cualquiera podría bloquearle
        // la consulta al dueño del radicado con 8 intentos fallidos.
        $keys = [
            'tracking-email|'.tenant('id').'|'.$email,
            'tracking-radicado|'.tenant('id').'|'.$radicado.'|'.$request->ip(),
        ];

        foreach ($keys as $key) {
            if (RateLimiter::tooManyAttempts($key, self::MAX_FAILED_ATTEMPTS)) {
                throw ValidationException::withMessages([
                    'radicado' => __('portal.validation.too_many', ['minutes' => (int) ceil(RateLimiter::availableIn($key) / 60)]),
                ]);
            }
        }

        $pqrs = Pqrs::where('radicado', $radicado)
            ->where($isCode ? 'tracking_code' : 'requester_email', $email)
            ->first();

        if (! $pqrs) {
            foreach ($keys as $key) {
                RateLimiter::hit($key, 3600);
            }

            throw ValidationException::withMessages([
                'radicado' => __('portal.validation.tracking_not_found'),
            ]);
        }

        $request->session()->put("tracking.{$pqrs->radicado}", now()->getTimestamp());

        return to_route('tenant.tracking.show', $pqrs);
    }

    public function show(Request $request, Pqrs $pqrs): Response|RedirectResponse
    {
        if (! self::hasAccess($request, $pqrs)) {
            return to_route('tenant.tracking.create');
        }

        /** @var Tenant $tenant */
        $tenant = tenant();
        $type = collect($tenant->resolvedFormSchema()['types'])->firstWhere('key', $pqrs->type);

        $pqrs->load(['activities' => fn ($q) => $q->where('is_public', true), 'activities.attachments']);

        return Inertia::render('tenant/portal/track-result', [
            'accessMinutes' => self::ACCESS_MINUTES,
            'pqrs' => [
                'radicado' => $pqrs->radicado,
                'type' => $type['label'] ?? $pqrs->type,
                'sede' => $pqrs->sede?->name,
                'risk' => $pqrs->risk_level?->label(),
                'status' => $pqrs->status->value,
                'status_label' => $pqrs->status->label(),
                'subject' => $pqrs->subject,
                'requester_name' => $pqrs->requester_name,
                'created_at' => $pqrs->created_at,
                'due_at' => $pqrs->due_at,
                'responded_at' => $pqrs->responded_at,
                'activities' => $pqrs->activities->map(fn (PqrsActivity $a) => [
                    'id' => $a->id,
                    'type' => $a->type,
                    // Los mensajes automáticos se muestran en el idioma del
                    // portal; las respuestas, tal como las escribió el equipo.
                    'body' => self::publicBody($a, $tenant),
                    'created_at' => $a->created_at,
                    'attachments' => $a->attachments->map(fn (PqrsAttachment $f) => [
                        'id' => $f->id,
                        'name' => $f->original_name,
                        'size' => $f->size,
                    ]),
                ]),
            ],
        ]);
    }

    public function attachment(Request $request, Pqrs $pqrs, PqrsAttachment $attachment): StreamedResponse|RedirectResponse
    {
        // Igual que si el radicado no existiera (ver ->missing() en las rutas).
        if (! self::hasAccess($request, $pqrs)) {
            return to_route('tenant.tracking.create');
        }

        // Los adjuntos de notas internas no se exponen al ciudadano, aunque adivine el número.
        abort_unless($attachment->isPublic(), 404);

        return Storage::disk('local')->download($attachment->path, $attachment->original_name);
    }

    /**
     * «Cerrar consulta»: termina el acceso a esta solicitud en este navegador.
     */
    public function forget(Request $request, string $radicado): RedirectResponse
    {
        $request->session()->forget('tracking.'.Str::upper($radicado));

        return to_route('tenant.tracking.create');
    }

    /**
     * Texto de una entrada del historial para el ciudadano.
     */
    private static function publicBody(PqrsActivity $a, Tenant $tenant): ?string
    {
        $meta = $a->meta ?? [];
        $reason = filled($meta['reason'] ?? null) ? "\n".__('portal.activity.reason', ['reason' => $meta['reason']]) : '';

        return match ($a->type) {
            PqrsActivity::TYPE_CREATED => str_contains((string) $a->body, 'anónima')
                ? __('portal.activity.created_anonymous')
                : __('portal.activity.created'),
            PqrsActivity::TYPE_STATUS => isset($meta['from'], $meta['to'])
                ? __('portal.activity.status_changed', [
                    'from' => PqrsStatus::tryFrom($meta['from'])?->label() ?? $meta['from'],
                    'to' => PqrsStatus::tryFrom($meta['to'])?->label() ?? $meta['to'],
                ]).$reason
                : $a->body,
            PqrsActivity::TYPE_RECLASSIFIED => isset($meta['from'], $meta['to'])
                ? __('portal.activity.type_changed', [
                    'from' => $tenant->pqrsTypeLabel($meta['from']),
                    'to' => $tenant->pqrsTypeLabel($meta['to']),
                ]).$reason
                : $a->body,
            default => $a->body,
        };
    }

    /**
     * ¿Este navegador consultó la solicitud (radicado + correo) hace poco?
     */
    private static function hasAccess(Request $request, Pqrs $pqrs): bool
    {
        $since = $request->session()->get("tracking.{$pqrs->radicado}");

        return is_int($since) && $since >= now()->subMinutes(self::ACCESS_MINUTES)->getTimestamp();
    }
}
