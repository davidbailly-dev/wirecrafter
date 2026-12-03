import { create } from 'zustand';
import {
    addElement,
    bringToFront,
    changeFrame,
    clearElements,
    copyElements,
    duplicateElements,
    findElement,
    findFreeSpot,
    findFreeSpotBelow,
    pasteElements,
    removeElements,
    renameBoard,
    sendToBack,
    setPageHeight,
    updateElement,
    updateElements,
    type Board,
    type CopiedElements,
} from '../domain/board/Board';
import { FRAME_PRESETS, type FramePresetId } from '../domain/board/Frame';
import {
    appendBoard,
    createWorkspace,
    findBoard,
    duplicateBoard,
    findBoardOfElement,
    moveBoard,
    neighbourBoardId,
    removeBoard,
    renameWorkspace,
    replaceBoard,
    type Workspace,
} from '../domain/board/Workspace';
import { ELEMENT_CATALOG } from '../domain/element/elementCatalog';
import { createElement } from '../domain/element/elementFactory';
import type { ElementPatch, ElementType, Position, WireframeElement } from '../domain/element/WireframeElement';
import { generateId } from '../../shared/domain/id';

const HISTORY_LIMIT = 100;

/** Instance partagée : évite de re-rendre les écrans quand la sélection reste vide. */
const NO_SELECTION: readonly string[] = Object.freeze([]);

export interface BoardState {
    workspace: Workspace;
    /** Board visé par la barre d'outils (format, effacement) et par les clics dans la palette. */
    activeBoardId: string;
    /** Éléments sélectionnés, tous sur le même board, dans l'ordre où ils ont été sélectionnés. */
    selectedIds: readonly string[];
    past: Workspace[];
    future: Workspace[];
    /** Workspace capturé au début d'un geste continu (glisser, redimensionnement, saisie). */
    gestureSnapshot: Workspace | null;
    /** Presse-papiers interne, hors de l'historique d'annulation. */
    clipboard: CopiedElements | null;

    /**
     * Ajoute un élément à un board (l'actif par défaut), `center` étant relatif à ce board.
     * `exact` : centré sur le point donné (dépôt).
     * `auto` : décalé vers le bas pour ne chevaucher aucun autre élément (clic dans la palette).
     */
    addElement: (type: ElementType, center: Position, placement: 'exact' | 'auto', boardId?: string) => void;
    /** Sélectionne uniquement cet élément (`null` : vide la sélection). */
    selectElement: (id: string | null) => void;
    /** Ajoute l'élément à la sélection ou l'en retire (sélection limitée à un seul board). */
    toggleElementSelection: (id: string) => void;
    /** Remplace la sélection par ces éléments du board, qui devient actif. */
    selectElements: (boardId: string, ids: readonly string[]) => void;
    /** Sélectionne tous les éléments du board actif. */
    selectAll: () => void;
    updateElement: (id: string, patch: ElementPatch) => void;
    previewElement: (id: string, patch: ElementPatch) => void;
    /** Aperçu de plusieurs modifications (déplacement d'un groupe), sans étape d'historique. */
    previewElements: (patches: Record<string, ElementPatch>) => void;
    /** Applique la même modification à tous les éléments sélectionnés (une étape d'historique). */
    updateSelected: (patch: ElementPatch) => void;
    beginGesture: () => void;
    endGesture: () => void;
    deleteSelected: () => void;
    duplicateSelected: () => void;
    /** Renvoie `false` quand rien n'est sélectionné. */
    copySelected: () => boolean;
    /** Colle dans le board actif. Renvoie `false` quand le presse-papiers est vide. */
    paste: () => boolean;
    bringSelectedToFront: () => void;
    sendSelectedToBack: () => void;
    nudgeSelected: (dx: number, dy: number) => void;
    setFrame: (frameId: FramePresetId) => void;
    /** Fixe la hauteur de page d'un board (une étape d'historique). */
    setPageHeight: (boardId: string, height: number) => void;
    /** Aperçu de la hauteur de page pendant un geste (cf. `beginGesture`), sans étape d'historique. */
    previewPageHeight: (boardId: string, height: number) => void;
    clearBoard: () => void;
    /** Ajoute un board à la fin, l'active et renvoie son id. */
    addBoard: () => string;
    removeBoard: (boardId: string) => void;
    renameBoard: (boardId: string, name: string) => void;
    /** Insère une copie du board juste après lui, l'active et renvoie son id (ou `null`). */
    duplicateBoard: (boardId: string) => string | null;
    /** Déplace un board à la position `toIndex` (une étape d'historique) et l'active. */
    moveBoard: (boardId: string, toIndex: number) => void;
    setActiveBoard: (boardId: string) => void;
    /** Remplace tout le workspace (ouverture d'un fichier) : l'historique et la sélection sont réinitialisés. */
    loadWorkspace: (workspace: Workspace) => void;
    renameWorkspace: (name: string) => void;
    undo: () => void;
    redo: () => void;
}

