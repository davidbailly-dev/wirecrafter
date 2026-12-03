import { describe, expect, it } from 'vitest';
import { createElement } from '../element/elementFactory';
import {
    addElement,
    bringToFront,
    changeFrame,
    createBoard,
    duplicateElements,
    findElement,
    findElementsInside,
    findFreeSpotBelow,
    isScrollablePage,
    resolvePageHeight,
    setPageHeight,
    pasteElements,
    removeElements,
    sendToBack,
    updateElement,
    updateElements,
} from './Board';

function boardWith(...ids: string[]) {
    return ids.reduce(
        (board, id, index) => addElement(board, createElement('button', { x: 100 + index * 200, y: 100 }, 1440, id)),
        createBoard('board', 'Écran 1'),
    );
}

describe('Board', () => {
    it('returns the same instance when an update changes nothing', () => {
        const board = boardWith('a');
        const element = findElement(board, 'a')!;
        expect(updateElement(board, 'a', { x: element.x })).toBe(board);
    });

    it('updates and normalizes an element', () => {
        const board = updateElement(boardWith('a'), 'a', { width: 2, x: 10.4 });
        const element = findElement(board, 'a')!;
        expect(element.width).toBe(8);
        expect(element.x).toBe(10);
    });

    it('sets the purpose of an element and drops it when blank', () => {
        const board = updateElement(boardWith('a'), 'a', { purpose: 'à faire / fait' });
        expect(findElement(board, 'a')!.purpose).toBe('à faire / fait');
        const cleared = updateElement(board, 'a', { purpose: '  ' });
        expect(findElement(cleared, 'a')).not.toHaveProperty('purpose');
    });

    it('reduces a closed accordion to its header, whatever its resizing, and gives it back its height when reopened', () => {
        const board = addElement(createBoard('board', 'Écran 1'), createElement('accordion', { x: 200, y: 200 }, 375, 'a'));
        expect(findElement(board, 'a')!.height).toBe(200);

        const closed = updateElement(updateElement(board, 'a', { height: 320 }), 'a', { expanded: 'closed' });
        expect(findElement(closed, 'a')).toMatchObject({ height: 48, expandedHeight: 320 });
        expect(updateElement(closed, 'a', { height: 160 })).toBe(closed);

        const reopened = updateElement(closed, 'a', { expanded: 'open' });
        expect(findElement(reopened, 'a')!.height).toBe(320);
        expect(findElement(reopened, 'a')).not.toHaveProperty('expandedHeight');
        expect(findElement(updateElement(reopened, 'a', { height: 400 }), 'a')!.height).toBe(400);
    });

    it('keeps a closed accordion in place when its top edge is dragged, but lets it be moved', () => {
        const board = addElement(createBoard('board', 'Écran 1'), createElement('accordion', { x: 200, y: 200 }, 375, 'a'));
        const closed = updateElement(board, 'a', { expanded: 'closed' });
        const { y } = findElement(closed, 'a')!;

        // Poignée du haut tirée de 100 px vers le haut : le bord haut monte, le bord bas reste.
        expect(updateElement(closed, 'a', { y: y - 100, height: 148 })).toBe(closed);
        expect(findElement(updateElement(closed, 'a', { y: y + 40 }), 'a')!.y).toBe(y + 40);
    });

    it('reopens at its default height a closed accordion whose open height is unknown', () => {
        const accordion = { ...createElement('accordion', { x: 200, y: 200 }, 375, 'a'), height: 48, expanded: 'closed' as const };
        const reopened = updateElement(addElement(createBoard('board', 'Écran 1'), accordion), 'a', { expanded: 'open' });
        expect(findElement(reopened, 'a')!.height).toBe(200);
    });

    it('removes elements', () => {
        expect(removeElements(boardWith('a', 'b', 'c'), ['a', 'c']).elements.map((e) => e.id)).toEqual(['b']);
    });

    it('updates several elements at once', () => {
        const board = updateElements(boardWith('a', 'b'), { a: { y: 300 }, b: { y: 400 } });
        expect(board.elements.map((e) => e.y)).toEqual([300, 400]);
    });

    it('finds the elements entirely inside an area', () => {
        const board = boardWith('a', 'b', 'c');
        const [a, b] = board.elements;
        const area = { x: a.x, y: a.y, width: b.x + b.width - a.x, height: a.height };
        expect(findElementsInside(board, area)).toEqual(['a', 'b']);
        expect(findElementsInside(board, { ...area, width: area.width - 1 })).toEqual(['a']);
    });

    it('duplicates an element with an offset, on top of the others', () => {
        const board = duplicateElements(boardWith('a', 'b'), ['a'], ['copy']);
        const source = findElement(board, 'a')!;
        const copy = board.elements[board.elements.length - 1];
        expect(copy.id).toBe('copy');
        expect(copy.x).toBe(source.x + 16);
        expect(copy.y).toBe(source.y + 16);
    });

    it('duplicates a group with a single offset, keeping the gaps between its elements', () => {
        const source = boardWith('a', 'b');
        const board = duplicateElements(source, ['b', 'a'], ['copy-a', 'copy-b']);
        const [a, b] = source.elements;
        expect(board.elements.slice(2)).toMatchObject([
            { id: 'copy-a', x: a.x + 16, y: a.y + 16 },
            { id: 'copy-b', x: b.x + 16, y: b.y + 16 },
        ]);
    });

    it('changes the z-order', () => {
        const board = boardWith('a', 'b', 'c');
        expect(bringToFront(board, ['a']).elements.map((e) => e.id)).toEqual(['b', 'c', 'a']);
        expect(sendToBack(board, ['c']).elements.map((e) => e.id)).toEqual(['c', 'a', 'b']);
    });

    it('changes the z-order of several elements, keeping their relative order', () => {
        const board = boardWith('a', 'b', 'c', 'd');
        expect(bringToFront(board, ['c', 'a']).elements.map((e) => e.id)).toEqual(['b', 'd', 'a', 'c']);
        expect(sendToBack(board, ['d', 'b']).elements.map((e) => e.id)).toEqual(['b', 'd', 'a', 'c']);
        expect(bringToFront(board, ['d'])).toBe(board);
    });

    it('pastes on another board at the same position', () => {
        const source = findElement(boardWith('a'), 'a')!;
        const target = pasteElements(createBoard('other', 'Écran 2'), { elements: [source], sourceFrameWidth: 1440 }, ['copy'], 1440);
        expect(target.elements[0]).toMatchObject({ id: 'copy', x: source.x, y: source.y });
    });

    it('shifts a copy pasted over its original', () => {
        const board = boardWith('a');
        const source = findElement(board, 'a')!;
        const pasted = pasteElements(board, { elements: [source], sourceFrameWidth: 1440 }, ['copy'], 1440);
        expect(findElement(pasted, 'copy')).toMatchObject({ x: source.x + 16, y: source.y + 16 });
    });

    it('keeps a pasted element inside a narrower frame', () => {
        const source = { ...findElement(boardWith('a'), 'a')!, x: 1200 };
        const pasted = pasteElements(createBoard('m', 'Mobile'), { elements: [source], sourceFrameWidth: 1440 }, ['copy'], 375);
        expect(pasted.elements[0].x).toBe(375 - source.width);
    });

    it('keeps a pasted group inside a narrower frame without changing its gaps', () => {
        const [a, b] = boardWith('a', 'b').elements.map((element) => ({ ...element, x: element.x + 1000 }));
        const pasted = pasteElements(createBoard('m', 'Mobile'), { elements: [a, b], sourceFrameWidth: 1440 }, ['ca', 'cb'], 600);
        const [ca, cb] = pasted.elements;
        expect(cb.x + cb.width).toBe(600);
        expect(cb.x - ca.x).toBe(b.x - a.x);
    });

    it('adapts a full-width element to the target frame', () => {
        const navbar = createElement('navbar', { x: 0, y: 0 }, 1440, 'nav');
        const pasted = pasteElements(createBoard('m', 'Mobile'), { elements: [navbar], sourceFrameWidth: 1440 }, ['copy'], 375);
        expect(pasted.elements[0]).toMatchObject({ x: 0, width: 375 });
    });

    it('has the height of its screen until the author lengthens the page', () => {
        const board = changeFrame(createBoard('m', 'Mobile'), 'mobile');
        expect(resolvePageHeight(board)).toBe(812);
        expect(isScrollablePage(board)).toBe(false);

        const long = setPageHeight(board, 1603);
        expect(long.pageHeight).toBe(1600);
        expect(resolvePageHeight(long)).toBe(1600);
        expect(isScrollablePage(long)).toBe(true);
    });

    it('goes back to a non-scrolling page at the screen height or below', () => {
        const long = setPageHeight(changeFrame(createBoard('m', 'Mobile'), 'mobile'), 1600);
        expect(setPageHeight(long, 812)).not.toHaveProperty('pageHeight');
        expect(setPageHeight(long, 815)).not.toHaveProperty('pageHeight');
        expect(setPageHeight(long, 821).pageHeight).toBe(824);
        expect(setPageHeight(long, 400)).not.toHaveProperty('pageHeight');
        expect(setPageHeight(long, 1600)).toBe(long);
    });

    it('never makes the page shorter than a taller screen format', () => {
        const long = setPageHeight(changeFrame(createBoard('m', 'Mobile'), 'mobile'), 960);
        expect(resolvePageHeight(changeFrame(long, 'desktop'))).toBe(1024);
    });

    it('pushes a new element below the ones it would overlap', () => {
        const board = boardWith('a');
        const existing = findElement(board, 'a')!;
        const placed = findFreeSpotBelow(board, { ...existing, id: 'b', x: existing.x + 10 });
        expect(placed.y).toBe(existing.y + existing.height + 16);
    });
});
