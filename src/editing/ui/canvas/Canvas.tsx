import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type DragEvent, type PointerEvent } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useBoardStore } from '../../application/boardStore';
import { findBoard } from '../../domain/board/Workspace';
import { findElementsInside } from '../../domain/board/Board';
import { isElementType } from '../../domain/element/elementCatalog';
import type { Bounds } from '../../domain/element/WireframeElement';
import { blurActiveElement, isEditableTarget, isModalOpen, trackPointer } from '../../../shared/ui/dom';
import { BoardFrame, NewBoardPlaceholder } from './BoardFrame';
import { useBoardDrag } from './boardDrag';
import { layoutBoards, slotAt, type BoardLayout, type BoardSlot } from './boardLayout';
import { fitAllBoards, revealBoard } from './viewportActions';
import { useViewport } from './viewportStore';

export const PALETTE_MIME = 'application/x-wirecrafter-element';

const WHEEL_ZOOM_SPEED = 0.002;
const LINE_HEIGHT_PX = 16;
/** Distance (px écran) à parcourir avant que l'appui sur le fond devienne un rectangle de sélection. */
const MARQUEE_THRESHOLD_PX = 3;

/** Rectangle entre deux points, quel que soit le sens du glisser. */
function boundsBetween(ax: number, ay: number, bx: number, by: number): Bounds {
    return { x: Math.min(ax, bx), y: Math.min(ay, by), width: Math.abs(bx - ax), height: Math.abs(by - ay) };
}

/** Board visé par un rectangle de sélection : le plus proche du point de départ. */
function marqueeSlotAt(layout: BoardLayout, stageX: number, stageY: number): BoardSlot {
    const slot = slotAt(layout, stageX, stageY);
    return slot === 'ghost' ? layout.slots[layout.slots.length - 1] : slot;
}

interface CanvasProps {
    /** Exporte un écran : action fournie par l'application, l'édition ne connaît pas l'export. */
    onExportBoard: (boardId: string) => void;
}

