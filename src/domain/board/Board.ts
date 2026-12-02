import { ELEMENT_CATALOG } from '../element/elementCatalog';
import { GRID_SIZE, MIN_ELEMENT_SIZE, snapToGrid } from '../element/geometry';
import { ELEMENT_PROPERTY_NAMES } from '../element/elementProperties';
import type { Bounds, ElementPatch, WireframeElement } from '../element/WireframeElement';
import { FRAME_PRESETS, type FramePresetId } from './Frame';

/**
 * A board is a single screen being wireframed (element coordinates are relative to it).
 * The order of `elements` is the z-order (last = on top).
 */
export interface Board {
    id: string;
    name: string;
    frameId: FramePresetId;
    elements: WireframeElement[];
    /**
     * Hauteur de la page quand elle dépasse celle de l'écran (page défilante), choisie par l'auteur.
     * Absente : la page a la hauteur de l'écran.
     */
    pageHeight?: number;
}

const DUPLICATE_OFFSET = GRID_SIZE * 2;

export function createBoard(id: string, name: string, frameId: FramePresetId = 'desktop'): Board {
    return { id, name, frameId, elements: [] };
}

export function findElement(board: Board, id: string): WireframeElement | undefined {
    return board.elements.find((element) => element.id === id);
}

/** Shifts the element diagonally until no other element starts at the same position. */
export function findFreeSpot(board: Board, element: WireframeElement): WireframeElement {
    let candidate = element;
    while (board.elements.some((other) => other.x === candidate.x && other.y === candidate.y)) {
        candidate = { ...candidate, x: candidate.x + DUPLICATE_OFFSET, y: candidate.y + DUPLICATE_OFFSET };
    }
    return candidate;
}

