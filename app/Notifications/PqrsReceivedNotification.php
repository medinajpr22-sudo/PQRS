<?php

namespace App\Notifications;

use App\Models\Pqrs;
use App\Models\Tenant;
use App\Support\CompanyMessages;
use App\Support\MailText;
use Illuminate\Notifications\Messages\MailMessage;

/**
 * Se envía por cola: si el servidor de correo falla, se reintenta y el
 * ciudadano no tiene que esperar el envío para ver su radicado.
 * (La cola sabe de qué empresa es cada correo gracias a QueueTenancyBootstrapper.)
 */
class PqrsReceivedNotification extends QueuedMailNotification
{
    public function __construct(public Pqrs $pqrs, public Tenant $tenant)
    {
        $this->afterCommit();
        // En el idioma del portal de la empresa.
        $this->locale($tenant->portalLocale());
    }

    public function toMail(object $notifiable): MailMessage
    {
        $pqrs = $this->pqrs->loadMissing('sede');

        $date = fn ($d) => $d?->locale(app()->getLocale())->isoFormat('LL');

        // Textos propios de la empresa (Panel → Correos y plantillas), con
        // sus variables; vacíos, los de la plataforma.
        $texts = CompanyMessages::for($this->tenant)['received'];
        $values = [
            'nombre' => $pqrs->is_anonymous ? '' : MailText::inert($pqrs->requester_name),
            'radicado' => $pqrs->radicado,
            'empresa' => $this->tenant->name,
            'tipo' => $this->tenant->pqrsTypeLabel($pqrs->type),
            'asunto' => MailText::inert($pqrs->subject),
            'fecha' => (string) $date($pqrs->created_at),
            'sede' => (string) $pqrs->sede?->name,
        ];
        $paragraphs = fn (string $custom, string $default) => $custom !== ''
            ? CompanyMessages::paragraphs(CompanyMessages::fill($custom, $values))
            : [$default];

        $message = $this->newMessage($this->tenant, replyToCompany: true)
            ->subject(__('portal.mail.received.subject', ['radicado' => $pqrs->radicado]))
            ->greeting($pqrs->is_anonymous ? __('portal.mail.hello_generic') : __('portal.mail.hello', ['name' => MailText::inert($pqrs->requester_name)]));

        foreach ($paragraphs($texts['intro'], __('portal.mail.received.intro')) as $line) {
            $message->line($line);
        }

        $message
            ->markdown('notifications::email', [
                'highlight' => ['label' => __('portal.mail.received.radicado'), 'value' => $pqrs->radicado],
                'details' => [
                    __('portal.mail.received.type') => $this->tenant->pqrsTypeLabel($pqrs->type).($pqrs->risk_level ? ' · '.$pqrs->risk_level->label() : ''),
                    __('portal.mail.received.sede') => $pqrs->sede?->name,
                    __('portal.mail.received.subject_label') => MailText::inert($pqrs->subject),
                    __('portal.mail.received.created') => $date($pqrs->created_at),
                    __('portal.mail.received.due') => $date($pqrs->due_at),
                ],
            ])
            ->action(__('portal.mail.received.action'), $this->tenant->portalUrl().'/consultar?radicado='.urlencode($pqrs->radicado));

        foreach ($paragraphs($texts['outro'], __('portal.mail.received.outro')) as $line) {
            $message->line($line);
        }

        return $message->salutation($texts['signature'] !== ''
            ? CompanyMessages::fill($texts['signature'], $values)
            : __('portal.mail.regards')."\n{$this->tenant->name}");
    }
}
