import { create } from 'zustand';
import { useBoardStore } from '../../application/boardStore';
import { trackPointer } from '../shared/dom';
import { findSlot, insertionIndexAt, layoutBoards } from './boardLayout';
import { revealBoard } from './viewportActions';
import { useViewport } from './viewportStore';

/** Réordonnancement d'un board en cours, par sa poignée (présentation uniquement). */
interface BoardDrag {
    boardId: string;
    /** Décalage horizontal du board suivant le pointeur, en coordonnées du stage. */
    offsetX: number;
    /** Position finale si le board était relâché maintenant. */
    targetIndex: number;
    /** Position actuelle du board : relâcher à cet index ne change rien. */
    sourceIndex: number;
}

interface BoardDragState {
    drag: BoardDrag | null;
}

export const useBoardDrag = create<BoardDragState>()(() => ({ drag: null }));

/**
 * Démarre le déplacement d'un board depuis sa poignée. La position d'insertion dépend du centre
 * du board déplacé ; le déplacement est appliqué au relâchement (une étape d'historique).
 * Échap annule.
 */
export function startBoardDrag(boardId: string, startEvent: { clientX: number; clientY: number }): void {
    const layout = layoutBoards(useBoardStore.getState().workspace.boards);
    const slot = findSlot(layout, boardId);
    if (!slot) return;

    const sourceIndex = layout.slots.indexOf(slot);
    const zoom = useViewport.getState().zoom;
    const startCenter = slot.x + slot.width / 2;
    let isCancelled = false;

    useBoardDrag.setState({ drag: { boardId, offsetX: 0, targetIndex: sourceIndex, sourceIndex } });

    const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key !== 'Escape') return;
        isCancelled = true;
        useBoardDrag.setState({ drag: null });
    };
    window.addEventListener('keydown', handleKeyDown);

    trackPointer(
        startEvent,
        (dx) => {
            if (isCancelled) return;
            const offsetX = dx / zoom;
            const targetIndex = insertionIndexAt(layout, boardId, startCenter + offsetX);
            useBoardDrag.setState({ drag: { boardId, offsetX, targetIndex, sourceIndex } });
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
