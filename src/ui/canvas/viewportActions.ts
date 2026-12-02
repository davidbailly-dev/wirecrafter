import { useBoardStore } from '../../application/boardStore';
import type { Position } from '../../domain/element/WireframeElement';
import { findSlot, layoutBoards } from './boardLayout';
import { useViewport } from './viewportStore';

function currentLayout() {
    return layoutBoards(useBoardStore.getState().workspace.boards);
}

/** Zooms so that every board, and the "new board" placeholder, fit in width. */
export function fitAllBoards(): void {
    useViewport.getState().fitContent(currentLayout().contentWidth);
}

export function revealBoard(boardId: string): void {
    const slot = findSlot(currentLayout(), boardId);
    if (slot) useViewport.getState().revealRange(slot.x, slot.width);
}

/** Center of the visible area, relative to the board and kept inside it horizontally. */
export function visibleCenterOnBoard(boardId: string): Position {
    const center = useViewport.getState().getVisibleCenter();
    const slot = findSlot(currentLayout(), boardId);
    if (!slot) return center;
    return {
        x: Math.min(slot.width, Math.max(0, center.x - slot.x)),
        y: Math.min(slot.frame.height, Math.max(0, center.y)),
    };
}
