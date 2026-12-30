import type { ReactNode } from 'react';

/** Lista vacía: ilustración con los colores del panel, texto y acciones. */
export function EmptyState({
    title,
    text,
    children,
}: {
    title: string;
    text: string;
    children?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-center px-4 py-14 text-center">
            <svg
                viewBox="0 0 160 120"
                aria-hidden="true"
                className="h-28 w-auto"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <circle cx="80" cy="58" r="52" fill="var(--panel-tint)" />
                <rect
                    x="50"
                    y="18"
                    width="56"
                    height="66"
                    rx="7"
                    fill="var(--popover)"
                    stroke="var(--panel-highlight)"
                    strokeWidth="2.5"
                />
                <path
                    d="M61 34h26M61 45h34M61 56h20"
                    stroke="var(--panel-highlight)"
                    strokeOpacity=".45"
                    strokeWidth="3.5"
                />
                <path
                    d="M34 68h24l6 11h32l6-11h24v26a8 8 0 0 1-8 8H42a8 8 0 0 1-8-8z"
                    fill="var(--panel-highlight)"
                />
                <circle
                    cx="112"
                    cy="42"
                    r="15"
                    fill="var(--popover)"
                    stroke="var(--panel-accent)"
                    strokeWidth="4"
                />
                <path
                    d="m123 53 11 11"
                    stroke="var(--panel-accent)"
                    strokeWidth="6"
                />
                <path
                    d="M136 22v8M132 26h8M26 40v6M23 43h6"
                    stroke="var(--panel-accent)"
                    strokeWidth="2.5"
                />
            </svg>
            <p className="mt-4 text-lg font-bold">{title}</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
                {text}
            </p>
            {children && (
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                    {children}
                </div>
            )}
        </div>
    );
}
