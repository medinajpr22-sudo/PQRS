import { usePage } from '@inertiajs/react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { NotificationsBell } from '@/components/panel/notifications-bell';
import { PanelMascot } from '@/components/panel/panel-mascot';
import { PanelHeaderUser } from '@/components/panel/panel-user';
import { ThemeToggle } from '@/components/panel/theme-toggle';
import { SidebarTrigger } from '@/components/ui/sidebar';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const { context } = usePage().props;

    return (
        <header className="sticky top-0 z-20 bg-background px-4 pt-3 pb-1 md:px-6">
            <div className="flex h-16 items-center justify-between gap-3 rounded-2xl border bg-card px-3 shadow-sm md:px-4">
                <div className="flex min-w-0 items-center gap-2">
                    <SidebarTrigger className="-ml-1" />
                    <Breadcrumbs breadcrumbs={breadcrumbs} />
                </div>
                <PanelHeaderUser
                    before={
                        <>
                            {context === 'tenant' && <PanelMascot />}
                            <ThemeToggle />
                            {context === 'tenant' && <NotificationsBell />}
                        </>
                    }
                />
            </div>
        </header>
    );
}
