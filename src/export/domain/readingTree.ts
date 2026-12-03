import type { Bounds, ElementType, WireframeElement } from '../../editing/domain/element/WireframeElement';

/**
 * Structure d'un board telle qu'un lecteur la percevrait, déduite de la géométrie :
 * - un élément entièrement à l'intérieur d'un conteneur, d'une carte ou d'un accordéon devient son enfant ;
 * - les éléments frères alignés horizontalement sont regroupés en une ligne ;
 * - tout est dans l'ordre de lecture (de haut en bas, puis de gauche à droite).
 */
export type ReadingNode =
    | { kind: 'element'; element: WireframeElement; children: ReadingNode[] }
    | { kind: 'row'; children: ReadingNode[] };

const PARENT_TYPES = new Set<ElementType>(['container', 'card', 'accordion']);

/** Deux éléments sont sur la même ligne quand ils se chevauchent verticalement sur au moins la moitié du plus haut. */
const ROW_OVERLAP_RATIO = 0.5;

function area(bounds: Bounds): number {
    return bounds.width * bounds.height;
}

function contains(outer: Bounds, inner: Bounds): boolean {
    return (
        inner.x >= outer.x &&
        inner.y >= outer.y &&
        inner.x + inner.width <= outer.x + outer.width &&
        inner.y + inner.height <= outer.y + outer.height
    );
}

function verticalOverlap(a: Bounds, b: Bounds): number {
    return Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
}

/** Le plus petit élément parent (conteneur, carte, accordéon) qui contient entièrement l'élément. */
function findParent(element: WireframeElement, elements: WireframeElement[]): WireframeElement | undefined {
    let parent: WireframeElement | undefined;
    for (const candidate of elements) {
        if (candidate === element || !PARENT_TYPES.has(candidate.type)) continue;
        if (area(candidate) <= area(element) || !contains(candidate, element)) continue;
        if (!parent || area(candidate) < area(parent)) parent = candidate;
    }
    return parent;
}

export function groupIntoRows(elements: WireframeElement[]): WireframeElement[][] {
    const sorted = [...elements].sort((a, b) => a.y - b.y || a.x - b.x);
    const rows: WireframeElement[][] = [];
    for (const element of sorted) {
        const row = rows[rows.length - 1];
        const sharesRow = row?.some(
            (other) => verticalOverlap(other, element) >= ROW_OVERLAP_RATIO * Math.max(other.height, element.height),
        );
        if (row && sharesRow) row.push(element);
        else rows.push([element]);
    }
    return rows.map((row) => row.sort((a, b) => a.x - b.x));
}

export function buildReadingTree(elements: WireframeElement[]): ReadingNode[] {
    const parents = new Map(elements.map((element) => [element.id, findParent(element, elements)]));

    const buildLevel = (parent: WireframeElement | undefined): ReadingNode[] =>
        groupIntoRows(elements.filter((element) => parents.get(element.id) === parent)).map((row) =>
            row.length === 1 ? buildElement(row[0]) : { kind: 'row', children: row.map(buildElement) },
        );

    const buildElement = (element: WireframeElement): ReadingNode => ({
        kind: 'element',
        element,
        children: buildLevel(element),
    });

    return buildLevel(undefined);
}
