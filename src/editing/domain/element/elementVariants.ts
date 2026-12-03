import type { WireframeElement } from './WireframeElement';

/** Variantes visuelles déduites de la taille d'un élément, partagées par le canvas et les exports. */

/** Sous cette hauteur, le sélecteur mois/année est affiché comme un champ fermé. */
export const DATEPICKER_OPEN_MIN_HEIGHT = 96;

export function isDatepickerOpen(element: WireframeElement): boolean {
    return element.height >= DATEPICKER_OPEN_MIN_HEIGHT;
}

export function isVerticalDivider(element: WireframeElement): boolean {
    return element.height > element.width;
}
