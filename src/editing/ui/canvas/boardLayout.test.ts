import { describe, expect, it } from 'vitest';
import { addElement, changeFrame, createBoard, setPageHeight, type Board } from '../../domain/board/Board';
import { createElement } from '../../domain/element/elementFactory';
import { BOARD_GAP, ROW_GAP, insertionAt, layoutBoards, slotAt, type BoardSlot } from './boardLayout';

/** Desktop (1440), mobile (375), desktop (1440) : largeurs volontairement mélangées. */
const layout = layoutBoards([
    createBoard('a', 'A'),
    changeFrame(createBoard('b', 'B'), 'mobile'),
    createBoard('c', 'C'),
]);
const [a, b, c] = layout.slots;
const center = (slot: BoardSlot) => slot.x + slot.width / 2;

/** `count` boards desktop (1440 × 1024), nommés b0, b1… */
function desktops(count: number): Board[] {
    return Array.from({ length: count }, (_, index) => createBoard(`b${index}`, `B${index}`));
}

const DESKTOP_STEP = 1440 + BOARD_GAP;

describe('layoutBoards', () => {
    it('keeps the frame size whatever the position of the elements', () => {
        const board = addElement(changeFrame(createBoard('m', 'Mobile'), 'mobile'), createElement('button', { x: 100, y: 2000 }, 375, 'low'));
        expect(layoutBoards([board]).slots[0]).toMatchObject({ width: 375, height: 812 });
    });

    it('uses the page height chosen by the author', () => {
        const board = setPageHeight(changeFrame(createBoard('m', 'Mobile'), 'mobile'), 1600);
        expect(layoutBoards([board]).slots[0]).toMatchObject({ width: 375, height: 1600 });
    });

    it('places the boards side by side, each with its own width', () => {
        expect([a.x, b.x, c.x]).toEqual([0, 1440 + BOARD_GAP, 1440 + BOARD_GAP + 375 + BOARD_GAP]);
        expect([a.y, b.y, c.y]).toEqual([0, 0, 0]);
    });

    it('starts a new row after four boards', () => {
        const { slots } = layoutBoards(desktops(6));
        expect(slots.map((slot) => slot.row)).toEqual([0, 0, 0, 0, 1, 1]);
        expect(slots[3]).toMatchObject({ x: 3 * DESKTOP_STEP, y: 0 });
        expect(slots[4]).toMatchObject({ x: 0, y: 1024 + ROW_GAP });
        expect(slots[5]).toMatchObject({ x: DESKTOP_STEP, y: 1024 + ROW_GAP });
    });

    it('places the next row below the tallest page of the row', () => {
        const boards = desktops(5);
        boards[2] = setPageHeight(boards[2], 3000);
        expect(layoutBoards(boards).slots[4].y).toBe(3000 + ROW_GAP);
    });

    it('puts the new board placeholder after the last board when its row has room', () => {
        const { ghost } = layoutBoards(desktops(6));
        expect(ghost).toMatchObject({ row: 1, x: 2 * DESKTOP_STEP, y: 1024 + ROW_GAP });
    });

    it('puts the new board placeholder on a new row when the last row is full', () => {
        const { ghost } = layoutBoards(desktops(4));
        expect(ghost).toMatchObject({ row: 1, x: 0, y: 1024 + ROW_GAP });
    });

    it('measures the widest row, placeholder included', () => {
        expect(layoutBoards(desktops(2)).contentWidth).toBe(2 * DESKTOP_STEP + 480);
        expect(layoutBoards(desktops(5)).contentWidth).toBe(4 * DESKTOP_STEP - BOARD_GAP);
    });
});

describe('slotAt', () => {
    const grid = layoutBoards(desktops(6));
    const [b0, , , b3, b4] = grid.slots;

    it('finds the board under the point', () => {
        expect(slotAt(grid, b4.x + 10, b4.y + 10)).toBe(b4);
        expect(slotAt(grid, b0.x + 10, b0.y + 10)).toBe(b0);
    });

    it('finds the closest board in both directions', () => {
        // Dans l'écart entre les deux lignes, plus près de la première.
        expect(slotAt(grid, b0.x + 10, b0.height + 10)).toBe(b0);
        // À droite de la seconde ligne, sous le quatrième board : la première ligne est plus proche.
        expect(slotAt(grid, b3.x + 10, b0.height + 20)).toBe(b3);
    });

    it('returns the placeholder when it is the closest', () => {
        expect(slotAt(grid, grid.ghost.x + 10, grid.ghost.y + 10)).toBe('ghost');
        expect(slotAt(layout, layout.ghost.x - BOARD_GAP / 2 + 1, 10)).toBe('ghost');
    });
});

