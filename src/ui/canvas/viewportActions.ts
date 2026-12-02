import { useBoardStore } from '../../application/boardStore';
import type { Position } from '../../domain/element/WireframeElement';
import { findSlot, layoutBoards } from './boardLayout';
import { useViewport } from './viewportStore';

function currentLayout() {
    return layoutBoards(useBoardStore.getState().workspace.boards);
}

/** Zoome pour que la ligne de boards la plus large, emplacement « nouveau board » compris, tienne en largeur. */
export function fitAllBoards(): void {
    useViewport.getState().fitContent(currentLayout().contentWidth);
}

export function revealBoard(boardId: string): void {
    const slot = findSlot(currentLayout(), boardId);
    if (slot) useViewport.getState().revealArea(slot.x, slot.y, slot.width);
}

/** Cadre l'écran du board (le haut de la page s'il défile) et le centre. */
export function focusBoard(boardId: string): void {
    const slot = findSlot(currentLayout(), boardId);
    if (slot) useViewport.getState().focusArea(slot.x, slot.y, slot.width, slot.frame.height);
}

/** Centre de la zone visible, relatif au board et ramené à l'intérieur de son écran. */
export function visibleCenterOnBoard(boardId: string): Position {
    const center = useViewport.getState().getVisibleCenter();
    const slot = findSlot(currentLayout(), boardId);
    if (!slot) return center;
    return {
        x: Math.min(slot.width, Math.max(0, center.x - slot.x)),
        y: Math.min(slot.frame.height, Math.max(0, center.y - slot.y)),
    };
}
