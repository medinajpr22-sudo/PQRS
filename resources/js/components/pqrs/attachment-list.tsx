import {
    Download,
    ExternalLink,
    Eye,
    File as FileIcon,
    FileImage,
    FileSpreadsheet,
    FileText,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { formatFileSize } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { AttachmentItem } from '@/types';

type Kind = 'pdf' | 'image' | 'word' | 'excel' | 'other';

type Sheet = { name: string; rows: string[][]; truncated: boolean };

const KINDS: Record<Kind, { icon: typeof FileIcon; className: string }> = {
    pdf: {
        icon: FileText,
        className: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
    },
    image: {
        icon: FileImage,
        className:
            'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
    },
    word: {
        icon: FileText,
        className:
            'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
    },
    excel: {
        icon: FileSpreadsheet,
        className:
            'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
    },
    other: { icon: FileIcon, className: 'bg-muted text-muted-foreground' },
};

/** Según el tipo que detectó el servidor; en Word y Excel, también el nombre. */
function kindOf(file: AttachmentItem): Kind {
    const mime = file.mime_type ?? '';

    if (mime === 'application/pdf') return 'pdf';
    if (mime === 'image/jpeg' || mime === 'image/png') return 'image';
    if (mime.includes('wordprocessingml') || /\.docx$/i.test(file.name))
        return 'word';
    if (mime.includes('spreadsheetml') || /\.xlsx$/i.test(file.name))
        return 'excel';

    return 'other';
}

/**
 * Archivos de una PQRSF: un clic los muestra sin salir de la página, y el
 * botón de al lado los descarga.
 */
export function AttachmentList({
    files,
    urlFor,
    previewUrlFor,
}: {
    files: AttachmentItem[];
    urlFor: (id: number) => string;
    previewUrlFor: (id: number) => string;
}) {
    const [open, setOpen] = useState<AttachmentItem | null>(null);

    return (
        <>
            <ul className="flex flex-wrap gap-2">
                {files.map((f) => {
                    const kind = KINDS[kindOf(f)];

                    return (
                        <li
                            key={f.id}
                            className="flex max-w-full items-center overflow-hidden rounded-xl border bg-card"
                        >
                            <button
                                type="button"
                                onClick={() => setOpen(f)}
                                className="flex min-w-0 items-center gap-2.5 py-2 pr-3 pl-2 text-left transition-colors hover:bg-muted"
                                title={`Ver ${f.name}`}
                            >
                                <span
                                    className={cn(
                                        'flex size-9 shrink-0 items-center justify-center rounded-lg',
                                        kind.className,
                                    )}
                                >
                                    <kind.icon className="size-4.5" />
                                </span>
                                <span className="min-w-0">
                                    <span className="block max-w-48 truncate text-xs font-medium">
                                        {f.name}
                                    </span>
                                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                        <Eye className="size-3" />
                                        Ver · {formatFileSize(f.size)}
                                    </span>
                                </span>
                            </button>
                            <a
                                href={urlFor(f.id)}
                                aria-label={`Descargar ${f.name}`}
                                title="Descargar"
                                className="flex self-stretch border-l px-3 transition-colors hover:bg-muted"
                            >
                                <Download className="size-4 self-center" />
                            </a>
                        </li>
                    );
                })}
            </ul>

            <Dialog
                open={open !== null}
                onOpenChange={(v) => !v && setOpen(null)}
            >
                {open && (
                    <DialogContent className="flex h-[92vh] w-[95vw] flex-col gap-3 p-4 sm:max-w-5xl">
                        <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
                            <div className="min-w-0">
                                <DialogTitle className="truncate text-base">
                                    {open.name}
                                </DialogTitle>
                                <DialogDescription>
                                    Vista previa · {formatFileSize(open.size)}
                                </DialogDescription>
                            </div>
                            <div className="flex gap-2">
                                {(kindOf(open) === 'pdf' ||
                                    kindOf(open) === 'image') && (
                                    <Button variant="outline" size="sm" asChild>
                                        <a
                                            href={previewUrlFor(open.id)}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            <ExternalLink />
                                            Abrir en otra pestaña
                                        </a>
                                    </Button>
                                )}
                                <Button size="sm" asChild>
                                    <a href={urlFor(open.id)}>
                                        <Download />
                                        Descargar
                                    </a>
                                </Button>
                            </div>
                        </div>
                        <div className="min-h-0 flex-1 overflow-hidden rounded-xl border bg-muted/40">
                            <Preview
                                key={open.id}
                                file={open}
                                url={urlFor(open.id)}
                                previewUrl={previewUrlFor(open.id)}
                            />
                        </div>
                    </DialogContent>
                )}
            </Dialog>
        </>
    );
}

function Preview({
    file,
    url,
    previewUrl,
}: {
    file: AttachmentItem;
    url: string;
    previewUrl: string;
}) {
    const [failed, setFailed] = useState(false);
    const kind = kindOf(file);

    if (failed || kind === 'other') {
        return (
            <Message>
                No se pudo mostrar este archivo aquí. Descárgalo para abrirlo en
                tu computador.
            </Message>
        );
    }

    switch (kind) {
        case 'pdf':
            return (
                <iframe
                    src={previewUrl}
                    title={file.name}
                    className="size-full bg-white"
                />
            );
        case 'image':
            return (
                <div className="flex size-full items-center justify-center overflow-auto p-4">
                    <img
                        src={previewUrl}
                        alt={file.name}
                        onError={() => setFailed(true)}
                        className="max-h-full max-w-full rounded-lg object-contain shadow"
                    />
                </div>
            );
        case 'word':
            return (
                <WordPreview
                    url={url}
                    name={file.name}
                    onFail={() => setFailed(true)}
                />
            );
        case 'excel':
            return (
                <ExcelPreview url={previewUrl} onFail={() => setFailed(true)} />
            );
    }
}

/**
 * Un Word convertido a página. Lo subió cualquiera: se muestra en un marco
 * aislado (sandbox), sin scripts ni acceso al panel.
 */
function WordPreview({
    url,
    name,
    onFail,
}: {
    url: string;
    name: string;
    onFail: () => void;
}) {
    const [html, setHtml] = useState<string | null>(null);

    useEffect(() => {
        const abort = new AbortController();

        (async () => {
            try {
                const response = await fetch(url, {
                    signal: abort.signal,
                    credentials: 'same-origin',
                });

                if (!response.ok) throw new Error(String(response.status));

                const [arrayBuffer, mammoth] = await Promise.all([
                    response.arrayBuffer(),
                    import('mammoth'),
                ]);
                const result = await mammoth.default.convertToHtml({
                    arrayBuffer,
                });

                if (!abort.signal.aborted) setHtml(result.value);
            } catch {
                if (!abort.signal.aborted) onFail();
            }
        })();

        return () => abort.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [url]);

    if (html === null) return <Loading />;

    if (html.trim() === '')
        return <Message>El documento no tiene texto para mostrar.</Message>;

    return (
        <iframe
            sandbox=""
            title={name}
            className="size-full bg-white"
            srcDoc={`<!doctype html><meta charset="utf-8"><style>body{font:16px/1.6 system-ui,sans-serif;color:#1c1917;max-width:46rem;margin:0 auto;padding:2rem 1.5rem;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{border-collapse:collapse;width:100%}td,th{border:1px solid #d6d3d1;padding:.4rem .6rem;text-align:left}a{color:inherit;pointer-events:none}</style>${html}`}
        />
    );
}

function ExcelPreview({ url, onFail }: { url: string; onFail: () => void }) {
    const [sheets, setSheets] = useState<Sheet[] | null>(null);
    const [active, setActive] = useState(0);

    useEffect(() => {
        const abort = new AbortController();

        fetch(url, {
            signal: abort.signal,
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
        })
            .then((r) =>
                r.ok ? r.json() : Promise.reject(new Error(String(r.status))),
            )
            .then((data: { sheets: Sheet[] }) => setSheets(data.sheets))
            .catch(() => !abort.signal.aborted && onFail());

        return () => abort.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [url]);

    if (sheets === null) return <Loading />;

    const sheet = sheets[active];

    if (!sheet)
        return <Message>El archivo no tiene hojas para mostrar.</Message>;

    return (
        <div className="flex size-full flex-col bg-card">
            {sheets.length > 1 && (
                <div className="flex gap-1 overflow-x-auto border-b p-2">
                    {sheets.map((s, i) => (
                        <Button
                            key={s.name}
                            size="sm"
                            variant={i === active ? 'default' : 'ghost'}
                            onClick={() => setActive(i)}
                        >
                            {s.name}
                        </Button>
                    ))}
                </div>
            )}
            <div className="min-h-0 flex-1 overflow-auto">
                {sheet.rows.length === 0 ? (
                    <Message>Esta hoja está vacía.</Message>
                ) : (
                    <table className="text-sm">
                        <tbody>
                            {sheet.rows.map((row, i) => (
                                <tr
                                    key={i}
                                    className={
                                        i === 0
                                            ? 'bg-muted font-semibold'
                                            : undefined
                                    }
                                >
                                    <td className="border px-2 py-1.5 text-xs text-muted-foreground tabular-nums">
                                        {i + 1}
                                    </td>
                                    {row.map((cell, j) => (
                                        <td
                                            key={j}
                                            className="max-w-80 border px-3 py-1.5 align-top break-words"
                                        >
                                            {cell}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
            {sheet.truncated && (
                <p className="border-t px-3 py-2 text-xs text-muted-foreground">
                    Solo se muestra el comienzo de la hoja. Descarga el archivo
                    para verla completa.
                </p>
            )}
        </div>
    );
}

function Loading() {
    return (
        <Message>
            <Spinner className="size-5" />
            Abriendo el archivo…
        </Message>
    );
}

function Message({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex size-full flex-col items-center justify-center gap-3 p-8 text-center text-sm text-muted-foreground">
            {children}
        </div>
    );
}
