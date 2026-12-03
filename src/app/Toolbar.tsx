import { selectActiveBoard, useBoardStore } from '../editing/application/boardStore';
import { FRAME_PRESET_IDS, FRAME_PRESETS, type FramePresetId } from '../editing/domain/board/Frame';
import { fitAllBoards } from '../editing/ui/canvas/viewportActions';
import { useViewport } from '../editing/ui/canvas/viewportStore';
import { BoardNavigator } from '../editing/ui/navigator/BoardNavigator';
import { exportWorkspace } from './exportActions';
import { WorkspaceSwitcher } from '../workspaces/ui/WorkspaceSwitcher';

const ZOOM_STEP = 1.25;

export function Toolbar() {
    const activeBoard = useBoardStore(selectActiveBoard);
    const frameId = activeBoard.frameId;
    const canUndo = useBoardStore((state) => state.past.length > 0);
    const canRedo = useBoardStore((state) => state.future.length > 0);
    const hasElements = activeBoard.elements.length > 0;
    const zoom = useViewport((state) => state.zoom);
    const showGrid = useViewport((state) => state.showGrid);

    const board = useBoardStore.getState();
    const viewport = useViewport.getState();

    const handleClear = () => {
        if (window.confirm(`Effacer tous les éléments de « ${activeBoard.name} » ? (Ctrl+Z pour annuler)`)) board.clearBoard();
    };

    const handleFrameChange = (id: FramePresetId) => {
        board.setFrame(id);
        fitAllBoards();
    };

    return (
        <header className="toolbar">
            <span className="toolbar__brand">Wirecrafter</span>

            <WorkspaceSwitcher onExport={exportWorkspace} />

            <BoardNavigator />

            <div className="toolbar__group" title={`Format de « ${activeBoard.name} »`}>
                {FRAME_PRESET_IDS.map((id) => (
                    <button
                        key={id}
                        type="button"
                        className={['btn', id === frameId && 'btn--active'].filter(Boolean).join(' ')}
                        onClick={() => handleFrameChange(id)}
                    >
                        {FRAME_PRESETS[id].name}
                    </button>
                ))}
            </div>

            <div className="toolbar__group">
                <button type="button" className="btn" onClick={board.undo} disabled={!canUndo} title="Annuler (Ctrl+Z)">
                    ↶ Annuler
                </button>
                <button type="button" className="btn" onClick={board.redo} disabled={!canRedo} title="Rétablir (Ctrl+Maj+Z)">
                    ↷ Rétablir
                </button>
            </div>

            <div className="toolbar__spacer" />

            <div className="toolbar__group">
                <button
                    type="button"
                    className={['btn', showGrid && 'btn--active'].filter(Boolean).join(' ')}
                    onClick={viewport.toggleGrid}
                >
                    Grille
                </button>
            </div>

            <div className="toolbar__group">
                <button type="button" className="btn" onClick={() => viewport.zoomBy(1 / ZOOM_STEP)} title="Dézoomer">
                    −
                </button>
                <button type="button" className="btn toolbar__zoom" onClick={() => viewport.zoomTo(1)} title="Zoom à 100 %">
                    {Math.round(zoom * 100)} %
                </button>
                <button type="button" className="btn" onClick={() => viewport.zoomBy(ZOOM_STEP)} title="Zoomer">
                    +
                </button>
                <button
                    type="button"
                    className="btn"
                    onClick={fitAllBoards}
                    title="Afficher tous les écrans"
                >
                    Ajuster
                </button>
            </div>

            <button type="button" className="btn btn--danger" onClick={handleClear} disabled={!hasElements}>
                Vider l’écran
            </button>
        </header>
    );
}
