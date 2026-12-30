/**
 * Reduce una imagen de la marca antes de subirla cuando pesa más de lo
 * permitido. Sin esto, un par de fotos de cámara superan lo que acepta el
 * servidor en un solo envío y nginx responde «413 Request Entity Too Large».
 */
import { formatKb } from '@/lib/upload-limits';

export type ImageLimits = {
    /** Máximo que acepta el servidor para esta imagen, en KB. */
    maxKb: number;
    /** Lado más largo al reducirla, en px. */
    maxSide: number;
    /** Fotos: JPG. Logos e íconos: PNG, para conservar la transparencia. */
    output: 'image/jpeg' | 'image/png';
};

/** Devuelve la imagen lista para subir, o lanza un error con el motivo. */
export async function fitImage(
    file: File,
    { maxKb, maxSide, output }: ImageLimits,
): Promise<File> {
    const maxBytes = maxKb * 1024;

    if (file.size <= maxBytes) {
        return file;
    }

    const bitmap = await createImageBitmap(file).catch(() => null);

    if (!bitmap) {
        throw new Error(
            `No se pudo leer «${file.name}». Usa una imagen PNG, JPG o WEBP.`,
        );
    }

    try {
        let side = Math.min(maxSide, Math.max(bitmap.width, bitmap.height));

        for (let attempt = 0; attempt < 5; attempt++) {
            const blob = await draw(bitmap, side, output);

            if (blob && blob.size <= maxBytes) {
                const extension = output === 'image/png' ? 'png' : 'jpg';
                const name = file.name.replace(/\.[^.]+$/, '');

                return new File([blob], `${name}.${extension}`, {
                    type: output,
                });
            }

            side = Math.round(side * 0.7);
        }
    } finally {
        bitmap.close();
    }

    throw new Error(
        `«${file.name}» pesa ${formatKb(Math.ceil(file.size / 1024))} y no se pudo reducir a ${formatKb(maxKb)}. Usa una imagen más liviana.`,
    );
}

function draw(
    bitmap: ImageBitmap,
    side: number,
    output: ImageLimits['output'],
): Promise<Blob | null> {
    const scale = side / Math.max(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));

    const context = canvas.getContext('2d');

    if (!context) {
        return Promise.resolve(null);
    }

    if (output === 'image/jpeg') {
        // El JPG no tiene transparencia: sin esto quedaría en negro.
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
    }

    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    return new Promise((resolve) => canvas.toBlob(resolve, output, 0.88));
}
