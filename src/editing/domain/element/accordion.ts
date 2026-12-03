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
 * Ajuste la hauteur d'un accordéon modifié. Replié, il se réduit à son en-tête et retient sa hauteur
 * dépliée ; un redimensionnement vertical n'y change rien, pas même sa position (sinon tirer le bord
 * haut le déplacerait). Rouvert, il reprend sa hauteur dépliée, ou sa hauteur par défaut quand elle
 * est inconnue. Les autres éléments sont inchangés.
 */
export function fitAccordionHeight(previous: WireframeElement, next: WireframeElement): WireframeElement {
    if (next.type !== 'accordion') return next;
    const { expandedHeight, ...rest } = next;

    if (isAccordionOpen(next)) {
        if (isAccordionOpen(previous)) return rest;
        return { ...rest, height: expandedHeight ?? ELEMENT_CATALOG.accordion.defaultSize.height };
    }
    if (isAccordionOpen(previous)) return { ...rest, height: ACCORDION_HEADER_HEIGHT, expandedHeight: next.height };

    const isResizedVertically = next.height !== previous.height;
    return {
        ...rest,
        ...(isResizedVertically && { y: previous.y }),
        height: ACCORDION_HEADER_HEIGHT,
        ...(expandedHeight !== undefined && { expandedHeight }),
    };
}