export function Canvas({ onExportBoard }: CanvasProps) {
    const viewportRef = useRef<HTMLDivElement>(null);
    const [isPanning, setIsPanning] = useState(false);
    /** Rectangle de sélection en cours, en coordonnées du viewport. */
    const [marquee, setMarquee] = useState<Bounds | null>(null);

    const boards = useBoardStore((state) => state.workspace.boards);
    const activeBoardId = useBoardStore((state) => state.activeBoardId);
    const selectedIds = useBoardStore((state) => state.selectedIds);
    const zoom = useViewport((state) => state.zoom);
    const panX = useViewport((state) => state.panX);
    const panY = useViewport((state) => state.panY);
    const isPanMode = useViewport((state) => state.isPanMode);
    const showGrid = useViewport((state) => state.showGrid);
    const isReady = useViewport((state) => state.viewportWidth > 0);
    // Sans le décalage : le canvas ne se re-rend que quand la position d'insertion change.
    const boardDrag = useBoardDrag(
        useShallow(({ drag }) =>
            drag
                ? {
                      targetIndex: drag.targetIndex,
                      sourceIndex: drag.sourceIndex,
                      markerX: drag.marker.x,
                      markerY: drag.marker.y,
                      markerHeight: drag.marker.height,
                  }
                : null,
        ),
    );

    const layout = layoutBoards(boards);

    // Suit la taille du viewport.
    useLayoutEffect(() => {
        const viewport = viewportRef.current!;
        const observer = new ResizeObserver(([entry]) =>
            useViewport.getState().setViewportSize(entry.contentRect.width, entry.contentRect.height),
        );
        observer.observe(viewport);
        return () => observer.disconnect();
    }, []);

    // Cadre tout le contenu dès que la taille du viewport est connue, et à l'ouverture d'un autre workspace.
    const workspaceId = useBoardStore((state) => state.workspace.id);
    useLayoutEffect(() => {
        if (isReady) fitAllBoards();
    }, [isReady, workspaceId]);

    // Molette : déplacement de la vue, ou zoom avec Ctrl / pincement. Nécessite un écouteur non passif.
    useEffect(() => {
        const viewport = viewportRef.current!;
        const handleWheel = (event: WheelEvent) => {
            event.preventDefault();
            const scale = event.deltaMode === 1 ? LINE_HEIGHT_PX : 1;
            const deltaX = event.deltaX * scale;
            const deltaY = event.deltaY * scale;
            const viewportState = useViewport.getState();

            if (event.ctrlKey || event.metaKey) {
                const rect = viewport.getBoundingClientRect();
                viewportState.zoomAt(Math.exp(-deltaY * WHEEL_ZOOM_SPEED), event.clientX - rect.left, event.clientY - rect.top);
            } else if (event.shiftKey && deltaX === 0) {
                viewportState.panBy(-deltaY, 0);
            } else {
                viewportState.panBy(-deltaX, -deltaY);
            }
        };
        viewport.addEventListener('wheel', handleWheel, { passive: false });
        return () => viewport.removeEventListener('wheel', handleWheel);
    }, []);

    // Espace maintenu = mode déplacement de la vue (sauf pendant une saisie ou derrière une fenêtre modale).
    useEffect(() => {
        const { setPanMode } = useViewport.getState();
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.code !== 'Space' || isEditableTarget(event.target) || isModalOpen()) return;
            event.preventDefault();
            if (!event.repeat) setPanMode(true);
        };
        const handleKeyUp = (event: KeyboardEvent) => {
            if (event.code === 'Space') setPanMode(false);
        };
        const handleBlur = () => setPanMode(false);

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        window.addEventListener('blur', handleBlur);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
            window.removeEventListener('blur', handleBlur);
        };
    }, []);

    const handlePointerDown = (event: PointerEvent) => {
        const viewportState = useViewport.getState();

        if (event.button === 1 || (event.button === 0 && viewportState.isPanMode)) {
            event.preventDefault();
            const start = { x: viewportState.panX, y: viewportState.panY };
            setIsPanning(true);
            trackPointer(
                event,
                (dx, dy) => useViewport.getState().setPan(start.x + dx, start.y + dy),
                () => setIsPanning(false),
            );
            return;
        }

        if (event.button === 0) {
            blurActiveElement();
            const store = useBoardStore.getState();
            // Les boutons (ex. : « Nouvel écran ») gardent leur clic : pas de rectangle de sélection.
            if (event.target instanceof Element && event.target.closest('button')) {
                store.selectElement(null);
                return;
            }
            startMarquee(event);
        }
    };

    /**
     * Rectangle de sélection depuis le fond : sélectionne les éléments entièrement contenus,
     * sur le board le plus proche du point de départ. Avec Maj, ils s'ajoutent à la sélection.
     * Un simple clic sans Maj vide la sélection.
     */
    const startMarquee = (event: PointerEvent) => {
        const viewportRect = viewportRef.current!.getBoundingClientRect();
        const store = useBoardStore.getState();
        const { zoom, panX, panY } = useViewport.getState();
        const toStage = (clientX: number, clientY: number) => ({
            x: (clientX - viewportRect.left - panX) / zoom,
            y: (clientY - viewportRect.top - panY) / zoom,
        });

        const start = toStage(event.clientX, event.clientY);
        const slot = marqueeSlotAt(layout, start.x, start.y);
        const boardId = slot.board.id;
        const isAdditive = event.shiftKey;
        // Avec Maj, on complète la sélection seulement si elle est sur le même board.
        const isSelectionOnBoard = slot.board.elements.some((element) => store.selectedIds.includes(element.id));
        const initial = isAdditive && isSelectionOnBoard ? store.selectedIds : [];
        if (!isAdditive) store.selectElement(null);

        let isDragging = false;
        let lastSelection = '';
        trackPointer(
            event,
            (dx, dy) => {
                if (!isDragging && Math.hypot(dx, dy) < MARQUEE_THRESHOLD_PX) return;
                isDragging = true;
                const clientX = event.clientX + dx;
                const clientY = event.clientY + dy;
                setMarquee(
                    boundsBetween(
                        event.clientX - viewportRect.left,
                        event.clientY - viewportRect.top,
                        clientX - viewportRect.left,
                        clientY - viewportRect.top,
                    ),
                );

                const board = findBoard(useBoardStore.getState().workspace, boardId);
                if (!board) return;
                const current = toStage(clientX, clientY);
                const area = boundsBetween(start.x - slot.x, start.y - slot.y, current.x - slot.x, current.y - slot.y);
                const inside = findElementsInside(board, area);
                const selection = [...initial, ...inside.filter((id) => !initial.includes(id))];
                const key = selection.join(',');
                if (key === lastSelection) return;
                lastSelection = key;
                useBoardStore.getState().selectElements(boardId, selection);
            },
            () => setMarquee(null),
        );
    };

    const handleDragOver = (event: DragEvent) => {
        if (!event.dataTransfer.types.includes(PALETTE_MIME)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
    };

    /** Dépose sur le board le plus proche, ou sur un nouveau board quand on relâche au-dessus de l'emplacement grisé. */
    const handleDrop = (event: DragEvent) => {
        const type = event.dataTransfer.getData(PALETTE_MIME);
        if (!isElementType(type) || !viewportRef.current) return;
        event.preventDefault();

        const rect = viewportRef.current.getBoundingClientRect();
        const viewportState = useViewport.getState();
        const stageX = (event.clientX - rect.left - viewportState.panX) / viewportState.zoom;
        const stageY = (event.clientY - rect.top - viewportState.panY) / viewportState.zoom;

        const store = useBoardStore.getState();
        const target = slotAt(layout, stageX, stageY);
        if (target === 'ghost') {
            const boardId = store.addBoard();
            store.addElement(type, { x: stageX - layout.ghost.x, y: stageY - layout.ghost.y }, 'exact', boardId);
            revealBoard(boardId);
        } else {
            store.addElement(type, { x: stageX - target.x, y: stageY - target.y }, 'exact', target.board.id);
        }
    };

    const viewportClassName = [
        'viewport',
        isPanMode && 'viewport--pan',
        isPanning && 'viewport--panning',
        boardDrag && 'viewport--reordering',
    ]
        .filter(Boolean)
        .join(' ');

    const stageStyle = {
        transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
        '--zoom': zoom,
    } as CSSProperties;

    return (
        <div
            ref={viewportRef}
            className={viewportClassName}
            onPointerDown={handlePointerDown}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
        >
            <div className="stage" style={stageStyle}>
                {layout.slots.map((slot) => (
                    <BoardFrame
                        key={slot.board.id}
                        slot={slot}
                        isActive={boards.length > 1 && slot.board.id === activeBoardId}
                        canRemove={boards.length > 1}
                        selectedIds={selectedIds}
                        showGrid={showGrid}
                        onExport={onExportBoard}
                    />
                ))}
                <NewBoardPlaceholder ghost={layout.ghost} />
                {boardDrag && boardDrag.targetIndex !== boardDrag.sourceIndex && (
                    <div
                        className="board-insertion"
                        style={{ left: boardDrag.markerX, top: boardDrag.markerY, height: boardDrag.markerHeight }}
                    />
                )}
            </div>
            {marquee && (
                <div
                    className="marquee"
                    style={{ left: marquee.x, top: marquee.y, width: marquee.width, height: marquee.height }}
                />
            )}
        </div>
    );
}
