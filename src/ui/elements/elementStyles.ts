import type { ElementColor } from '../../domain/element/elementProperties';

/** Couleur CSS de chaque valeur de la propriété `color` (variables définies dans styles.css). */
export const COLOR_CSS: Record<ElementColor, string> = {
    black: 'var(--wf-text)',
    darkGray: 'var(--wf-text-dark-gray)',
    lightGray: 'var(--wf-text-light-gray)',
};
