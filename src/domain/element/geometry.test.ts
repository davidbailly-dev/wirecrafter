import { describe, expect, it } from 'vitest';
import { MIN_ELEMENT_SIZE, moveBy, resizeBounds, resizeGroup, snapToGrid } from './geometry';

describe('snapToGrid', () => {
    it('rounds to the nearest grid step', () => {
        expect(snapToGrid(3)).toBe(0);
        expect(snapToGrid(5)).toBe(8);
        expect(snapToGrid(-5)).toBe(-8);
    });
});

describe('moveBy', () => {
    it('snaps the moved position by default', () => {
        expect(moveBy({ x: 16, y: 16 }, 5, 11)).toEqual({ x: 24, y: 24 });
    });

    it('keeps pixel precision when snapping is disabled', () => {
        expect(moveBy({ x: 16, y: 16 }, 5, 11, false)).toEqual({ x: 21, y: 27 });
    });
});

describe('resizeBounds', () => {
    const start = { x: 80, y: 80, width: 160, height: 80 };

    it('grows from the south-east corner', () => {
        expect(resizeBounds(start, 'se', 40, 16)).toEqual({ x: 80, y: 80, width: 200, height: 96 });
    });

    it('moves the origin when resizing from the north-west corner', () => {
        expect(resizeBounds(start, 'nw', -16, -8)).toEqual({ x: 64, y: 72, width: 176, height: 88 });
    });

    it('only changes one axis for side handles', () => {
        expect(resizeBounds(start, 'e', 40, 999)).toEqual({ x: 80, y: 80, width: 200, height: 80 });
    });

    it('never goes below the minimum size', () => {
        const result = resizeBounds(start, 'w', 500, 0);
        expect(result.width).toBe(MIN_ELEMENT_SIZE);
        expect(result.x + result.width).toBe(start.x + start.width);
    });
});

describe('resizeGroup', () => {
    const fields = [
        { id: 'a', x: 16, y: 16, width: 240, height: 40 },
        { id: 'b', x: 16, y: 80, width: 240, height: 40 },
        { id: 'c', x: 101, y: 150, width: 100, height: 40 },
    ];

    it('applies the same width change to every element, from its own position', () => {
        const result = resizeGroup(fields, 'a', 'e', 37, 0);
        expect(result.a).toEqual({ x: 16, y: 16, width: 280, height: 40 });
        expect(result.b).toEqual({ x: 16, y: 80, width: 280, height: 40 });
        // Hors grille : il suit le décalage aimanté de l'élément saisi.
        expect(result.c).toEqual({ x: 101, y: 150, width: 140, height: 40 });
    });

    it('moves the left edge of every element with the west handle', () => {
        const result = resizeGroup(fields, 'b', 'w', -16, 0);
        expect(result.a).toMatchObject({ x: 0, width: 256 });
        expect(result.c).toMatchObject({ x: 85, width: 116 });
    });

    it('keeps the minimum size for each element', () => {
        const result = resizeGroup(fields, 'a', 'e', -200, 0);
        expect(result.a.width).toBe(40);
        expect(result.c).toMatchObject({ x: 101, width: MIN_ELEMENT_SIZE });
    });

    it('does not snap with snapping disabled', () => {
        expect(resizeGroup(fields, 'a', 's', 0, 5, false).b).toMatchObject({ y: 80, height: 45 });
    });

    it('ignores an unknown grabbed element', () => {
        expect(resizeGroup(fields, 'x', 'e', 10, 0)).toEqual({});
    });
});
