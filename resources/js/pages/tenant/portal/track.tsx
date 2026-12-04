import { Form, Head } from '@inertiajs/react';
import { Search } from 'lucide-react';
import PqrsTrackingController from '@/actions/App/Http/Controllers/Tenant/PqrsTrackingController';
import InputError from '@/components/input-error';
import { PortalCard } from '@/components/portal/portal-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { useT } from '@/i18n';

export default function Track({ radicado }: { radicado: string | null }) {
    const t = useT();

    return (
        <>
            <Head title={t('nav.track')} />

            <PortalCard
                className="mx-auto max-w-xl"
                title={t('track.card.title')}
                description={t('track.card.description')}
            >
                <Form
                    {...PqrsTrackingController.store.form()}
                    className="grid gap-5"
                >
                    {({ processing, errors }) => (
                        <>
                            <div className="grid gap-2">
                                <Label htmlFor="radicado">
                                    {t('common.radicado_number')}
                                </Label>
                                <Input
                                    id="radicado"
                                    name="radicado"
                                    required
                                    autoFocus={!radicado}
                                    defaultValue={radicado ?? undefined}
                                    placeholder={t('track.radicado_placeholder')}
                                    className="font-mono uppercase"
                                    aria-invalid={!!errors.radicado}
                                />
                                <InputError message={errors.radicado} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="email">
                                    {t('track.email_label')}
                                </Label>
                                <Input
                                    id="email"
                                    name="email"
                                    type="text"
                                    placeholder={t('common.email_placeholder')}
                                    required
                                    autoFocus={!!radicado}
                                    autoComplete="email"
                                    aria-invalid={!!errors.email}
                                />
                                <p className="text-xs text-zinc-500">
                                    {t('track.code_hint')}
                                </p>
                                <InputError message={errors.email} />
                            </div>
                            <Button
                                type="submit"
                                size="lg"
                                disabled={processing}
                            >
                                {processing ? <Spinner /> : <Search />}
                                {t('home.track.cta')}
                            </Button>
                        </>
                    )}
                </Form>
            </PortalCard>
        </>
    );
}

Track.layout = {
    active: 'track',
    title: 'track.layout_title',
    description: 'track.layout_description',
};
