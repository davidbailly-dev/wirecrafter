import { describe, expect, it } from 'vitest';
import { addElement, changeFrame, renameBoard } from './Board';
import { createElement } from '../element/elementFactory';
import {
    appendBoard,
    createWorkspace,
    findBoardOfElement,
    moveBoard,
    duplicateBoard,
    neighbourBoardId,
    nextBoardName,
    removeBoard,
    renameWorkspace,
    replaceBoard,
    searchBoards,
} from './Workspace';

function workspaceWith(...ids: string[]) {
    return ids.slice(1).reduce((workspace, id) => appendBoard(workspace, id), createWorkspace('ws', 'Test', ids[0]));
}

const order = (workspace: { boards: { id: string }[] }) => workspace.boards.map((board) => board.id);

describe('Workspace', () => {
    it('inserts a full copy of a board right after it, with new ids', () => {
        const source = replaceBoard(
            workspaceWith('a', 'b'),
            { ...addElement(changeFrame(workspaceWith('a').boards[0], 'mobile'), createElement('button', { x: 100, y: 100 }, 375, 'btn')), pageHeight: 1600 },
        );
        let counter = 0;
        const result = duplicateBoard(source, 'a', 'copy', () => `el-${++counter}`);
        expect(order(result)).toEqual(['a', 'copy', 'b']);

        const [original, copy] = result.boards;
        expect(copy).toMatchObject({ name: 'Écran 1 (copie)', frameId: 'mobile', pageHeight: 1600 });
        expect(copy.elements).toEqual(original.elements.map((element) => ({ ...element, id: 'el-1' })));
    });

    it('gives each copy a unique name and ignores an unknown board', () => {
        const once = duplicateBoard(workspaceWith('a'), 'a', 'c1');
        const twice = duplicateBoard(once, 'a', 'c2');
        expect(twice.boards.map((board) => board.name)).toEqual(['Écran 1', 'Écran 1 (copie) 2', 'Écran 1 (copie)']);
        expect(duplicateBoard(once, 'unknown', 'x')).toBe(once);
    });

    it('moves a board to the right or to the left', () => {
        const workspace = workspaceWith('a', 'b', 'c', 'd');
        expect(order(moveBoard(workspace, 'a', 2))).toEqual(['b', 'c', 'a', 'd']);
        expect(order(moveBoard(workspace, 'd', 0))).toEqual(['d', 'a', 'b', 'c']);
    });

    it('keeps the same instance when a board does not move', () => {
        const workspace = workspaceWith('a', 'b');
        expect(moveBoard(workspace, 'b', 1)).toBe(workspace);
        expect(moveBoard(workspace, 'unknown', 0)).toBe(workspace);
    });

    it('clamps the target position', () => {
        const workspace = workspaceWith('a', 'b', 'c');
        expect(order(moveBoard(workspace, 'a', 99))).toEqual(['b', 'c', 'a']);
        expect(order(moveBoard(workspace, 'c', -5))).toEqual(['c', 'a', 'b']);
    });

    it('starts with one board', () => {
        const workspace = createWorkspace('ws', 'Test', 'a');
        expect(workspace.boards.map((board) => board.name)).toEqual(['Écran 1']);
    });

    it('appends a board with the format of the last one', () => {
        let workspace = createWorkspace('ws', 'Test', 'a');
        workspace = replaceBoard(workspace, changeFrame(workspace.boards[0], 'mobile'));
        workspace = appendBoard(workspace, 'b');
        expect(workspace.boards[1]).toMatchObject({ id: 'b', name: 'Écran 2', frameId: 'mobile', elements: [] });
    });

    it('never reuses an existing board name', () => {
        let workspace = appendBoard(appendBoard(createWorkspace('ws', 'Test', 'a'), 'b'), 'c');
        workspace = removeBoard(workspace, 'b');
        expect(nextBoardName(workspace)).toBe('Écran 4');
    });

    it('keeps at least one board', () => {
        const workspace = createWorkspace('ws', 'Test', 'a');
        expect(removeBoard(workspace, 'a')).toBe(workspace);
    });

    it('finds the board of an element', () => {
        let workspace = appendBoard(createWorkspace('ws', 'Test', 'a'), 'b');
        workspace = replaceBoard(workspace, addElement(workspace.boards[1], createElement('button', { x: 0, y: 0 }, 1440, 'el')));
        expect(findBoardOfElement(workspace, 'el')?.id).toBe('b');
    });

    it('picks the previous board, or the next one, as neighbour', () => {
        const workspace = appendBoard(appendBoard(createWorkspace('ws', 'Test', 'a'), 'b'), 'c');
        expect(neighbourBoardId(workspace, 'b')).toBe('a');
        expect(neighbourBoardId(workspace, 'a')).toBe('b');
    });

    it('renames the workspace, ignoring blank names', () => {
        const workspace = createWorkspace('ws', 'Test', 'a');
        expect(renameWorkspace(workspace, '  Back-office ').name).toBe('Back-office');
        expect(renameWorkspace(workspace, '   ')).toBe(workspace);
    });
});

describe('searchBoards', () => {
    const workspace = ['Accueil', 'Paramètres du compte', 'Compte — Sécurité'].reduce(
        (current, name, index) => replaceBoard(current, renameBoard(current.boards[index], name)),
        workspaceWith('a', 'b', 'c'),
    );

    it('returns every board, in order, for a blank query', () => {
        expect(order({ boards: searchBoards(workspace, ' ') })).toEqual(['a', 'b', 'c']);
    });

    it('keeps the boards whose name matches, in order', () => {
        expect(order({ boards: searchBoards(workspace, 'compte') })).toEqual(['b', 'c']);
        expect(order({ boards: searchBoards(workspace, 'securite compte') })).toEqual(['c']);
        expect(searchBoards(workspace, 'profil')).toEqual([]);
    });
});
