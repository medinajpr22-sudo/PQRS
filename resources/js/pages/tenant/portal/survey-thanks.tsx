import { Head, Link } from '@inertiajs/react';
import { HeartHandshake, RotateCcw } from 'lucide-react';
import { PortalCard } from '@/components/portal/portal-card';
import { Button } from '@/components/ui/button';
import { useT } from '@/i18n';

type Props = {
    title: string;
    message: string;
    sedeParam: string | null;
};

export default function SurveyThanks({ title, message, sedeParam }: Props) {
    const t = useT();
    const again = sedeParam
        ? `/encuesta?sede=${encodeURIComponent(sedeParam)}`
        : '/encuesta';

    return (
        <>
            <Head title={title} />

            <PortalCard className="text-center">
                <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-(--brand)/10 text-(--brand)">
                    <HeartHandshake className="size-8" />
                </div>
                <h1 className="mt-4 text-2xl font-semibold tracking-tight">
                    {t('survey.thanks.title')}
                </h1>
                <p className="mx-auto mt-2 max-w-md text-zinc-600">{message}</p>

                <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
                    <Button
                        asChild
                        className="bg-(--brand) text-(--brand-fg) hover:bg-(--brand)/90"
                    >
                        <Link href={again}>
                            <RotateCcw />
                            {t('survey.thanks.again')}
                        </Link>
                    </Button>
                    <Button variant="outline" asChild>
                        <Link href="/">{t('survey.thanks.home')}</Link>
                    </Button>
                </div>
            </PortalCard>
        </>
    );
}

SurveyThanks.layout = {
    title: 'survey.layout_title',
};
