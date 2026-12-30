import { Link, usePage } from '@inertiajs/react';
import {
    ExternalLink,
    FilePlus2,
    FileSpreadsheet,
    Inbox,
    LayoutGrid,
    LifeBuoy,
    Smile,
    UserCheck,
} from 'lucide-react';
import { NavMain } from '@/components/nav-main';
import { PanelBrand } from '@/components/panel/panel-brand';
import { PanelSidebarUser } from '@/components/panel/panel-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { initials } from '@/lib/format';
import admin from '@/routes/tenant/admin';
import type { NavItem } from '@/types';

/**
 * Menú del panel de una empresa. Los agentes ven la gestión de sus PQRSF
 * y las encuestas de sus sedes; el administrador de empresa además ve el
 * informe mensual.
 */
export function TenantAdminSidebar() {
    const page = usePage();
    const { tenant, auth } = page.props;
    const { currentUrl } = useCurrentUrl();
    const isMine = page.url.includes('assigned=me');

    const management: NavItem[] = [
        {
            title: 'Resumen',
            href: admin.dashboard(),
            icon: LayoutGrid,
            isActive: currentUrl === '/admin',
        },
        {
            title: 'Mis PQRSF',
            href: admin.pqrs.index({ query: { assigned: 'me' } }),
            icon: UserCheck,
            isActive: currentUrl === '/admin/pqrs' && isMine,
        },
        {
            title: 'Solicitudes PQRSF',
            href: admin.pqrs.index(),
            icon: Inbox,
            isActive:
                currentUrl.startsWith('/admin/pqrs') &&
                currentUrl !== '/admin/pqrs/registrar' &&
                !isMine,
        },
        // Los profesionales de cada sede registran las que llegan por buzón,
        // correo o escrito, y las dejan abiertas para gestionarlas después.
        ...(auth.can_register_pqrs
            ? [
                  {
                      title: 'Registrar PQRSF',
                      href: admin.pqrs.create(),
                      icon: FilePlus2,
                      isActive: currentUrl === '/admin/pqrs/registrar',
                  },
              ]
            : []),
    ];

    // Solo el administrador de empresa. Los usuarios, sedes, catálogos, plazos y
    // colores los gestiona el super administrador desde el panel central.
    const administration: NavItem[] =
        auth.user?.role === 'admin'
            ? [
                  {
                      title: 'Informe mensual',
                      href: admin.reports.index(),
                      icon: FileSpreadsheet,
                      isActive: currentUrl.startsWith('/admin/informes'),
                  },
              ]
            : [];

    // El agente solo ve los resultados y el QR de sus sedes.
    const surveys: NavItem = {
        title: 'Encuestas',
        href: admin.surveys.index(),
        icon: Smile,
        isActive: currentUrl.startsWith('/admin/encuestas'),
    };

    // Mesa de ayuda de TIC: para todos (administrador y agentes).
    const support: NavItem[] = [
        {
            title: 'Mesa de ayuda',
            href: admin.help(),
            icon: LifeBuoy,
            isActive: currentUrl.startsWith('/admin/ayuda'),
        },
    ];

    return (
        <Sidebar collapsible="icon" variant="floating">
            <SidebarHeader className="p-3">
                <Link href={admin.dashboard()} prefetch>
                    <PanelBrand
                        name={tenant?.name ?? ''}
                        tag="PQRSF"
                        logoUrl={tenant?.theme.logo_url}
                        className="group-data-[collapsible=icon]:hidden"
                    />
                    <span className="hidden size-8 items-center justify-center rounded-lg bg-black/25 text-xs font-bold text-(--panel-fg) group-data-[collapsible=icon]:flex">
                        {initials(tenant?.name ?? '')}
                    </span>
                </Link>
            </SidebarHeader>

            <SidebarContent className="gap-2 pt-2">
                <NavMain items={management} label="Gestión" />
                {administration.length > 0 ? (
                    <NavMain items={[...administration, surveys]} label="Administración" />
                ) : (
                    <NavMain items={[surveys]} label="Satisfacción" />
                )}
                <NavMain items={support} label="Soporte" />
                <SidebarGroup className="px-2 py-1">
                    <SidebarGroupLabel className="text-[11px] font-bold tracking-[0.16em] text-sidebar-foreground/70 uppercase">
                        Portal
                    </SidebarGroupLabel>
                    <SidebarMenu>
                        <SidebarMenuItem>
                            <SidebarMenuButton
                                asChild
                                tooltip={{ children: 'Ver portal público' }}
                                className="h-11 rounded-xl px-3 text-[15px] font-semibold [&>svg]:size-5"
                            >
                                <a href="/" target="_blank" rel="noreferrer">
                                    <ExternalLink />
                                    <span>Ver portal público</span>
                                </a>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    </SidebarMenu>
                </SidebarGroup>
            </SidebarContent>

            <SidebarFooter className="p-3">
                <PanelSidebarUser />
            </SidebarFooter>
        </Sidebar>
    );
}
