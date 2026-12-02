import { describe, expect, it } from 'vitest';
import { addElement, changeFrame, createBoard, setPageHeight } from '../../domain/board/Board';
import { createElement } from '../../domain/element/elementFactory';
import { BOARD_GAP, insertionIndexAt, insertionMarkerX, layoutBoards } from './boardLayout';

/** Desktop (1440), mobile (375), desktop (1440) : largeurs volontairement mélangées. */
const layout = layoutBoards([
    createBoard('a', 'A'),
    changeFrame(createBoard('b', 'B'), 'mobile'),
    createBoard('c', 'C'),
]);
const [a, b, c] = layout.slots;
const center = (slot: typeof a) => slot.x + slot.width / 2;

describe('layoutBoards', () => {
    it('keeps the frame size whatever the position of the elements', () => {
        const board = addElement(changeFrame(createBoard('m', 'Mobile'), 'mobile'), createElement('button', { x: 100, y: 2000 }, 375, 'low'));
        expect(layoutBoards([board]).slots[0]).toMatchObject({ width: 375, height: 812 });
    });

    it('uses the page height chosen by the author', () => {
        const board = setPageHeight(changeFrame(createBoard('m', 'Mobile'), 'mobile'), 1600);
        expect(layoutBoards([board]).slots[0]).toMatchObject({ width: 375, height: 1600 });
    });
});

describe('boardLayout — réordonnancement', () => {
    it('keeps the index while the center has not passed the middle of a neighbour', () => {
        expect(insertionIndexAt(layout, 'a', center(a))).toBe(0);
        expect(insertionIndexAt(layout, 'a', center(b) - 1)).toBe(0);
    });

    it('moves past each neighbour whose middle is crossed', () => {
        expect(insertionIndexAt(layout, 'a', center(b) + 1)).toBe(1);
        expect(insertionIndexAt(layout, 'a', center(c) + 1)).toBe(2);
        expect(insertionIndexAt(layout, 'c', center(a) - 1)).toBe(0);
    });

    it('places the marker in the gap between two boards', () => {
        expect(insertionMarkerX(layout, 'c', 0)).toBe(a.x - BOARD_GAP / 2);
        expect(insertionMarkerX(layout, 'c', 1)).toBe(b.x - BOARD_GAP / 2);
        expect(insertionMarkerX(layout, 'a', 2)).toBe(c.x + c.width + BOARD_GAP / 2);
    });
});
