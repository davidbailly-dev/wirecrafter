import { describe, expect, it } from 'vitest';
import type { ElementType, WireframeElement } from '../../editing/domain/element/WireframeElement';
import { buildReadingTree, type ReadingNode } from './readingTree';

function element(id: string, type: ElementType, x: number, y: number, width: number, height: number): WireframeElement {
    return { id, type, x, y, width, height, label: id };
}

/** Vue compacte d'un arbre : les ids, les lignes en tableaux, les enfants après « > ». */
function shape(nodes: ReadingNode[]): unknown[] {
    return nodes.map((node) => {
        if (node.kind === 'row') return shape(node.children);
        return node.children.length > 0 ? `${node.element.id} > ${JSON.stringify(shape(node.children))}` : node.element.id;
    });
}

describe('buildReadingTree', () => {
    it('orders elements from top to bottom', () => {
        const tree = buildReadingTree([element('b', 'button', 0, 200, 100, 40), element('a', 'heading', 0, 0, 300, 48)]);
        expect(shape(tree)).toEqual(['a', 'b']);
    });

    it('groups horizontally aligned elements into a row, left to right', () => {
        const tree = buildReadingTree([
            element('right', 'button', 400, 104, 100, 40),
            element('left', 'heading', 0, 100, 300, 48),
            element('below', 'text', 0, 200, 300, 40),
        ]);
        expect(shape(tree)).toEqual([['left', 'right'], 'below']);
    });

    it('does not put small elements in the row of a tall neighbour', () => {
        const tree = buildReadingTree([
            element('sidebar', 'image', 0, 0, 200, 1000),
            element('first', 'button', 300, 100, 100, 40),
            element('second', 'button', 300, 200, 100, 40),
        ]);
        expect(shape(tree)).toEqual(['sidebar', 'first', 'second']);
    });

    it('nests elements in the smallest container that holds them', () => {
        const tree = buildReadingTree([
            element('page', 'container', 0, 0, 1000, 1000),
            element('card', 'card', 100, 100, 300, 300),
            element('inside-card', 'button', 120, 320, 100, 40),
            element('inside-page', 'text', 500, 100, 200, 40),
        ]);
        expect(shape(tree)).toEqual([`page > ${JSON.stringify(['card > ["inside-card"]', 'inside-page'])}`]);
    });

    it('nests the content of an open accordion, not the elements below a closed one', () => {
        const tree = buildReadingTree([
            element('food', 'accordion', 0, 0, 320, 200),
            element('food-lines', 'list', 12, 60, 296, 120),
            { ...element('home', 'accordion', 0, 216, 320, 48), expanded: 'closed' },
            element('below', 'text', 0, 280, 320, 40),
        ]);
        expect(shape(tree)).toEqual(['food > ["food-lines"]', 'home', 'below']);
    });

    it('only containers, cards and accordions can hold other elements', () => {
        const tree = buildReadingTree([element('image', 'image', 0, 0, 500, 500), element('button', 'button', 10, 10, 100, 40)]);
        expect(tree.every((node) => node.kind !== 'element' || node.children.length === 0)).toBe(true);
    });
});