const DEFAULT_WORKSPACE_NAME = 'Mon workspace';

export function createBoardStore(initialWorkspace: Workspace = createWorkspace(generateId(), DEFAULT_WORKSPACE_NAME)) {
    return create<BoardState>()((set, get) => {
        /** Applique une modification en une seule étape d'historique. */
        const commit = (next: Workspace, extra: Partial<BoardState> = {}) => {
            const { workspace, past } = get();
            if (next === workspace) return;
            set({ workspace: next, past: [...past, workspace].slice(-HISTORY_LIMIT), future: [], ...extra });
        };

        /** Applique `change` au board qui contient l'élément. */
        const changeElementBoard = (workspace: Workspace, elementId: string, change: (board: Board) => Board) => {
            const board = findBoardOfElement(workspace, elementId);
            return board ? replaceBoard(workspace, change(board)) : workspace;
        };

        const changeActiveBoard = (change: (board: Board) => Board) => {
            const { workspace, activeBoardId } = get();
            const board = findBoard(workspace, activeBoardId);
            if (board) commit(replaceBoard(workspace, change(board)));
        };

        /** Exécute `action` avec le board qui contient la sélection et les ids encore présents dessus. */
        const withSelection = (action: (workspace: Workspace, board: Board, ids: readonly string[]) => void) => {
            const { workspace, selectedIds } = get();
            const board = findSelectionBoard(workspace, selectedIds);
            if (board) action(workspace, board, keepExisting(board, selectedIds));
        };

        /** Garde la sélection et le board actif valides après une navigation dans l'historique. */
        const restore = (workspace: Workspace) => {
            const { selectedIds, activeBoardId } = get();
            return {
                workspace,
                selectedIds: validSelection(workspace, selectedIds),
                activeBoardId: findBoard(workspace, activeBoardId) ? activeBoardId : workspace.boards[0].id,
                gestureSnapshot: null,
            };
        };

        return {
            workspace: initialWorkspace,
            activeBoardId: initialWorkspace.boards[0].id,
            selectedIds: NO_SELECTION,
            past: [],
            future: [],
            gestureSnapshot: null,
            clipboard: null,

            addElement: (type, center, placement, boardId) => {
                const { workspace, activeBoardId } = get();
                const board = findBoard(workspace, boardId ?? activeBoardId);
                if (!board) return;
                const frame = FRAME_PRESETS[board.frameId];
                const created = createElement(type, center, frame.width);
                const element =
                    placement === 'auto'
                        ? findFreeSpotBelow(board, {
                              ...created,
                              // Reste dans l'écran horizontalement ; les éléments pleine largeur commencent en haut.
                              x: Math.min(Math.max(0, created.x), Math.max(0, frame.width - created.width)),
                              y: ELEMENT_CATALOG[type].fullWidth ? 0 : created.y,
                          })
                        : findFreeSpot(board, created);
                commit(replaceBoard(workspace, addElement(board, element)), {
                    selectedIds: [element.id],
                    activeBoardId: board.id,
                });
            },

            selectElement: (id) => {
                const board = findBoardOfElement(get().workspace, id);
                set(board && id ? { selectedIds: [id], activeBoardId: board.id } : { selectedIds: NO_SELECTION });
            },

            toggleElementSelection: (id) => {
                const { workspace, selectedIds } = get();
                const board = findBoardOfElement(workspace, id);
                if (!board) return;
                const sameBoard = findSelectionBoard(workspace, selectedIds) === board;
                if (!sameBoard) set({ selectedIds: [id], activeBoardId: board.id });
                else if (selectedIds.includes(id)) set({ selectedIds: selectedIds.filter((other) => other !== id) });
                else set({ selectedIds: [...selectedIds, id] });
            },

            selectElements: (boardId, ids) => {
                const board = findBoard(get().workspace, boardId);
                if (!board) return;
                const selected = keepExisting(board, ids);
                set({ selectedIds: selected.length > 0 ? selected : NO_SELECTION, activeBoardId: board.id });
            },

            selectAll: () => {
                const board = selectActiveBoard(get());
                set({ selectedIds: board.elements.length > 0 ? board.elements.map((element) => element.id) : NO_SELECTION });
            },

            updateElement: (id, patch) =>
                commit(changeElementBoard(get().workspace, id, (board) => updateElement(board, id, patch))),

            previewElement: (id, patch) =>
                set({ workspace: changeElementBoard(get().workspace, id, (board) => updateElement(board, id, patch)) }),

            previewElements: (patches) => {
                const { workspace } = get();
                const next = workspace.boards.reduce((current, board) => {
                    const updated = updateElements(board, patches);
                    return updated === board ? current : replaceBoard(current, updated);
                }, workspace);
                if (next !== workspace) set({ workspace: next });
            },

            updateSelected: (patch) =>
                withSelection((workspace, board, ids) => {
                    const patches = Object.fromEntries(ids.map((id) => [id, patch]));
                    commit(replaceBoard(workspace, updateElements(board, patches)));
                }),

            beginGesture: () => {
                if (get().gestureSnapshot === null) set({ gestureSnapshot: get().workspace });
            },

            endGesture: () => {
                const { gestureSnapshot, workspace, past } = get();
                if (gestureSnapshot === null) return;
                if (gestureSnapshot === workspace) {
                    set({ gestureSnapshot: null });
                    return;
                }
                set({
                    gestureSnapshot: null,
                    past: [...past, gestureSnapshot].slice(-HISTORY_LIMIT),
                    future: [],
                });
            },

            deleteSelected: () =>
                withSelection((workspace, board, ids) =>
                    commit(replaceBoard(workspace, removeElements(board, ids)), { selectedIds: NO_SELECTION }),
                ),

            duplicateSelected: () =>
                withSelection((workspace, board, ids) => {
                    const newIds = ids.map(() => generateId());
                    commit(replaceBoard(workspace, duplicateElements(board, ids, newIds)), { selectedIds: newIds });
                }),

            copySelected: () => {
                const { workspace, selectedIds } = get();
                const board = findSelectionBoard(workspace, selectedIds);
                const copied = board ? copyElements(board, selectedIds, FRAME_PRESETS[board.frameId].width) : null;
                if (!copied) return false;
                set({ clipboard: copied });
                return true;
            },

            paste: () => {
                const { workspace, activeBoardId, clipboard } = get();
                const board = findBoard(workspace, activeBoardId);
                if (!clipboard || !board) return false;
                const newIds = clipboard.elements.map(() => generateId());
                const frameWidth = FRAME_PRESETS[board.frameId].width;
                commit(replaceBoard(workspace, pasteElements(board, clipboard, newIds, frameWidth)), { selectedIds: newIds });
                return true;
            },

            bringSelectedToFront: () =>
                withSelection((workspace, board, ids) => commit(replaceBoard(workspace, bringToFront(board, ids)))),

            sendSelectedToBack: () =>
                withSelection((workspace, board, ids) => commit(replaceBoard(workspace, sendToBack(board, ids)))),

            nudgeSelected: (dx, dy) =>
                withSelection((workspace, board, ids) => {
                    const patches = Object.fromEntries(
                        ids.map((id) => {
                            const element = findElement(board, id)!;
                            return [id, { x: element.x + dx, y: element.y + dy }];
                        }),
                    );
                    commit(replaceBoard(workspace, updateElements(board, patches)));
                }),

            setFrame: (frameId) => changeActiveBoard((board) => changeFrame(board, frameId)),

            setPageHeight: (boardId, height) => {
                const { workspace } = get();
                const board = findBoard(workspace, boardId);
                if (board) commit(replaceBoard(workspace, setPageHeight(board, height)));
            },

            previewPageHeight: (boardId, height) => {
                const { workspace } = get();
                const board = findBoard(workspace, boardId);
                if (board) set({ workspace: replaceBoard(workspace, setPageHeight(board, height)) });
            },

            clearBoard: () => {
                const { selectedIds, activeBoardId, workspace } = get();
                const selectionIsOnActiveBoard = findSelectionBoard(workspace, selectedIds)?.id === activeBoardId;
                changeActiveBoard(clearElements);
                if (selectionIsOnActiveBoard) set({ selectedIds: NO_SELECTION });
            },

            addBoard: () => {
                const boardId = generateId();
                commit(appendBoard(get().workspace, boardId), { activeBoardId: boardId, selectedIds: NO_SELECTION });
                return boardId;
            },

            removeBoard: (boardId) => {
                const { workspace, activeBoardId, selectedIds } = get();
                const next = removeBoard(workspace, boardId);
                if (next === workspace) return;
                commit(next, {
                    activeBoardId: activeBoardId === boardId ? neighbourBoardId(workspace, boardId)! : activeBoardId,
                    selectedIds: validSelection(next, selectedIds),
                });
            },

            renameBoard: (boardId, name) => {
                const { workspace } = get();
                const board = findBoard(workspace, boardId);
                if (board) commit(replaceBoard(workspace, renameBoard(board, name)));
            },

            duplicateBoard: (boardId) => {
                const { workspace } = get();
                if (!findBoard(workspace, boardId)) return null;
                const newBoardId = generateId();
                commit(duplicateBoard(workspace, boardId, newBoardId), {
                    activeBoardId: newBoardId,
                    selectedIds: NO_SELECTION,
                });
                return newBoardId;
            },

            moveBoard: (boardId, toIndex) => commit(moveBoard(get().workspace, boardId, toIndex), { activeBoardId: boardId }),

            setActiveBoard: (boardId) => {
                if (findBoard(get().workspace, boardId)) set({ activeBoardId: boardId });
            },

            loadWorkspace: (workspace) =>
                set({
                    workspace,
                    activeBoardId: workspace.boards[0].id,
                    selectedIds: NO_SELECTION,
                    past: [],
                    future: [],
                    gestureSnapshot: null,
                }),

            renameWorkspace: (name) => commit(renameWorkspace(get().workspace, name)),

            undo: () => {
                const { past, workspace, future } = get();
                if (past.length === 0) return;
                set({
                    ...restore(past[past.length - 1]),
                    past: past.slice(0, -1),
                    future: [workspace, ...future],
                });
            },

            redo: () => {
                const { past, workspace, future } = get();
                if (future.length === 0) return;
                set({
                    ...restore(future[0]),
                    past: [...past, workspace],
                    future: future.slice(1),
                });
            },
        };
    });
}

