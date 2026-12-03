import type { Bounds, Position } from './WireframeElement';

export const GRID_SIZE = 8;
export const MIN_ELEMENT_SIZE = 8;

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export const RESIZE_HANDLES: ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export function snapToGrid(value: number, grid: number = GRID_SIZE): number {
    return Math.round(value / grid) * grid;
}

function applySnap(value: number, snap: boolean): number {
    return snap ? snapToGrid(value) : Math.round(value);
}

export function moveBy(start: Position, dx: number, dy: number, snap = true): Position {
    return {
        x: applySnap(start.x + dx, snap),
        y: applySnap(start.y + dy, snap),
    };
}

export function resizeBounds(start: Bounds, handle: ResizeHandle, dx: number, dy: number, snap = true): Bounds {
    let left = start.x;
    let top = start.y;
    let right = start.x + start.width;
    let bottom = start.y + start.height;

    if (handle.includes('w')) left = applySnap(left + dx, snap);
    if (handle.includes('e')) right = applySnap(right + dx, snap);
    if (handle.includes('n')) top = applySnap(top + dy, snap);
    if (handle.includes('s')) bottom = applySnap(bottom + dy, snap);

    if (right - left < MIN_ELEMENT_SIZE) {
        if (handle.includes('w')) left = right - MIN_ELEMENT_SIZE;
        else right = left + MIN_ELEMENT_SIZE;
    }
    if (bottom - top < MIN_ELEMENT_SIZE) {
        if (handle.includes('n')) top = bottom - MIN_ELEMENT_SIZE;
        else bottom = top + MIN_ELEMENT_SIZE;
    }

    return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * Redimensionne un groupe : l'élément saisi est redimensionné (aimantation comprise), puis le même
 * décalage de chaque bord est appliqué aux autres, chacun depuis sa propre position.
 * Des éléments de même largeur gardent donc la même largeur. Chaque élément garde la taille minimale.
 */
export function resizeGroup<T extends Bounds & { id: string }>(
    starts: readonly T[],
    grabbedId: string,
    handle: ResizeHandle,
    dx: number,
    dy: number,
    snap = true,
): Record<string, Bounds> {
    const grabbed = starts.find((start) => start.id === grabbedId);
    if (!grabbed) return {};

    const resized = resizeBounds(grabbed, handle, dx, dy, snap);
    const deltaLeft = resized.x - grabbed.x;
    const deltaRight = resized.x + resized.width - (grabbed.x + grabbed.width);
    const deltaTop = resized.y - grabbed.y;
    const deltaBottom = resized.y + resized.height - (grabbed.y + grabbed.height);

    return Object.fromEntries(
        starts.map((start) => {
            let left = start.x + deltaLeft;
            let right = start.x + start.width + deltaRight;
            let top = start.y + deltaTop;
            let bottom = start.y + start.height + deltaBottom;

            if (right - left < MIN_ELEMENT_SIZE) {
                if (handle.includes('w')) left = right - MIN_ELEMENT_SIZE;
                else right = left + MIN_ELEMENT_SIZE;
            }
            if (bottom - top < MIN_ELEMENT_SIZE) {
                if (handle.includes('n')) top = bottom - MIN_ELEMENT_SIZE;
                else bottom = top + MIN_ELEMENT_SIZE;
            }
            return [start.id, { x: left, y: top, width: right - left, height: bottom - top }];
        }),
    );
}
