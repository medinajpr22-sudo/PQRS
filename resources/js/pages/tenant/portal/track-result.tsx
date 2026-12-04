import { Head, Link } from '@inertiajs/react';
import { Download, FileText, MessageSquareReply, Search } from 'lucide-react';
import { PortalCard } from '@/components/portal/portal-card';
import { StatusBadge } from '@/components/pqrs/status-badge';
import { StatusSteps } from '@/components/pqrs/status-steps';
import { Button } from '@/components/ui/button';
import { useT } from '@/i18n';
import type { MessageKey } from '@/i18n';
import { formatDate, formatDateTime, formatFileSize } from '@/lib/format';
import {
    attachment as attachmentRoute,
    forget,
} from '@/routes/tenant/tracking';
import type { PqrsActivityItem, PqrsStatus } from '@/types';

type Props = {
    pqrs: {
        radicado: string;
        type: string;
        sede: string | null;
        risk: string | null;
        status: PqrsStatus;
        status_label: string;
        subject: string;
        requester_name: string;
        created_at: string;
        due_at: string | null;
        responded_at: string | null;
        activities: PqrsActivityItem[];
    };
    /** Minutos que dura el acceso a la consulta. */
    accessMinutes: number;
};

const ACTIVITY_LABEL: Record<PqrsActivityItem['type'], MessageKey> = {
    created: 'result.activity.created',
    status_changed: 'result.activity.status_changed',
    note: 'result.activity.note',
    response: 'result.activity.response',
    type_changed: 'result.activity.type_changed',
    // Las asignaciones y traslados de sede son internos y nunca llegan al
    // portal; se dejan por completitud del tipo.
    assigned: 'result.activity.assigned',
    sede_changed: 'result.activity.sede_changed',
};

export default function TrackResult({ pqrs, accessMinutes }: Props) {
    const t = useT();

    return (
        <>
            <Head title={t('common.radicado_title', { radicado: pqrs.radicado })} />

            <div className="space-y-5">
                <PortalCard>
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div>
                            <p className="text-xs font-medium tracking-wider text-zinc-500 uppercase">
                                {t('result.radicado')}
                            </p>
                            <p className="font-mono text-2xl font-bold text-(--brand)">
                                {pqrs.radicado}
                            </p>
                            <p className="mt-1 text-sm text-zinc-600">
                                {pqrs.type}
                                {pqrs.sede
                                    ? ` · ${t('result.sede', { sede: pqrs.sede })}`
                                    : ''}
                                {pqrs.risk ? ` · ${pqrs.risk}` : ''} ·{' '}
                                {pqrs.subject}
                            </p>
                        </div>
                        <StatusBadge
                            status={pqrs.status}
                            label={pqrs.status_label}
                            className="self-start text-sm"
                        />
                    </div>

                    <div className="mt-8">
                        <StatusSteps status={pqrs.status} />
                    </div>

                    <dl className="mt-8 grid gap-3 text-sm sm:grid-cols-3">
                        <div className="rounded-lg bg-zinc-50 p-3">
                            <dt className="text-xs text-zinc-500">
                                {t('result.created')}
                            </dt>
                            <dd className="font-medium">
                                {formatDate(pqrs.created_at)}
                            </dd>
                        </div>
                        <div className="rounded-lg bg-zinc-50 p-3">
                            <dt className="text-xs text-zinc-500">
                                {t('common.due_date')}
                            </dt>
                            <dd className="font-medium">
                                {formatDate(pqrs.due_at)}
                            </dd>
                        </div>
                        <div className="rounded-lg bg-zinc-50 p-3">
                            <dt className="text-xs text-zinc-500">
                                {t('result.responded')}
                            </dt>
                            <dd className="font-medium">
                                {pqrs.responded_at
                                    ? formatDate(pqrs.responded_at)
                                    : t('result.pending')}
                            </dd>
                        </div>
                    </dl>
                </PortalCard>

                <PortalCard title={t('result.history')}>
                    <ol className="space-y-5">
                        {pqrs.activities.map((a) => (
                            <li key={a.id} className="flex gap-3">
                                <span
                                    className={
                                        a.type === 'response'
                                            ? 'flex size-8 shrink-0 items-center justify-center rounded-full bg-(--brand) text-(--brand-fg)'
                                            : 'flex size-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-500'
                                    }
                                >
                                    {a.type === 'response' ? (
                                        <MessageSquareReply className="size-4" />
                                    ) : (
                                        <FileText className="size-4" />
                                    )}
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-medium">
                                        {t(ACTIVITY_LABEL[a.type])}
                                        <span className="ml-2 text-xs font-normal text-zinc-500">
                                            {formatDateTime(a.created_at)}
                                        </span>
                                    </p>
                                    {a.body && (
                                        <p
                                            className={
                                                a.type === 'response'
                                                    ? 'mt-2 rounded-xl border border-zinc-200 bg-(--brand-soft) p-4 text-sm whitespace-pre-line text-zinc-800'
                                                    : 'mt-0.5 text-sm whitespace-pre-line text-zinc-600'
                                            }
                                        >
                                            {a.body}
                                        </p>
                                    )}
                                    {a.attachments.length > 0 && (
                                        <ul className="mt-2 flex flex-wrap gap-2">
                                            {a.attachments.map((f) => (
                                                <li key={f.id}>
                                                    <a
                                                        href={
                                                            attachmentRoute({
                                                                pqrs: pqrs.radicado,
                                                                attachment:
                                                                    f.id,
                                                            }).url
                                                        }
                                                        className="inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs hover:bg-zinc-50"
                                                    >
                                                        <Download className="size-3.5" />
                                                        {f.name}
                                                        <span className="text-zinc-400">
                                                            {formatFileSize(
                                                                f.size,
                                                            )}
                                                        </span>
                                                    </a>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ol>
                </PortalCard>

                <div className="flex flex-col items-center gap-2">
                    {/* Cierra el acceso: en un computador compartido, quien
                        llegue después no puede volver atrás y verla. */}
                    <Button variant="outline" asChild>
                        <Link
                            href={forget.url(pqrs.radicado)}
                            method="post"
                            as="button"
                        >
                            <Search />
                            {t('result.close')}
                        </Link>
                    </Button>
                    <p className="text-center text-xs text-zinc-500">
                        {t('result.close_hint', { minutes: accessMinutes })}
                    </p>
                </div>
            </div>
        </>
    );
}

TrackResult.layout = {
    active: 'track',
    title: 'result.layout_title',
};
