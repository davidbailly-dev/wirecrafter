import { generateId } from '../../../shared/domain/id';
import { ELEMENT_CATALOG } from './elementCatalog';
import { snapToGrid } from './geometry';
import type { ElementType, Position, WireframeElement } from './WireframeElement';

/**
 * Crée un élément du type donné, centré sur un point de l'écran.
 * Les éléments pleine largeur (ex. : barre de navigation) occupent toute la largeur de l'écran.
 */
export function createElement(
    type: ElementType,
    center: Position,
    frameWidth: number,
    id: string = generateId(),
): WireframeElement {
    const definition = ELEMENT_CATALOG[type];
    const width = definition.fullWidth ? frameWidth : definition.defaultSize.width;
    const height = definition.defaultSize.height;

    return {
        id,
        type,
        label: definition.defaultLabel,
        x: definition.fullWidth ? 0 : snapToGrid(center.x - width / 2),
        y: Math.max(0, snapToGrid(center.y - height / 2)),
        width,
        height,
    };
}
