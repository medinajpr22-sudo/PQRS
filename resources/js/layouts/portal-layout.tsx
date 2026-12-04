import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { PortalShell } from '@/components/portal/portal-shell';
import { htmlLocale, isMessageKey, translate } from '@/i18n';
import { setDateLocale } from '@/lib/format';

type Props = {
    children: ReactNode;
    title?: string;
    description?: string;
    active?: 'home' | 'create' | 'track';
};

/**
 * Layout del portal público. El diseño (corporativo, moderno o minimalista),
 * colores, tipografía y logo vienen de la configuración de cada empresa.
 */
export default function PortalLayout({
    children,
    title,
    description,
    active,
}: Props) {
    const { tenant } = usePage().props;
    const locale = tenant?.locale ?? 'es';

    // Fechas en el formato del idioma de la empresa.
    setDateLocale(htmlLocale(locale));

    if (!tenant) {
        return <>{children}</>;
    }

    // Las páginas indican su título como clave de traducción.
    const text = (value?: string) =>
        value && isMessageKey(value) ? translate(locale, value) : value;

    return (
        <PortalShell
            tenantName={tenant.name}
            theme={tenant.theme}
            title={text(title)}
            description={text(description)}
            active={active}
        >
            {children}
        </PortalShell>
    );
}
