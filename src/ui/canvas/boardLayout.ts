import { resolvePageHeight, type Board } from '../../domain/board/Board';
import { FRAME_PRESETS, type FramePreset } from '../../domain/board/Frame';

/** Horizontal placement of the boards on the canvas (presentation only). */

export const BOARD_GAP = 160;
const GHOST_MAX_WIDTH = 480;

export interface BoardSlot {
    board: Board;
    frame: FramePreset;
    x: number;
    width: number;
    height: number;
}

export interface GhostSlot {
    x: number;
    width: number;
    height: number;
}

export interface BoardLayout {
    slots: BoardSlot[];
    ghost: GhostSlot;
    /** Total width, ghost included. */
    contentWidth: number;
}

export function layoutBoards(boards: Board[]): BoardLayout {
    let x = 0;
    const slots = boards.map((board) => {
        const frame = FRAME_PRESETS[board.frameId];
        // Hauteur choisie par l'auteur (page défilante), jamais déduite des éléments : un élément placé
        // plus bas dépasse du cadre.
        const slot = { board, frame, x, width: frame.width, height: resolvePageHeight(board) };
        x += frame.width + BOARD_GAP;
        return slot;
    });

    const lastFrame = slots[slots.length - 1].frame;
    const ghost = { x, width: Math.min(lastFrame.width, GHOST_MAX_WIDTH), height: lastFrame.height };
    return { slots, ghost, contentWidth: ghost.x + ghost.width };
}

export function findSlot(layout: BoardLayout, boardId: string): BoardSlot | undefined {
    return layout.slots.find((slot) => slot.board.id === boardId);
}

/**
 * Position finale d'un board déplacé dont le centre est en `centerX` : le nombre d'autres boards
 * dont le milieu est à sa gauche.
 */
export function insertionIndexAt(layout: BoardLayout, boardId: string, centerX: number): number {
    return layout.slots.filter((slot) => slot.board.id !== boardId && slot.x + slot.width / 2 < centerX).length;
}

/** Abscisse du trait d'insertion pour une position finale : au milieu de l'espace entre deux boards. */
export function insertionMarkerX(layout: BoardLayout, boardId: string, index: number): number {
    const others = layout.slots.filter((slot) => slot.board.id !== boardId);
    if (index < others.length) return others[index].x - BOARD_GAP / 2;
    const last = others[others.length - 1];
    return last.x + last.width + BOARD_GAP / 2;
}

/** What lies under a horizontal stage position: the closest board, or the ghost. */
export function slotAt(layout: BoardLayout, stageX: number): BoardSlot | 'ghost' {
    if (stageX >= layout.ghost.x - BOARD_GAP / 2) return 'ghost';
    let closest = layout.slots[0];
    let closestDistance = Infinity;
    for (const slot of layout.slots) {
        const distance = stageX < slot.x ? slot.x - stageX : Math.max(0, stageX - (slot.x + slot.width));
        if (distance < closestDistance) {
            closest = slot;
            closestDistance = distance;
        }
    }
    return closest;
}