describe('insertionAt — réordonnancement', () => {
    it('keeps the index while the center has not passed the middle of a neighbour', () => {
        expect(insertionAt(layout, 'a', center(a), 0).index).toBe(0);
        expect(insertionAt(layout, 'a', center(b) - 1, 0).index).toBe(0);
    });

    it('moves past each neighbour whose middle is crossed', () => {
        expect(insertionAt(layout, 'a', center(b) + 1, 0).index).toBe(1);
        expect(insertionAt(layout, 'a', center(c) + 1, 0).index).toBe(2);
        expect(insertionAt(layout, 'c', center(a) - 1, 0).index).toBe(0);
    });

    it('places the marker in the gap between two boards', () => {
        expect(insertionAt(layout, 'c', center(a) - 1, 0).marker.x).toBe(a.x - BOARD_GAP / 2);
        expect(insertionAt(layout, 'c', center(b) - 1, 0).marker.x).toBe(b.x - BOARD_GAP / 2);
        expect(insertionAt(layout, 'a', center(c) + 1, 0).marker.x).toBe(c.x + c.width + BOARD_GAP / 2);
    });

    describe('on several rows', () => {
        const grid = layoutBoards(desktops(8));
        const slots = grid.slots;
        const secondRowY = 1024 + ROW_GAP;

        it('chooses the row whose top is the closest to the top of the moved board', () => {
            expect(insertionAt(grid, 'b0', center(slots[0]), secondRowY / 2 - 1).index).toBe(0);
            expect(insertionAt(grid, 'b0', center(slots[0]), secondRowY / 2 + 1).index).toBe(3);
        });

        it('moves a board down between two boards of the next row', () => {
            const insertion = insertionAt(grid, 'b0', center(slots[5]) + 1, secondRowY);
            expect(insertion.index).toBe(5);
            expect(insertion.marker).toEqual({ x: slots[6].x - BOARD_GAP / 2, y: secondRowY, height: 1024 });
        });

        it('moves a board up between two boards of the previous row', () => {
            const insertion = insertionAt(grid, 'b7', center(slots[1]) + 1, 0);
            expect(insertion.index).toBe(2);
            expect(insertion.marker).toEqual({ x: slots[2].x - BOARD_GAP / 2, y: 0, height: 1024 });
        });

        it('moves a board to the end on the placeholder row, with the marker where it lands: the end of the last row', () => {
            const insertion = insertionAt(grid, 'b0', 10, grid.ghost.y);
            expect(insertion.index).toBe(7);
            expect(insertion.marker).toEqual({ x: slots[7].x + slots[7].width + BOARD_GAP / 2, y: secondRowY, height: 1024 });
        });

        it('shows at the start of the next row a board dropped after the last board of a full row', () => {
            const insertion = insertionAt(grid, 'b7', center(slots[3]) + 1, 0);
            expect(insertion.index).toBe(4);
            expect(insertion.marker).toEqual({ x: -BOARD_GAP / 2, y: secondRowY, height: 1024 });
        });

        it('shows at the end of the previous row a board dropped before the first board of a row', () => {
            const insertion = insertionAt(grid, 'b0', center(slots[4]) - 1, secondRowY);
            expect(insertion.index).toBe(3);
            expect(insertion.marker).toEqual({ x: slots[3].x + slots[3].width + BOARD_GAP / 2, y: 0, height: 1024 });
        });

        it('uses the height of the tallest page of the row for the marker', () => {
            const boards = desktops(8);
            boards[1] = setPageHeight(boards[1], 2000);
            const tall = layoutBoards(boards);
            expect(insertionAt(tall, 'b7', center(tall.slots[1]) + 1, 0).marker.height).toBe(2000);
        });
    });
});
