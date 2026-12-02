import type { ReactNode } from 'react';
import type { ElementType } from '../../domain/element/WireframeElement';

const ICONS: Record<ElementType, ReactNode> = {
    container: <rect x="3" y="5" width="22" height="18" rx="2" />,
    divider: (
        <>
            <path d="M3 14h22" />
        </>
    ),
    date: (
        <>
            <rect x="3" y="9" width="22" height="10" rx="2" />
            <path d="M6 14h2M10 14h2M14 14h3" />
            <rect x="19.5" y="11.5" width="3" height="5" rx="0.5" />
        </>
    ),
    datepicker: (
        <>
            <rect x="4" y="6" width="20" height="18" rx="2" />
            <path d="M4 11h20M9 3.5v4M19 3.5v4M8 15.5h3M13 15.5h3M18 15.5h2M8 19.5h3M13 19.5h3" />
        </>
    ),
    monthwheel: (
        <>
            <rect x="2.5" y="11" width="23" height="6" rx="2" />
            <path d="M6 6.5h7M17 6.5h5M6 21.5h7M17 21.5h5M6.5 14h7M17 14h5" />
        </>
    ),
    switch: (
        <>
            <rect x="3" y="9" width="22" height="10" rx="5" />
            <circle cx="20" cy="14" r="2.8" fill="currentColor" />
        </>
    ),
    heading: <path d="M7 7v14M17 7v14M7 14h10" />,
    text: <path d="M4 8h20M4 13h20M4 18h14" />,
    button: (
        <>
            <rect x="3" y="9" width="22" height="10" rx="3" />
            <path d="M10 14h8" />
        </>
    ),
    input: (
        <>
            <rect x="3" y="9" width="22" height="10" rx="2" />
            <path d="M7 12v4" />
        </>
    ),
    textarea: (
        <>
            <rect x="3" y="5" width="22" height="18" rx="2" />
            <path d="M7 10h10M7 14h7M18 20l4-4M21 20l1-1" />
        </>
    ),
    select: (
        <>
            <rect x="3" y="9" width="22" height="10" rx="2" />
            <path d="M17 13l2 2 2-2" />
        </>
    ),
    checkbox: (
        <>
            <rect x="4" y="9" width="10" height="10" rx="2" />
            <path d="M6.5 14l2 2 3.5-4M17 14h7" />
        </>
    ),
    image: (
        <>
            <rect x="3" y="5" width="22" height="18" />
            <path d="M3 5l22 18M25 5L3 23" />
        </>
    ),
    navbar: (
        <>
            <rect x="2" y="6" width="24" height="8" />
            <path d="M5 10h4M14 10h3M19 10h4" />
        </>
    ),
    card: (
        <>
            <rect x="5" y="3" width="18" height="22" rx="2" />
            <path d="M5 13h18M8 17h12M8 20.5h8" />
        </>
    ),
    accordion: (
        <>
            <rect x="3" y="4" width="22" height="20" rx="2" />
            <path d="M3 11h22M6.5 7.5h8M18.5 6.5l2 2 2-2M3 17.5h22M6.5 21h8" />
        </>
    ),
    list: (
        <>
            <path d="M10 8h14M10 14h14M10 20h14" />
            <circle cx="5.5" cy="8" r="1.2" fill="currentColor" />
            <circle cx="5.5" cy="14" r="1.2" fill="currentColor" />
            <circle cx="5.5" cy="20" r="1.2" fill="currentColor" />
        </>
    ),
    table: (
        <>
            <rect x="3" y="6" width="22" height="16" />
            <path d="M3 11h22M3 16.5h22M10.5 6v16M17.5 6v16" />
        </>
    ),
    icon: <path d="M14 4.5l2.7 5.6 6.1.7-4.5 4.2 1.2 6-5.5-3-5.5 3 1.2-6-4.5-4.2 6.1-.7z" />,
};

export function PaletteIcon({ type }: { type: ElementType }) {
    return (
        <svg viewBox="0 0 28 28" aria-hidden>
            {ICONS[type]}
        </svg>
    );
}
