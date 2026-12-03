import { generateId } from '../../../shared/domain/id';
import { matchesQuery } from '../../../shared/domain/textSearch';
import { uniqueName } from '../../../shared/domain/uniqueName';
import { createBoard, type Board } from './Board';
import type { FramePresetId } from './Frame';

/**
 * Racine d'agrégat : un ensemble nommé d'écrans en cours de maquettage, dans l'ordre d'affichage.
 * Contient toujours au moins un board.
 */
export interface Workspace {
    id: string;
    name: string;
    boards: Board[];
}

const BOARD_NAME_PREFIX = 'Écran';

export function createWorkspace(id: string, name: string, firstBoardId: string = generateId()): Workspace {
    return { id, name, boards: [createBoard(firstBoardId, `${BOARD_NAME_PREFIX} 1`)] };
}

export function renameWorkspace(workspace: Workspace, name: string): Workspace {
    const trimmed = name.trim();
    if (!trimmed || trimmed === workspace.name) return workspace;
    return { ...workspace, name: trimmed };
}

export function findBoard(workspace: Workspace, boardId: string): Board | undefined {
    return workspace.boards.find((board) => board.id === boardId);
}

/** Boards dont le nom correspond à la recherche, dans l'ordre d'affichage. */
export function searchBoards(workspace: Workspace, query: string): Board[] {
    return workspace.boards.filter((board) => matchesQuery(board.name, query));
}

export function findBoardOfElement(workspace: Workspace, elementId: string | null): Board | undefined {
    if (elementId === null) return undefined;
    return workspace.boards.find((board) => board.elements.some((element) => element.id === elementId));
}

/** Renvoie la même instance du workspace quand le board n'a pas changé. */
export function replaceBoard(workspace: Workspace, next: Board): Workspace {
    const index = workspace.boards.findIndex((board) => board.id === next.id);
    if (index < 0 || workspace.boards[index] === next) return workspace;
    const boards = [...workspace.boards];
    boards[index] = next;
    return { ...workspace, boards };
}

/** « Écran N », avec le premier N pas encore utilisé. */
export function nextBoardName(workspace: Workspace): string {
    const names = new Set(workspace.boards.map((board) => board.name));
    let index = workspace.boards.length + 1;
    while (names.has(`${BOARD_NAME_PREFIX} ${index}`)) index++;
    return `${BOARD_NAME_PREFIX} ${index}`;
}

/** Ajoute à la fin un nouveau board vide, du même format que le dernier. */
export function appendBoard(workspace: Workspace, boardId: string): Workspace {
    const last = workspace.boards[workspace.boards.length - 1];
    const frameId: FramePresetId = last?.frameId ?? 'desktop';
    return { ...workspace, boards: [...workspace.boards, createBoard(boardId, nextBoardName(workspace), frameId)] };
}

/**
 * Insère juste après le board source une copie complète : même format, même hauteur de page,
 * mêmes éléments (avec de nouveaux ids), nommée « <nom> (copie) ».
 */
export function duplicateBoard(
    workspace: Workspace,
    boardId: string,
    newBoardId: string,
    newElementId: () => string = generateId,
): Workspace {
    const index = workspace.boards.findIndex((board) => board.id === boardId);
    if (index < 0) return workspace;
    const source = workspace.boards[index];
    const copy: Board = {
        ...source,
        id: newBoardId,
        name: uniqueName(`${source.name} (copie)`, workspace.boards.map((board) => board.name)),
        elements: source.elements.map((element) => ({ ...element, id: newElementId() })),
    };
    const boards = [...workspace.boards];
    boards.splice(index + 1, 0, copy);
    return { ...workspace, boards };
}

/** Le dernier board restant ne peut pas être supprimé. */
export function removeBoard(workspace: Workspace, boardId: string): Workspace {
    if (workspace.boards.length <= 1 || !findBoard(workspace, boardId)) return workspace;
    return { ...workspace, boards: workspace.boards.filter((board) => board.id !== boardId) };
}

/**
 * Déplace un board à la position `toIndex` de la liste finale (ramenée dans les bornes).
 * Renvoie la même instance quand l'ordre ne change pas.
 */
export function moveBoard(workspace: Workspace, boardId: string, toIndex: number): Workspace {
    const fromIndex = workspace.boards.findIndex((board) => board.id === boardId);
    if (fromIndex < 0) return workspace;
    const target = Math.min(Math.max(0, Math.round(toIndex)), workspace.boards.length - 1);
    if (target === fromIndex) return workspace;
    const boards = workspace.boards.filter((board) => board.id !== boardId);
    boards.splice(target, 0, workspace.boards[fromIndex]);
    return { ...workspace, boards };
}

/** Board à activer une fois `boardId` supprimé : le précédent, ou le suivant. */
export function neighbourBoardId(workspace: Workspace, boardId: string): string | undefined {
    const index = workspace.boards.findIndex((board) => board.id === boardId);
    if (index < 0) return undefined;
    return (workspace.boards[index - 1] ?? workspace.boards[index + 1])?.id;
}
