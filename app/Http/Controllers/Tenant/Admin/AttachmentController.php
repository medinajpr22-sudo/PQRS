<?php

namespace App\Http\Controllers\Tenant\Admin;

use App\Http\Controllers\Controller;
use App\Models\Pqrs;
use App\Models\PqrsAttachment;
use App\Support\SpreadsheetPreview;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Archivos de una PQRSF: descarga y vista previa en el panel.
 */
class AttachmentController extends Controller
{
    /** Lo único que el navegador puede abrir en la página (nunca HTML ni SVG). */
    private const INLINE = ['application/pdf', 'image/jpeg', 'image/png'];

    public function __invoke(Pqrs $pqrs, PqrsAttachment $attachment): StreamedResponse
    {
        return Storage::disk('local')->download($attachment->path, $attachment->original_name);
    }

    /**
     * PDF e imágenes se muestran tal cual; de un Excel, sus primeras filas.
     * Los de Word los convierte el navegador a partir de la descarga.
     */
    public function preview(Pqrs $pqrs, PqrsAttachment $attachment): StreamedResponse|JsonResponse
    {
        $disk = Storage::disk('local');
        abort_unless($disk->exists($attachment->path), 404);

        if (strtolower(pathinfo($attachment->path, PATHINFO_EXTENSION)) === 'xlsx') {
            return response()->json(
                ['sheets' => SpreadsheetPreview::read($disk->path($attachment->path))],
                headers: ['Cache-Control' => 'no-store, private'],
            );
        }

        abort_unless(in_array($attachment->mime_type, self::INLINE, true), 415);

        return $disk->response($attachment->path, $attachment->original_name, [
            'Content-Type' => $attachment->mime_type,
            'Cache-Control' => 'no-store, private',
            // Se abre dentro del panel (ver SecurityHeaders).
            'X-Frame-Options' => 'SAMEORIGIN',
        ]);
    }
}
