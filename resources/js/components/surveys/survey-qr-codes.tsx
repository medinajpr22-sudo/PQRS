import { Check, Copy, Download, ExternalLink } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import type { SurveyLink } from '@/types';

/**
 * Enlace y código QR de la encuesta para cada sede (para imprimir y poner
 * en la sala de espera, o abrir en una tableta).
 */
export function SurveyQrCodes({
    links,
    title,
    enabled = true,
}: {
    links: SurveyLink[];
    /** Título que va en la imagen descargable. */
    title: string;
    enabled?: boolean;
}) {
    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-base">Enlaces y códigos QR</CardTitle>
                <CardDescription>
                    Cada sede tiene su enlace: al abrirlo, la sede ya viene elegida.
                    Descarga el QR para imprimirlo o ábrelo en una tableta de la sala
                    de espera.
                    {!enabled && ' La encuesta está apagada: los enlaces no reciben respuestas.'}
                </CardDescription>
            </CardHeader>
            <CardContent>
                {links.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        La empresa no tiene un dominio configurado.
                    </p>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {links.map((link) => (
                            <QrCard key={link.url} link={link} title={title} />
                        ))}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

function QrCard({ link, title }: { link: SurveyLink; title: string }) {
    const [src, setSrc] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        let active = true;

        QRCode.toDataURL(link.url, { width: 320, margin: 1, errorCorrectionLevel: 'M' })
            .then((url) => active && setSrc(url))
            .catch(() => active && setSrc(null));

        return () => {
            active = false;
        };
    }, [link.url]);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(link.url);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            window.prompt('Copia el enlace:', link.url);
        }
    };

    return (
        <div className="flex flex-col items-center gap-3 rounded-xl border p-4 text-center">
            <div className="flex size-40 items-center justify-center rounded-lg bg-white p-2">
                {src ? (
                    <img src={src} alt={`Código QR de ${link.label}`} className="size-full" />
                ) : (
                    <span className="text-xs text-muted-foreground">Generando…</span>
                )}
            </div>
            <div className="w-full min-w-0">
                <p className="font-medium">{link.label}</p>
                <p className="truncate font-mono text-xs text-muted-foreground" title={link.url}>
                    {link.url}
                </p>
            </div>
            <div className="flex flex-wrap justify-center gap-1">
                <Button type="button" size="sm" variant="outline" onClick={() => downloadPoster(link, title)}>
                    <Download />
                    QR
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={copy}>
                    {copied ? <Check /> : <Copy />}
                    {copied ? 'Copiado' : 'Copiar'}
                </Button>
                <Button type="button" size="sm" variant="ghost" asChild>
                    <a href={link.url} target="_blank" rel="noreferrer">
                        <ExternalLink />
                        Abrir
                    </a>
                </Button>
            </div>
        </div>
    );
}

/** PNG listo para imprimir: título, QR grande y nombre de la sede. */
async function downloadPoster(link: SurveyLink, title: string) {
    const qr = document.createElement('canvas');
    await QRCode.toCanvas(qr, link.url, { width: 900, margin: 2, errorCorrectionLevel: 'M' });

    const canvas = document.createElement('canvas');
    canvas.width = 1000;
    canvas.height = 1300;
    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#18181b';
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px system-ui, sans-serif';
    wrap(ctx, title, 500, 110, 900, 62);
    ctx.drawImage(qr, 50, 200, 900, 900);
    ctx.font = '600 46px system-ui, sans-serif';
    wrap(ctx, link.label, 500, 1170, 900, 54);
    ctx.font = '28px system-ui, sans-serif';
    ctx.fillStyle = '#52525b';
    ctx.fillText(link.url, 500, 1260, 940);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `QR-encuesta-${slug(link.label)}.png`;
    a.click();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lineHeight: number) {
    const words = text.split(/\s+/);
    let line = '';
    let lines = 0;

    for (const word of words) {
        const next = line ? `${line} ${word}` : word;

        if (ctx.measureText(next).width > max && line && lines < 1) {
            ctx.fillText(line, x, y + lines * lineHeight, max);
            line = word;
            lines++;
        } else {
            line = next;
        }
    }

    ctx.fillText(line, x, y + lines * lineHeight, max);
}

function slug(text: string): string {
    return (
        text
            .normalize('NFD')
            .replace(/[̀-ͯ]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'general'
    );
}
