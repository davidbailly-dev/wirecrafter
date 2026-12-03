import { useEffect } from 'react';
import { useBoardStore } from '../application/boardStore';
import { GRID_SIZE } from '../domain/element/geometry';
import { isEditableTarget, isModalOpen } from '../../shared/ui/dom';

const ARROW_DIRECTIONS: Record<string, [number, number]> = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
};

export function useKeyboardShortcuts(): void {
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            // Pendant une saisie ou derrière une fenêtre modale, les raccourcis n'agissent pas sur le canevas.
            if (isEditableTarget(event.target) || isModalOpen()) return;

            const store = useBoardStore.getState();
            const withModifier = event.ctrlKey || event.metaKey;
            const key = event.key.toLowerCase();

            if (withModifier && key === 'z') {
                event.preventDefault();
                if (event.shiftKey) store.redo();
                else store.undo();
                return;
            }
            if (withModifier && key === 'y') {
                event.preventDefault();
                store.redo();
                return;
            }
            // Sans élément sélectionné, Ctrl+C garde son comportement natif (copie du texte sélectionné).
            if (withModifier && key === 'c') {
                if (store.copySelected()) event.preventDefault();
                return;
            }
            if (withModifier && key === 'v') {
                if (store.paste()) event.preventDefault();
                return;
            }
            if (withModifier && key === 'a') {
                event.preventDefault();
                store.selectAll();
                return;
            }
            if (withModifier && key === 'd') {
                event.preventDefault();
                store.duplicateSelected();
                return;
            }
            if (key === 'delete' || key === 'backspace') {
                event.preventDefault();
                store.deleteSelected();
                return;
            }
            if (key === 'escape') {
                store.selectElement(null);
                return;
            }

            const direction = ARROW_DIRECTIONS[event.key];
            if (direction && store.selectedIds.length > 0) {
                event.preventDefault();
                const step = event.shiftKey ? GRID_SIZE : 1;
                store.nudgeSelected(direction[0] * step, direction[1] * step);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);
}
