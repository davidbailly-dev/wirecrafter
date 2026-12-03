import { create } from 'zustand';
import { useBoardStore } from '../../application/boardStore';
import { trackPointer } from '../../../shared/ui/dom';
import { findSlot, insertionAt, layoutBoards, type InsertionMarker } from './boardLayout';
import { revealBoard } from './viewportActions';
import { useViewport } from './viewportStore';

/** Réordonnancement d'un board en cours, par sa poignée (présentation uniquement). */
interface BoardDrag {
    boardId: string;
    /** Décalage du board suivant le pointeur, en coordonnées du stage. */
    offsetX: number;
    offsetY: number;
    /** Position finale si le board était relâché maintenant. */
    targetIndex: number;
    marker: InsertionMarker;
    /** Position actuelle du board : relâcher à cet index ne change rien. */
    sourceIndex: number;
}

interface BoardDragState {
    drag: BoardDrag | null;
}

export const useBoardDrag = create<BoardDragState>()(() => ({ drag: null }));

/**
 * Démarre le déplacement d'un board depuis sa poignée. La position d'insertion dépend du centre
 * horizontal et du haut du board déplacé ; le déplacement est appliqué au relâchement (une étape
 * d'historique). Échap annule.
 */
export function startBoardDrag(boardId: string, startEvent: { clientX: number; clientY: number }): void {
    const layout = layoutBoards(useBoardStore.getState().workspace.boards);
    const slot = findSlot(layout, boardId);
    if (!slot) return;

    const sourceIndex = layout.slots.indexOf(slot);
    const zoom = useViewport.getState().zoom;
    const startCenter = slot.x + slot.width / 2;
    const insertionFor = (offsetX: number, offsetY: number) =>
        insertionAt(layout, boardId, startCenter + offsetX, slot.y + offsetY);
    let isCancelled = false;

    const start = insertionFor(0, 0);
    useBoardDrag.setState({
        drag: { boardId, offsetX: 0, offsetY: 0, targetIndex: start.index, marker: start.marker, sourceIndex },
    });

    const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key !== 'Escape') return;
        isCancelled = true;
        useBoardDrag.setState({ drag: null });
    };
    window.addEventListener('keydown', handleKeyDown);

    trackPointer(
        startEvent,
        (dx, dy) => {
            if (isCancelled) return;
            const offsetX = dx / zoom;
            const offsetY = dy / zoom;
            const { index, marker } = insertionFor(offsetX, offsetY);
            useBoardDrag.setState({ drag: { boardId, offsetX, offsetY, targetIndex: index, marker, sourceIndex } });
        },
        () => {
            window.removeEventListener('keydown', handleKeyDown);
            const { drag } = useBoardDrag.getState();
            useBoardDrag.setState({ drag: null });
            if (isCancelled || !drag || drag.targetIndex === sourceIndex) return;
            useBoardStore.getState().moveBoard(boardId, drag.targetIndex);
            revealBoard(boardId);
        },
    );
}
