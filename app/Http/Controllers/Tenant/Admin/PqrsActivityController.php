<?php

namespace App\Http\Controllers\Tenant\Admin;

use App\Http\Controllers\Controller;
use App\Models\Pqrs;
use App\Models\PqrsActivity;
use App\Models\Tenant;
use App\Services\PqrsService;
use App\Support\UploadLimits;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class PqrsActivityController extends Controller
{
    /** Archivos por respuesta o nota. */
    public const MAX_FILES = 5;

    /**
     * Registra una nota interna o envía una respuesta al ciudadano.
     */
    public function store(Request $request, Pqrs $pqrs, PqrsService $service): RedirectResponse
    {
        $receivedAt = ($pqrs->received_at ?? $pqrs->created_at)->copy()->startOfMinute();
        // Las que llegaron por buzón, correo o escrito (o sin correo) exigen
        // la fecha real en que se le respondió al usuario.
        $needsDate = $request->input('type') === PqrsActivity::TYPE_RESPONSE && $pqrs->asksResponseDate();

        $data = $request->validate([
            'type' => ['required', Rule::in([PqrsActivity::TYPE_NOTE, PqrsActivity::TYPE_RESPONSE])],
            'body' => ['required', 'string', 'min:5', 'max:10000'],
            'responded_at' => [$needsDate ? 'required' : 'nullable', 'date', 'before_or_equal:now', 'after_or_equal:'.$receivedAt->toDateTimeString()],
            ...UploadLimits::rules('attachments', self::MAX_FILES),
        ], [
            ...UploadLimits::messages('attachments', self::MAX_FILES),
            'responded_at.required' => 'Indica la fecha y hora en que se le respondió al usuario.',
            'responded_at.before_or_equal' => 'La fecha de respuesta no puede ser futura.',
            'responded_at.after_or_equal' => 'La fecha de respuesta no puede ser anterior a la de recibido.',
        ], ['body' => 'mensaje', 'attachments.*' => 'archivo adjunto', 'responded_at' => 'fecha de respuesta']);

        /** @var Tenant $tenant */
        $tenant = tenant();
        $user = $request->user();

        // Solo el responsable (o un administrador) responde al ciudadano.
        // Quien no lo es debe asumirla («take»): el formulario se lo pregunta
        // antes de enviar, y el servicio lo hace junto con la respuesta.
        $service->addActivity(
            $tenant,
            $pqrs,
            $user,
            $data['type'],
            $data['body'],
            array_values($request->file('attachments', [])),
            take: $request->boolean('take'),
            respondedAt: filled($data['responded_at'] ?? null) ? Carbon::parse($data['responded_at']) : null,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => match (true) {
                $data['type'] !== PqrsActivity::TYPE_RESPONSE => 'Nota interna registrada.',
                $pqrs->requester_email !== null => 'Respuesta registrada. El correo al ciudadano sale en unos minutos.',
                $pqrs->tracking_code !== null => 'Respuesta registrada. No dejó correo: puede verla en la consulta pública con su código.',
                default => 'Respuesta registrada. No dejó correo: no se le envió nada, entrégale la respuesta por otro medio.',
            },
        ]);

        return back();
    }
}
