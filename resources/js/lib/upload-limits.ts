/**
 * Límites para adjuntar archivos (los manda el servidor: App\Support\UploadLimits).
 * Se revisan en el navegador antes de subir, para avisar con un mensaje
 * claro en vez de esperar a que el servidor rechace el envío.
 */
import { translate } from '@/i18n';
import type { Translate } from '@/i18n';

/** Por defecto en español (el panel); el portal pasa su propio traductor. */
const spanish: Translate = (key, vars) => translate('es', key, vars);

export type UploadRules = {
    /** Máximo por archivo, en KB. */
    max_kb: number;
    /** Máximo de todos los archivos juntos, en KB. */
    max_total_kb: number;
    mimes: string[];
};

/** «5 MB», «1,5 MB» o «500 KB». */
export function formatKb(kb: number): string {
    if (kb < 1024) {
        return `${kb} KB`;
    }

    const mb = Math.round((kb / 1024) * 10) / 10;

    return `${String(mb).replace('.', ',')} MB`;
}

/** «PDF, JPG, PNG · hasta 5 MB cada uno · 10 MB en total». */
export function describeLimits(
    rules: UploadRules,
    t: Translate = spanish,
): string {
    return [
        rules.mimes.join(', ').toUpperCase(),
        t('files.each', { size: formatKb(rules.max_kb) }),
        t('files.total', { size: formatKb(rules.max_total_kb) }),
    ].join(' · ');
}

/**
 * Agrega a la lista los archivos elegidos que cumplen los límites y explica
 * por qué se dejaron por fuera los demás.
 */
export function pickFiles(
    current: File[],
    picked: File[],
    rules: UploadRules,
    maxFiles: number,
    t: Translate = spanish,
): { files: File[]; problems: string[] } {
    const files = [...current];
    const problems: string[] = [];
    const allowed = new Set(rules.mimes.map((m) => m.toLowerCase()));

    for (const file of picked) {
        const extension = file.name.split('.').pop()?.toLowerCase() ?? '';

        if (files.length >= maxFiles) {
            problems.push(
                t(maxFiles === 1 ? 'files.max_one' : 'files.max_many', {
                    count: maxFiles,
                    name: file.name,
                }),
            );
            continue;
        }

        if (!allowed.has(extension)) {
            problems.push(
                t('files.type', {
                    name: file.name,
                    types: rules.mimes.join(', ').toUpperCase(),
                }),
            );
            continue;
        }

        if (file.size > rules.max_kb * 1024) {
            problems.push(
                t('files.too_big', {
                    name: file.name,
                    size: formatKb(Math.ceil(file.size / 1024)),
                    max: formatKb(rules.max_kb),
                }),
            );
            continue;
        }

        const total = files.reduce((sum, f) => sum + f.size, 0) + file.size;

        if (total > rules.max_total_kb * 1024) {
            problems.push(
                t('files.total_exceeded', {
                    name: file.name,
                    max: formatKb(rules.max_total_kb),
                }),
            );
            continue;
        }

        files.push(file);
    }

    return { files, problems };
}
