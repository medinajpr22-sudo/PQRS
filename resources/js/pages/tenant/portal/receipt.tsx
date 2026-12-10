import { Head, Link } from '@inertiajs/react';
import { CheckCircle2, Copy, Printer, Search } from 'lucide-react';
import { PortalCard } from '@/components/portal/portal-card';
import { Button } from '@/components/ui/button';
import { useClipboard } from '@/hooks/use-clipboard';
import { slaText, useT } from '@/i18n';
import { formatDateTime, formatLongDate } from '@/lib/format';

type Props = {
    receipt: {
        radicado: string;
        type: string;
        sede: string | null;
        risk: string | null;
        subject: string;
        /** Nulo si fue anónima y no dejó correo. */
        email: string | null;
        anonymous?: boolean;
        /** Código para consultar el estado cuando no hay correo. */
        tracking_code?: string | null;
        /** Falso si hoy ya se enviaron varios acuses a ese correo. */
        emailed: boolean;
        created_at: string;
        due_at: string;
        sla: { value: number; unit: string } | null;
    };
};

export default function Receipt({ receipt }: Props) {
    const [copied, copy] = useClipboard();
    const t = useT();

    return (
        <>
            <Head title={t('common.radicado_title', { radicado: receipt.radicado })} />

            <PortalCard className="mx-auto max-w-2xl text-center">
                <span className="portal-pop mx-auto flex size-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                    <CheckCircle2 className="portal-check size-9" />
                </span>
                <h2 className="mt-4 text-2xl font-bold tracking-tight">
                    {t('receipt.title')}
                </h2>
                <p className="mt-1 text-sm text-zinc-500">
                    {t('receipt.keep_number')}{' '}
                    {!receipt.email ? (
                        <>
                            {t('receipt.no_email')}
                        </>
                    ) : receipt.emailed ? (
                        <>
                            {t('receipt.emailed')}{' '}
                            <strong className="text-zinc-700">
                                {receipt.email}
                            </strong>
                            .
                        </>
                    ) : (
                        <>
                            {t('receipt.not_emailed_before')}{' '}
                            <strong className="text-zinc-700">
                                {receipt.email}
                            </strong>
                            {t('receipt.not_emailed_after')}
                        </>
                    )}
                </p>

                <div className="mx-auto mt-6 w-fit rounded-2xl border-2 border-dashed border-(--brand) bg-(--brand-soft) px-8 py-5">
                    <p className="text-xs font-medium tracking-wider text-zinc-500 uppercase">
                        {t('common.radicado_number')}
                    </p>
                    <p className="mt-1 font-mono text-3xl font-bold tracking-wider text-(--brand)">
                        {receipt.radicado}
                    </p>
                    <button
                        type="button"
                        onClick={() => void copy(receipt.radicado)}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900 print:hidden"
                    >
                        <Copy className="size-3.5" />
                        {copied ? t('receipt.copied') : t('receipt.copy')}
                    </button>
                    {receipt.tracking_code && (
                        <>
                            <p className="mt-4 text-xs font-medium tracking-wider text-zinc-500 uppercase">
                                {t('receipt.tracking_code')}
                            </p>
                            <p className="mt-1 font-mono text-xl font-bold tracking-widest text-zinc-800">
                                {receipt.tracking_code}
                            </p>
                        </>
                    )}
                </div>

                <dl className="mt-8 grid gap-4 text-left text-sm sm:grid-cols-2">
                    <Item label={t('receipt.type')} value={receipt.type} />
                    {receipt.sede && (
                        <Item label={t('receipt.sede')} value={receipt.sede} />
                    )}
                    {receipt.risk && (
                        <Item label={t('receipt.risk')} value={receipt.risk} />
                    )}
                    <Item
                        label={t('receipt.created')}
                        value={formatDateTime(receipt.created_at)}
                    />
                    <Item
                        label={t('receipt.subject')}
                        value={receipt.subject}
                        className="sm:col-span-2"
                    />
                    <Item
                        label={t('common.due_date')}
                        value={`${formatLongDate(receipt.due_at)}${receipt.sla ? ` (${slaText(t, receipt.sla.value, receipt.sla.unit)})` : ''}`}
                        className="sm:col-span-2"
                    />
                </dl>

                <div className="mt-8 flex flex-col justify-center gap-2 sm:flex-row print:hidden">
                    <Button asChild>
                        <Link href="/consultar">
                            <Search />
                            {t('nav.track')}
                        </Link>
                    </Button>
                    <Button variant="outline" onClick={() => window.print()}>
                        <Printer />
                        {t('receipt.print')}
                    </Button>
                    <Button variant="ghost" asChild>
                        <Link href="/">{t('receipt.back_home')}</Link>
                    </Button>
                </div>
            </PortalCard>
        </>
    );
}

function Item({
    label,
    value,
    className,
}: {
    label: string;
    value: string;
    className?: string;
}) {
    return (
        <div className={`rounded-lg bg-zinc-50 p-3 ${className ?? ''}`}>
            <dt className="text-xs text-zinc-500">{label}</dt>
            <dd className="mt-0.5 font-medium">{value}</dd>
        </div>
    );
}

Receipt.layout = {
    active: 'create',
    title: 'receipt.layout_title',
    description: 'receipt.layout_description',
};
