import { generateId } from '../shared/id';
import { ELEMENT_CATALOG } from './elementCatalog';
import { snapToGrid } from './geometry';
import type { ElementType, Position, WireframeElement } from './WireframeElement';

/**
 * Creates an element of the given type centered on a point of the frame.
 * Full-width elements (e.g. navbar) span the whole frame width.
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