function intersects(a: Bounds, b: Bounds): boolean {
    return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** Pushes the element down until it overlaps no other element. */
export function findFreeSpotBelow(board: Board, element: WireframeElement): WireframeElement {
    let candidate = element;
    for (;;) {
        const blocker = board.elements.find((other) => intersects(candidate, other));
        if (!blocker) return candidate;
        candidate = { ...candidate, y: snapToGrid(blocker.y + blocker.height + DUPLICATE_OFFSET) };
    }
}

export function addElement(board: Board, element: WireframeElement): Board {
    return { ...board, elements: [...board.elements, element] };
}

function normalize({ purpose, ...element }: WireframeElement): WireframeElement {
    return {
        ...element,
        // Une fonction vide est retirée plutôt que conservée en chaîne vide.
        ...(purpose?.trim() && { purpose }),
        x: Math.round(element.x),
        y: Math.round(element.y),
        width: Math.max(MIN_ELEMENT_SIZE, Math.round(element.width)),
        height: Math.max(MIN_ELEMENT_SIZE, Math.round(element.height)),
    };
}

function isSameElement(a: WireframeElement, b: WireframeElement): boolean {
    return (
        a.x === b.x &&
        a.y === b.y &&
        a.width === b.width &&
        a.height === b.height &&
        a.label === b.label &&
        a.purpose === b.purpose &&
        ELEMENT_PROPERTY_NAMES.every((name) => a[name] === b[name])
    );
}

/** Returns the same board instance when the patch changes nothing. */
export function updateElement(board: Board, id: string, patch: ElementPatch): Board {
    const index = board.elements.findIndex((element) => element.id === id);
    if (index < 0) return board;

    const current = board.elements[index];
    const next = normalize({ ...current, ...patch });
    if (isSameElement(current, next)) return board;

    const elements = [...board.elements];
    elements[index] = next;
    return { ...board, elements };
}

/** Applique plusieurs modifications ; renvoie la même instance quand rien ne change. */
export function updateElements(board: Board, patches: Readonly<Record<string, ElementPatch>>): Board {
    return Object.entries(patches).reduce((current, [id, patch]) => updateElement(current, id, patch), board);
}

export function removeElements(board: Board, ids: readonly string[]): Board {
    const removed = new Set(ids);
    if (!board.elements.some((element) => removed.has(element.id))) return board;
    return { ...board, elements: board.elements.filter((element) => !removed.has(element.id)) };
}

/** Éléments du board entièrement contenus dans le rectangle, dans l'ordre d'empilement. */
export function findElementsInside(board: Board, area: Bounds): string[] {
    return board.elements
        .filter(
            (element) =>
                element.x >= area.x &&
                element.y >= area.y &&
                element.x + element.width <= area.x + area.width &&
                element.y + element.height <= area.y + area.height,
        )
        .map((element) => element.id);
}

/** Éléments du board, dans l'ordre d'empilement (les ids inconnus sont ignorés). */
function pickElements(board: Board, ids: readonly string[]): WireframeElement[] {
    const picked = new Set(ids);
    return board.elements.filter((element) => picked.has(element.id));
}

/**
 * Décale un groupe en diagonale (à partir de `initialOffset`) jusqu'à ce qu'aucun de ses éléments
 * ne démarre à la même position qu'un élément existant. Les écarts au sein du groupe sont conservés.
 */
function placeGroup(board: Board, group: WireframeElement[], initialOffset: number): WireframeElement[] {
    const taken = new Set(board.elements.map((element) => `${element.x},${element.y}`));
    let offset = initialOffset;
    while (group.some((element) => taken.has(`${element.x + offset},${element.y + offset}`))) {
        offset += DUPLICATE_OFFSET;
    }
    return group.map((element) => ({ ...element, x: element.x + offset, y: element.y + offset }));
}

/** Elements copied from a board, with the width of its frame to adapt full-width elements. */
export interface CopiedElements {
    elements: WireframeElement[];
    sourceFrameWidth: number;
}

export function copyElements(board: Board, ids: readonly string[], sourceFrameWidth: number): CopiedElements | null {
    const elements = pickElements(board, ids);
    return elements.length > 0 ? { elements, sourceFrameWidth } : null;
}

/**
 * Pastes copies into the board: same positions as the originals, shifted when those spots are taken
 * (pasting on the source board). The group is kept inside the frame horizontally.
 * `newIds` are given in the order of `copied.elements`.
 */
export function pasteElements(board: Board, copied: CopiedElements, newIds: readonly string[], frameWidth: number): Board {
    const { elements, sourceFrameWidth } = copied;
    if (elements.length === 0) return board;

    const adapted = elements.map((element, index) => {
        const spansSourceFrame =
            ELEMENT_CATALOG[element.type].fullWidth && element.x === 0 && element.width === sourceFrameWidth;
        return { ...element, id: newIds[index], width: spansSourceFrame ? frameWidth : element.width };
    });

    const left = Math.min(...adapted.map((element) => element.x));
    const right = Math.max(...adapted.map((element) => element.x + element.width));
    const shift = Math.min(Math.max(0, left), Math.max(0, frameWidth - (right - left))) - left;
    const shifted = adapted.map((element) => ({ ...element, x: element.x + shift }));

    return { ...board, elements: [...board.elements, ...placeGroup(board, shifted, 0)] };
}

/** Duplicates the elements with an offset, on top of the others. `newIds` follow the z-order of the sources. */
export function duplicateElements(board: Board, ids: readonly string[], newIds: readonly string[]): Board {
    const sources = pickElements(board, ids);
    if (sources.length === 0) return board;
    const copies = sources.map((source, index) => ({ ...source, id: newIds[index] }));
    return { ...board, elements: [...board.elements, ...placeGroup(board, copies, DUPLICATE_OFFSET)] };
}

/** Passe les éléments au premier plan en conservant leur ordre relatif. */
export function bringToFront(board: Board, ids: readonly string[]): Board {
    const moved = pickElements(board, ids);
    const others = board.elements.filter((element) => !moved.includes(element));
    return reorder(board, [...others, ...moved]);
}

/** Passe les éléments à l'arrière-plan en conservant leur ordre relatif. */
export function sendToBack(board: Board, ids: readonly string[]): Board {
    const moved = pickElements(board, ids);
    const others = board.elements.filter((element) => !moved.includes(element));
    return reorder(board, [...moved, ...others]);
}

function reorder(board: Board, elements: WireframeElement[]): Board {
    const isUnchanged = elements.every((element, index) => element === board.elements[index]);
    return isUnchanged ? board : { ...board, elements };
}

/** Hauteur effective de la page : jamais moins que la hauteur de l'écran (qui peut changer de format). */
export function resolvePageHeight(board: Board): number {
    return Math.max(FRAME_PRESETS[board.frameId].height, board.pageHeight ?? 0);
}

/** La page défile quand elle est plus haute que l'écran. */
export function isScrollablePage(board: Board): boolean {
    return resolvePageHeight(board) > FRAME_PRESETS[board.frameId].height;
}

/**
 * Fixe la hauteur de la page, aimantée à la grille. Une page qui ne dépasse pas l'écran d'au moins
 * un pas de grille redevient non défilante : les hauteurs d'écran ne sont pas toutes des multiples
 * de la grille (812 → 816 ne doit pas créer 4 px de défilement). Renvoie la même instance si rien ne change.
 */
export function setPageHeight(board: Board, height: number): Board {
    const snapped = snapToGrid(height);
    const { pageHeight: _previous, ...rest } = board;
    const isLonger = snapped >= FRAME_PRESETS[board.frameId].height + GRID_SIZE;
    const next: Board = isLonger ? { ...rest, pageHeight: snapped } : rest;
    return next.pageHeight === board.pageHeight ? board : next;
}

export function changeFrame(board: Board, frameId: FramePresetId): Board {
    if (board.frameId === frameId) return board;
    return { ...board, frameId };
}

export function renameBoard(board: Board, name: string): Board {
    const trimmed = name.trim();
    if (!trimmed || trimmed === board.name) return board;
    return { ...board, name: trimmed };
}

export function clearElements(board: Board): Board {
    if (board.elements.length === 0) return board;
    return { ...board, elements: [] };
}
