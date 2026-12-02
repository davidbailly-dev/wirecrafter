import { ELEMENT_CATALOG } from './elementCatalog';
import { resolveProperty } from './elementProperties';
import type { WireframeElement } from './WireframeElement';

/**
 * Accordéon : section repliable, formée d'un en-tête (titre, valeur optionnelle, chevron) et d'un
 * contenu, les éléments posés dedans. Replié, il se réduit à son en-tête : les éléments du dessous
 * n'y sont plus contenus et ne font donc plus partie de son contenu.
 */

/** Hauteur de l'en-tête, au-dessus de la zone tactile minimale sur mobile (44 pt iOS, 48 dp Android). */
export const ACCORDION_HEADER_HEIGHT = 48;

export function isAccordionOpen(element: WireframeElement): boolean {
    return resolveProperty(element, 'expanded') === 'open';
}

/**
 * Ajuste la hauteur d'un accordéon modifié : replié, elle est celle de l'en-tête (un redimensionnement
 * n'y change rien) ; rouvert, il reprend sa hauteur par défaut. Les autres éléments sont inchangés.
 */
export function fitAccordionHeight(previous: WireframeElement, next: WireframeElement): WireframeElement {
    if (next.type !== 'accordion') return next;
    if (!isAccordionOpen(next)) return { ...next, height: ACCORDION_HEADER_HEIGHT };
    if (!isAccordionOpen(previous)) return { ...next, height: ELEMENT_CATALOG.accordion.defaultSize.height };
    return next;
}
