import { describe, expect, it } from 'vitest';
import { createWorkspace } from '../domain/board/Workspace';
import { createBoardStore } from './boardStore';

/** Store avec deux écrans : trois boutons sur le premier, un sur le second. */
function setup() {
    const store = createBoardStore(createWorkspace('ws', 'Projet', 'first'));
    const { addElement, addBoard, setActiveBoard } = store.getState();
    const ids = [100, 300, 500].map((y) => {
        addElement('button', { x: 200, y }, 'exact', 'first');
        return store.getState().selectedIds[0];
    });
    const secondBoardId = addBoard();
    addElement('button', { x: 200, y: 100 }, 'exact', secondBoardId);
    const otherId = store.getState().selectedIds[0];
    setActiveBoard('first');
    store.getState().selectElement(null);
    return { store, ids, otherId, secondBoardId };
}

describe('boardStore', () => {
    it('adds and removes elements with toggle', () => {
        const { store, ids } = setup();
        store.getState().toggleElementSelection(ids[0]);
        store.getState().toggleElementSelection(ids[2]);
        expect(store.getState().selectedIds).toEqual([ids[0], ids[2]]);
        store.getState().toggleElementSelection(ids[0]);
        expect(store.getState().selectedIds).toEqual([ids[2]]);
    });

    it('restarts the selection when toggling an element of another board', () => {
        const { store, ids, otherId, secondBoardId } = setup();
        store.getState().selectElements('first', ids);
        store.getState().toggleElementSelection(otherId);
        expect(store.getState().selectedIds).toEqual([otherId]);
        expect(store.getState().activeBoardId).toBe(secondBoardId);
    });

    it('selects all the elements of the active board only', () => {
        const { store, ids } = setup();
        store.getState().selectAll();
        expect(store.getState().selectedIds).toEqual(ids);
    });

    it('moves, duplicates and deletes the whole selection as single undoable steps', () => {
        const { store, ids } = setup();
        store.getState().selectElements('first', [ids[0], ids[1]]);

        store.getState().nudgeSelected(8, 0);
        const moved = store.getState().workspace.boards[0].elements;
        expect(moved.map((element) => element.x)).toEqual([144, 144, 136]);

        store.getState().duplicateSelected();
        expect(store.getState().workspace.boards[0].elements).toHaveLength(5);
        expect(store.getState().selectedIds).toHaveLength(2);

        store.getState().deleteSelected();
        expect(store.getState().workspace.boards[0].elements).toHaveLength(3);
        expect(store.getState().selectedIds).toEqual([]);

        store.getState().undo();
        store.getState().undo();
        store.getState().undo();
        expect(store.getState().workspace.boards[0].elements.map((element) => element.x)).toEqual([136, 136, 136]);
    });

    it('copies the selection and pastes it on the active board', () => {
        const { store, ids, secondBoardId } = setup();
        store.getState().selectElements('first', [ids[1], ids[2]]);
        expect(store.getState().copySelected()).toBe(true);
        store.getState().setActiveBoard(secondBoardId);
        store.getState().paste();
        expect(store.getState().workspace.boards[1].elements).toHaveLength(3);
        expect(store.getState().selectedIds).toHaveLength(2);
    });

    it('applies a property to the whole selection as a single undoable step', () => {
        const { store, ids } = setup();
        store.getState().selectElements('first', [ids[0], ids[2]]);
        store.getState().updateSelected({ textAlign: 'center' });
        const aligned = () => store.getState().workspace.boards[0].elements.map((element) => element.textAlign);
        expect(aligned()).toEqual(['center', undefined, 'center']);
        store.getState().undo();
        expect(aligned()).toEqual([undefined, undefined, undefined]);
    });

    it('reorders boards as a single undoable step and activates the moved one', () => {
        const { store, secondBoardId } = setup();
        store.getState().moveBoard(secondBoardId, 0);
        expect(store.getState().workspace.boards.map((board) => board.id)).toEqual([secondBoardId, 'first']);
        expect(store.getState().activeBoardId).toBe(secondBoardId);
        store.getState().undo();
        expect(store.getState().workspace.boards.map((board) => board.id)).toEqual(['first', secondBoardId]);
    });

    it('lengthens the page during a gesture as a single undoable step', () => {
        const { store } = setup();
        const page = () => store.getState().workspace.boards[0].pageHeight;
        store.getState().beginGesture();
        store.getState().previewPageHeight('first', 1200);
        store.getState().previewPageHeight('first', 1600);
        store.getState().endGesture();
        expect(page()).toBe(1600);
        store.getState().undo();
        expect(page()).toBeUndefined();
    });

    it('duplicates a board as a single undoable step and activates the copy', () => {
        const { store, ids } = setup();
        store.getState().selectElements('first', ids);
        const copyId = store.getState().duplicateBoard('first')!;
        const { workspace, activeBoardId, selectedIds } = store.getState();
        expect(workspace.boards.map((board) => board.id)[1]).toBe(copyId);
        expect(workspace.boards[1].elements).toHaveLength(3);
        expect(activeBoardId).toBe(copyId);
        expect(selectedIds).toEqual([]);
        store.getState().undo();
        expect(store.getState().workspace.boards).toHaveLength(2);
        expect(store.getState().duplicateBoard('unknown')).toBeNull();
    });

    it('drops deleted elements from the selection on undo', () => {
        const { store, ids } = setup();
        store.getState().selectElements('first', ids);
        store.getState().undo(); // annule la création de l'élément du second écran
        store.getState().undo(); // annule l'ajout du second écran
        store.getState().undo(); // annule la création du troisième bouton
        expect(store.getState().selectedIds).toEqual([ids[0], ids[1]]);
    });
});
