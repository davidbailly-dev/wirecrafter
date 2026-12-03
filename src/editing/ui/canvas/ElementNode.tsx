import { Pin } from 'lucide-react';
import { memo, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useBoardStore } from '../../application/boardStore';
import { findElement } from '../../domain/board/Board';
import { findBoardOfElement } from '../../domain/board/Workspace';
import { ELEMENT_CATALOG, hasLabel } from '../../domain/element/elementCatalog';
import { resolveProperty } from '../../domain/element/elementProperties';
import { moveBy, RESIZE_HANDLES, resizeGroup, type ResizeHandle } from '../../domain/element/geometry';
import type { ElementPatch, WireframeElement } from '../../domain/element/WireframeElement';
import { ElementView } from '../elements/ElementView';
import { ICON_SEARCH_INPUT_ID } from '../inspector/IconPicker';
import { blurActiveElement, trackPointer } from '../../../shared/ui/dom';
import { useViewport } from './viewportStore';

/** Distance (px écran) en dessous de laquelle un appui est un clic et non un glisser. */
const CLICK_TOLERANCE_PX = 3;

interface ElementNodeProps {
    element: WireframeElement;
    isSelected: boolean;
    /** Seul élément sélectionné : ses dimensions sont affichées en permanence. */
    isSoleSelection: boolean;
}

export const ElementNode = memo(function ElementNode({ element, isSelected, isSoleSelection }: ElementNodeProps) {
    const [isEditing, setIsEditing] = useState(false);
    const [isResizing, setIsResizing] = useState(false);

    // Désélectionné : l'édition du texte s'arrête. Ajusté pendant le rendu, sans effet ni rendu intermédiaire.
    const [wasSelected, setWasSelected] = useState(isSelected);
    if (isSelected !== wasSelected) {
        setWasSelected(isSelected);
        if (!isSelected) setIsEditing(false);
    }

    /** Éléments sélectionnés (sur le board de cet élément), au moment du début d'un geste. */
    const selectedElements = (): WireframeElement[] => {
        const { workspace, selectedIds } = useBoardStore.getState();
        const board = findBoardOfElement(workspace, element.id);
        if (!board) return [];
        return selectedIds
            .map((id) => findElement(board, id))
            .filter((selected): selected is WireframeElement => selected !== undefined);
    };

    const handlePointerDown = (event: PointerEvent) => {
        if (isEditing) {
            event.stopPropagation();
            return;
        }
        // Laisse le canvas gérer le déplacement de la vue (bouton du milieu ou espace maintenu).
        if (event.button !== 0 || useViewport.getState().isPanMode) return;

        event.stopPropagation();
        blurActiveElement();

        const store = useBoardStore.getState();
        if (event.shiftKey) {
            store.toggleElementSelection(element.id);
            // Un élément retiré de la sélection ne se déplace pas.
            if (!useBoardStore.getState().selectedIds.includes(element.id)) return;
        } else if (!isSelected) {
            store.selectElement(element.id);
        }
        startMove(event, isSelected && !event.shiftKey);
    };

    /**
     * Déplace toute la sélection. L'aimantation est calculée sur l'élément saisi, puis le même
     * décalage est appliqué aux autres pour conserver leurs écarts.
     * `reduceOnClick` : un simple clic sur un élément d'une sélection multiple ne garde que lui.
     */
    const startMove = (event: PointerEvent, reduceOnClick: boolean) => {
        const store = useBoardStore.getState();
        const starts = selectedElements();
        if (starts.length === 0) return;

        store.beginGesture();
        const origin = { x: element.x, y: element.y };
        const zoom = useViewport.getState().zoom;
        let hasMoved = false;

        trackPointer(
            event,
            (dx, dy, moveEvent) => {
                if (!hasMoved && Math.hypot(dx, dy) < CLICK_TOLERANCE_PX) return;
                hasMoved = true;
                const target = moveBy(origin, dx / zoom, dy / zoom, !moveEvent.altKey);
                const shiftX = target.x - origin.x;
                const shiftY = target.y - origin.y;
                const patches: Record<string, ElementPatch> = Object.fromEntries(
                    starts.map((start) => [start.id, { x: start.x + shiftX, y: start.y + shiftY }]),
                );
                store.previewElements(patches);
            },
            () => {
                store.endGesture();
                if (!hasMoved && reduceOnClick && starts.length > 1) store.selectElement(element.id);
            },
        );
    };

    /**
     * Redimensionne toute la sélection : le même décalage de bord est appliqué à chaque élément
     * (des champs de même largeur restent de même largeur).
     */
    const handleResizeStart = (handle: ResizeHandle) => (event: PointerEvent) => {
        if (event.button !== 0) return;
        event.stopPropagation();

        const store = useBoardStore.getState();
        const starts = selectedElements();
        if (starts.length === 0) return;

        store.beginGesture();
        setIsResizing(true);
        const zoom = useViewport.getState().zoom;
        trackPointer(
            event,
            (dx, dy, moveEvent) =>
                store.previewElements(resizeGroup(starts, element.id, handle, dx / zoom, dy / zoom, !moveEvent.altKey)),
            () => {
                setIsResizing(false);
                store.endGesture();
            },
        );
    };

    const handleDoubleClick = () => {
        // Les icônes se choisissent dans le sélecteur de l'inspecteur plutôt qu'au clavier.
        if (element.type === 'icon') document.getElementById(ICON_SEARCH_INPUT_ID)?.focus();
        else if (hasLabel(element.type)) setIsEditing(true);
    };

    const className = ['element', isSelected && 'element--selected'].filter(Boolean).join(' ');

    return (
        <div
            className={className}
            style={{ left: element.x, top: element.y, width: element.width, height: element.height }}
            onPointerDown={handlePointerDown}
            onDoubleClick={handleDoubleClick}
        >
            <ElementView element={element} />

            {/* Indication d'édition, hors maquette : l'élément reste fixe quand la page défile. */}
            {resolveProperty(element, 'scrollBehavior') === 'fixed' && (
                <span className="element__badge" title="Fixe à l’écran : ne défile pas avec la page">
                    <Pin strokeWidth={2} />
                </span>
            )}

            {isEditing && <LabelEditor element={element} onClose={() => setIsEditing(false)} />}

            {isSelected &&
                !isEditing &&
                RESIZE_HANDLES.map((handle) => (
                    <div key={handle} className={`handle handle--${handle}`} onPointerDown={handleResizeStart(handle)} />
                ))}
            {(isSoleSelection || isResizing) && !isEditing && (
                <span className="element__size">
                    {element.width} × {element.height}
                </span>
            )}
        </div>
    );
});

function LabelEditor({ element, onClose }: { element: WireframeElement; onClose: () => void }) {
    const [value, setValue] = useState(element.label);
    const isCancelled = useRef(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const { multiline } = ELEMENT_CATALOG[element.type];

    useEffect(() => {
        textareaRef.current?.focus();
        textareaRef.current?.select();
    }, []);

    const handleBlur = () => {
        if (!isCancelled.current) useBoardStore.getState().updateElement(element.id, { label: value });
        onClose();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
        const validates = event.key === 'Enter' && (event.ctrlKey || event.metaKey || (!multiline && !event.shiftKey));
        if (validates) {
            event.preventDefault();
            textareaRef.current?.blur();
        } else if (event.key === 'Escape') {
            isCancelled.current = true;
            textareaRef.current?.blur();
        }
    };

    return (
        <textarea
            ref={textareaRef}
            className="element__editor"
            style={{ textAlign: element.textAlign }}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
        />
    );
}
