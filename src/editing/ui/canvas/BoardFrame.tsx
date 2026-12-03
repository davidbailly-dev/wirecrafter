import { Copy, FileDown, GripVertical, Plus, Trash } from 'lucide-react';
import { memo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useBoardStore } from '../../application/boardStore';
import { trackPointer } from '../../../shared/ui/dom';
import { startBoardDrag, useBoardDrag } from './boardDrag';
import type { BoardSlot, GhostSlot } from './boardLayout';
import { ElementNode } from './ElementNode';
import { revealBoard } from './viewportActions';
import { useViewport } from './viewportStore';

interface BoardFrameProps {
    slot: BoardSlot;
    isActive: boolean;
    /** Plusieurs boards : il peut être supprimé et réordonné. */
    canRemove: boolean;
    selectedIds: readonly string[];
    showGrid: boolean;
    /** Exporte cet écran : action fournie par l'application, l'édition ne connaît pas l'export. */
    onExport: (boardId: string) => void;
}

export const BoardFrame = memo(function BoardFrame({
    slot,
    isActive,
    canRemove,
    selectedIds,
    showGrid,
    onExport,
}: BoardFrameProps) {
    const { board, frame } = slot;
    const dragOffsetX = useBoardDrag((state) => (state.drag?.boardId === board.id ? state.drag.offsetX : null));
    const dragOffsetY = useBoardDrag((state) => (state.drag?.boardId === board.id ? state.drag.offsetY : null));

    // Active le board ; l'événement continue de remonter pour que le canvas gère la sélection (clic, rectangle).
    const handlePointerDown = (event: PointerEvent) => {
        if (event.button === 0 && !useViewport.getState().isPanMode) useBoardStore.getState().setActiveBoard(board.id);
    };

    const handleRemove = () => {
        const count = board.elements.length;
        const content = count === 1 ? 'et son élément' : `et ses ${count} éléments`;
        const question = `Supprimer « ${board.name} » ${content} ? (Ctrl+Z pour annuler)`;
        if (count === 0 || window.confirm(question)) useBoardStore.getState().removeBoard(board.id);
    };

    const handleGripPointerDown = (event: PointerEvent) => {
        if (event.button !== 0) return;
        event.preventDefault();
        useBoardStore.getState().setActiveBoard(board.id);
        startBoardDrag(board.id, event);
    };

    /** Allonge ou raccourcit la page (aimantée à la grille, jamais plus courte que l'écran). */
    const handlePageResizeStart = (event: PointerEvent) => {
        if (event.button !== 0) return;
        event.stopPropagation();
        event.preventDefault();
        const store = useBoardStore.getState();
        store.setActiveBoard(board.id);
        store.beginGesture();
        const startHeight = slot.height;
        const zoom = useViewport.getState().zoom;
        trackPointer(
            event,
            (_dx, dy) => useBoardStore.getState().previewPageHeight(board.id, startHeight + dy / zoom),
            () => useBoardStore.getState().endGesture(),
        );
    };

    const isScrollable = slot.height > frame.height;
    const isDragged = dragOffsetX !== null;
    const className = ['frame', showGrid && 'frame--grid', isActive && 'frame--active', isDragged && 'frame--dragged']
        .filter(Boolean)
        .join(' ');

    return (
        <div
            className={className}
            style={{
                left: slot.x,
                top: slot.y,
                width: slot.width,
                height: slot.height,
                transform: isDragged ? `translate(${dragOffsetX}px, ${dragOffsetY}px)` : undefined,
            }}
            onPointerDown={handlePointerDown}
        >
            <div className="frame__header" onPointerDown={(event) => event.stopPropagation()}>
                {canRemove && (
                    <span
                        className="frame__action frame__grip"
                        title="Glisser pour déplacer l’écran"
                        onPointerDown={handleGripPointerDown}
                    >
                        <GripVertical size={14} strokeWidth={1.75} absoluteStrokeWidth />
                    </span>
                )}
                <BoardName boardId={board.id} name={board.name} />
                <span className="frame__format">
                    {frame.name} · {frame.width} × {frame.height}
                    {isScrollable && ` · page de ${slot.height}`}
                </span>
                <button
                    type="button"
                    className="frame__action frame__duplicate"
                    title="Dupliquer l’écran"
                    onClick={() => {
                        const copyId = useBoardStore.getState().duplicateBoard(board.id);
                        if (copyId) revealBoard(copyId);
                    }}
                >
                    <Copy size={14} strokeWidth={1.75} absoluteStrokeWidth />
                </button>
                <button
                    type="button"
                    className="frame__action frame__export"
                    title="Exporter cet écran pour une IA"
                    onClick={() => onExport(board.id)}
                >
                    <FileDown size={14} strokeWidth={1.75} absoluteStrokeWidth />
                </button>
                {canRemove && (
                    <button type="button" className="frame__action frame__remove" title="Supprimer l’écran" onClick={handleRemove}>
                        <Trash size={14} strokeWidth={1.75} absoluteStrokeWidth />
                    </button>
                )}
            </div>
            {board.elements.map((element) => {
                const isSelected = selectedIds.includes(element.id);
                return (
                    <ElementNode
                        key={element.id}
                        element={element}
                        isSelected={isSelected}
                        isSoleSelection={isSelected && selectedIds.length === 1}
                    />
                );
            })}
            {isScrollable && (
                <div className="frame__fold" style={{ top: frame.height }}>
                    <span className="frame__fold-label">Bas de l’écran · {frame.height}</span>
                </div>
            )}
            <div
                className="frame__page-handle"
                title="Glisser pour allonger la page (double-clic : hauteur de l’écran)"
                onPointerDown={handlePageResizeStart}
                onDoubleClick={() => useBoardStore.getState().setPageHeight(board.id, frame.height)}
            />
        </div>
    );
});

/** Nom du board, renommé par double-clic. */
function BoardName({ boardId, name }: { boardId: string; name: string }) {
    const [draft, setDraft] = useState<string | null>(null);

    if (draft === null) {
        return (
            <span
                className="frame__name"
                title="Double-clic pour renommer"
                onPointerDown={() => useBoardStore.getState().setActiveBoard(boardId)}
                onDoubleClick={() => setDraft(name)}
            >
                {name}
            </span>
        );
    }

    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') setDraft(null);
    };

    return (
        <input
            className="frame__name-input"
            autoFocus
            value={draft}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => {
                useBoardStore.getState().renameBoard(boardId, draft);
                setDraft(null);
            }}
            onKeyDown={handleKeyDown}
        />
    );
}

/** Emplacement grisé après le dernier board : un clic ajoute un nouveau board. */
export function NewBoardPlaceholder({ ghost }: { ghost: GhostSlot }) {
    const handleClick = () => {
        // Un clic qui termine un déplacement de la vue (espace + glisser) ne doit pas ajouter de board.
        if (useViewport.getState().isPanMode) return;
        const boardId = useBoardStore.getState().addBoard();
        revealBoard(boardId);
    };

    return (
        <button
            type="button"
            className="frame-ghost"
            style={{ left: ghost.x, top: ghost.y, width: ghost.width, height: ghost.height }}
            onClick={handleClick}
            title="Ajouter un écran"
        >
            <span className="frame-ghost__label">Nouvel écran</span>
            <Plus className="frame-ghost__icon" size={Math.min(160, ghost.width / 3)} strokeWidth={1.5} />
        </button>
    );
}
