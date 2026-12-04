<?php

namespace App\Notifications;

use App\Models\Pqrs;
use App\Models\PqrsActivity;
use App\Models\PqrsAttachment;
use App\Models\Tenant;
use App\Support\MailBranding;
use App\Support\MailText;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Facades\Storage;

/**
 * Le lleva al ciudadano la respuesta completa, con sus archivos adjuntos.
 * Se envía por cola, con reintentos (ver PqrsReceivedNotification).
 */
class PqrsRespondedNotification extends QueuedMailNotification
{
    public function __construct(public Pqrs $pqrs, public PqrsActivity $activity, public Tenant $tenant)
    {
        $this->afterCommit();
        // En el idioma del portal de la empresa, aunque la respuesta se
        // envíe desde el panel (que está en español).
        $this->locale($tenant->portalLocale());
    }

    public function toMail(object $notifiable): MailMessage
    {
        $note = null;
        $mail = $this->newMessage($this->tenant, replyToCompany: true)
            ->subject(__('portal.mail.responded.subject', ['radicado' => $this->pqrs->radicado]))
            ->greeting($this->pqrs->is_anonymous ? __('portal.mail.hello_generic') : __('portal.mail.hello', ['name' => MailText::inert($this->pqrs->requester_name)]))
            ->line(__('portal.mail.responded.intro'));

        $files = $this->activity->attachments()->get();

        if ($files->isNotEmpty()) {
            $disk = Storage::disk('local');
            // Por encima del tope, los adjuntos se descargan desde la consulta.
            // El logo incrustado también viaja en el correo y cuenta.
            $logo = MailBranding::embeddableLogo($this->tenant);
            $budget = (int) config('pqrs.mail.max_attachments_kb') * 1024 - ($logo !== null ? (int) filesize($logo['path']) : 0);
            $fits = $files->sum('size') <= $budget
                && $files->every(fn (PqrsAttachment $f) => $disk->exists($f->path));

            if ($fits) {
                foreach ($files as $file) {
                    $mail->attach($disk->path($file->path), array_filter(['as' => $file->original_name, 'mime' => $file->mime_type]));
                }

                $note = __($files->count() === 1 ? 'portal.mail.responded.attached_one' : 'portal.mail.responded.attached_many');
            } else {
                $note = __('portal.mail.responded.attached_portal');
            }
        }

        return $mail
            ->markdown('notifications::email', [
                'details' => [
                    __('portal.mail.responded.radicado') => $this->pqrs->radicado,
                    __('portal.mail.responded.subject_label') => MailText::inert($this->pqrs->subject),
                ],
                'quote' => (string) $this->activity->body,
                'quoteNote' => $note,
            ])
            ->action(__('portal.mail.responded.action'), $this->tenant->portalUrl().'/consultar?radicado='.urlencode($this->pqrs->radicado))
            ->line(__('portal.mail.responded.outro'))
            ->salutation(__('portal.mail.regards')."\n{$this->tenant->name}");
    }
}
