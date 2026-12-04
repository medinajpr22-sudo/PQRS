import type { Auth } from '@/types/auth';
import type { SharedTenant } from '@/types/pqrs';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: Auth;
            sidebarOpen: boolean;
            tenant: SharedTenant | null;
            /** Panel central o el de una empresa. */
            context: 'central' | 'tenant';
            /** PQRSF abiertas asignadas al usuario (solo en el panel de una empresa). */
            myOpenPqrs: number | null;
            /** Radicados de esas PQRSF (para saber cuáles ya vio el usuario). */
            myOpenPqrsIds: string[] | null;
            /** Las más urgentes de esas PQRSF, para el menú de la campana. */
            myOpenPqrsList: Array<{
                radicado: string;
                subject: string;
                requester_name: string;
                due_at: string | null;
                overdue: boolean;
            }> | null;
            [key: string]: unknown;
        };
    }
}