export type BoardStore = ReturnType<typeof createBoardStore>;

export const useBoardStore = createBoardStore();

export function selectActiveBoard(state: BoardState): Board {
    return findBoard(state.workspace, state.activeBoardId) ?? state.workspace.boards[0];
}

/** Éléments sélectionnés, dans l'ordre de sélection (à utiliser avec `useShallow`). */
export function selectSelectedElements(state: BoardState): WireframeElement[] {
    const board = findSelectionBoard(state.workspace, state.selectedIds);
    if (!board) return [];
    return state.selectedIds
        .map((id) => findElement(board, id))
        .filter((element): element is WireframeElement => element !== undefined);
}

/** L'élément sélectionné quand la sélection en contient exactement un. */
export function selectSelectedElement(state: BoardState) {
    if (state.selectedIds.length !== 1) return null;
    const [id] = state.selectedIds;
    const board = findBoardOfElement(state.workspace, id);
    return board ? (findElement(board, id) ?? null) : null;
}

/** Board contenant la sélection (elle n'en couvre jamais plusieurs). */
function findSelectionBoard(workspace: Workspace, ids: readonly string[]): Board | undefined {
    return workspace.boards.find((board) => ids.some((id) => findElement(board, id)));
}

function keepExisting(board: Board, ids: readonly string[]): string[] {
    return ids.filter((id) => findElement(board, id));
}

/** Retire de la sélection les éléments qui n'existent plus. */
function validSelection(workspace: Workspace, ids: readonly string[]): readonly string[] {
    const board = findSelectionBoard(workspace, ids);
    const kept = board ? keepExisting(board, ids) : [];
    return kept.length === ids.length ? ids : kept.length > 0 ? kept : NO_SELECTION;
}

// Une mise à jour à chaud du module créerait une seconde instance du store, alors que les écouteurs
// de longue durée (raccourcis clavier) gardent l'ancienne. On recharge la page à la place.
if (import.meta.hot) {
    import.meta.hot.accept(() => window.location.reload());
}
