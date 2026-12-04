import { useState } from 'react';

/**
 * Corazón animado junto al botón de modo claro/oscuro del panel.
 *
 * El GIF vive en public/images/ (se sirve desde la misma app: la política
 * de seguridad solo permite imágenes propias). Si el archivo no está, no
 * se muestra nada. Si la persona pidió reducir el movimiento, se oculta.
 */
export function PanelMascot() {
    const [failed, setFailed] = useState(false);

    if (failed) {
        return null;
    }

    return (
        <img
            src="/images/corazon-animado.gif"
            alt=""
            aria-hidden="true"
            width={40}
            height={40}
            decoding="async"
            onError={() => setFailed(true)}
            className="size-10 shrink-0 object-contain select-none motion-reduce:hidden"
        />
    );
}
