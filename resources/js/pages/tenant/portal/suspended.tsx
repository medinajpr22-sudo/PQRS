import { Head } from '@inertiajs/react';
import { PauseCircle } from 'lucide-react';
import { PortalCard } from '@/components/portal/portal-card';
import { useT } from '@/i18n';

export default function Suspended() {
    const t = useT();

    return (
        <>
            <Head title={t('suspended.head')} />
            <PortalCard className="mx-auto max-w-lg text-center">
                <PauseCircle className="mx-auto size-12 text-zinc-400" />
                <h2 className="mt-4 text-xl font-semibold">
                    {t('suspended.title')}
                </h2>
                <p className="mt-2 text-sm text-zinc-500">
                    {t('suspended.text')}
                </p>
            </PortalCard>
        </>
    );
}

Suspended.layout = {
    title: 'suspended.layout_title',
    description: ' ',
};
