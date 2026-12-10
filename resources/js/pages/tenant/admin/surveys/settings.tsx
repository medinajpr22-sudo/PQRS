import { Head, Link } from '@inertiajs/react';
import { BarChart3 } from 'lucide-react';
import { PageHeader } from '@/components/pqrs/page-header';
import { SurveyEditor } from '@/components/surveys/survey-editor';
import { SurveyQrCodes } from '@/components/surveys/survey-qr-codes';
import { Button } from '@/components/ui/button';
import admin from '@/routes/tenant/admin';
import type { SurveyEditorProps } from '@/types';

/**
 * Preguntas de la encuesta de satisfacción y QR por sede.
 */
export default function SurveySettings({
    survey,
    defaults,
    maxCustom,
    links,
}: SurveyEditorProps) {
    return (
        <>
            <Head title="Preguntas de la encuesta" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Preguntas y QR de la encuesta"
                    description="Ajusta las preguntas, crea las tuyas y descarga el código QR de cada sede."
                    actions={
                        <Button variant="outline" asChild>
                            <Link href={admin.surveys.index.url()}>
                                <BarChart3 />
                                Ver resultados
                            </Link>
                        </Button>
                    }
                />

                <div className="grid gap-6 2xl:grid-cols-5">
                    <div className="2xl:col-span-3">
                        <SurveyEditor
                            survey={survey}
                            defaults={defaults}
                            maxCustom={maxCustom}
                            submitUrl={admin.surveys.update.url()}
                        />
                    </div>
                    <div className="2xl:col-span-2">
                        <SurveyQrCodes links={links} title={survey.title} enabled={survey.enabled} />
                    </div>
                </div>
            </div>
        </>
    );
}

SurveySettings.layout = {
    breadcrumbs: [
        { title: 'Resumen', href: admin.dashboard() },
        { title: 'Encuestas', href: admin.surveys.index() },
        { title: 'Preguntas y QR', href: admin.surveys.edit() },
    ],
};
