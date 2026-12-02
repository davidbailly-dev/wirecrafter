import type { DragEvent } from 'react';
import { useBoardStore } from '../../application/boardStore';
import { ELEMENT_CATALOG, ELEMENT_TYPES } from '../../domain/element/elementCatalog';
import type { ElementType } from '../../domain/element/WireframeElement';
import { PALETTE_MIME } from '../canvas/Canvas';
import { visibleCenterOnBoard } from '../canvas/viewportActions';
import { PaletteIcon } from './PaletteIcon';

export function Palette() {
    const handleDragStart = (type: ElementType) => (event: DragEvent) => {
        event.dataTransfer.setData(PALETTE_MIME, type);
        event.dataTransfer.effectAllowed = 'copy';
    };

    const handleClick = (type: ElementType) => {
        const { activeBoardId, addElement } = useBoardStore.getState();
        addElement(type, visibleCenterOnBoard(activeBoardId), 'auto');
    };

    return (
        <aside className="palette">
            <h2 className="panel-title">Composants</h2>
            <div className="palette__list">
                {ELEMENT_TYPES.map((type) => (
                    <button
                        key={type}
                        type="button"
                        className="palette__item"
                        draggable
                        onDragStart={handleDragStart(type)}
                        onClick={() => handleClick(type)}
                        title={`Glisser sur le canvas ou cliquer pour ajouter : ${ELEMENT_CATALOG[type].name}`}
                    >
                        <PaletteIcon type={type} />
                        <span>{ELEMENT_CATALOG[type].name}</span>
                    </button>
                ))}
            </div>
            <p className="palette__hint">Glisse un composant sur l’écran, ou clique dessus pour l’ajouter à l’écran actif.</p>
        </aside>
    );
}
