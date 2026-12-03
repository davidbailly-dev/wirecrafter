import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createWorkspace, type Workspace } from '../../editing/domain/board/Workspace';
import { createBoardStore } from '../../editing/application/boardStore';
import type { WorkspaceRepository } from './workspaceRepository';
import { AUTOSAVE_DELAY_MS, createWorkspaceSession } from './workspaceSession';

/** Réglages modifiables pendant un test pour simuler un serveur en panne ou lent. */
interface MemoryBehavior {
    failSaves: boolean;
    failRemove: boolean;
    /** Attendue avant de répondre à un load / un remove. */
    loadGate: Promise<void> | null;
    removeGate: Promise<void> | null;
    /** Faux quand le workspace est trop gros pour une sauvegarde à la fermeture. */
    unloadFits: boolean;
}

function createGate() {
    let open!: () => void;
    const promise = new Promise<void>((resolve) => {
        open = resolve;
    });
    return { promise, open };
}

function createMemoryRepository(initial: Workspace[] = [], templates: Workspace[] = []) {
    const files = new Map(initial.map((workspace) => [workspace.id, workspace]));
    const updatedAt = new Map<string, string>(initial.map((workspace, index) => [workspace.id, `2026-01-0${index + 1}`]));
    const saves: Workspace[] = [];
    const unloadSaves: Workspace[] = [];
    const trash: string[] = [];
    const behavior: MemoryBehavior = { failSaves: false, failRemove: false, loadGate: null, removeGate: null, unloadFits: true };
    let clock = 0;

    const summarize = (workspace: Workspace) => ({
        id: workspace.id,
        name: workspace.name,
        updatedAt: updatedAt.get(workspace.id) ?? '',
    });

    const repository: WorkspaceRepository = {
        list: async () =>
            [...files.values()].map(summarize).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        load: async (id) => {
            await behavior.loadGate;
            const workspace = files.get(id);
            if (!workspace) throw new Error(`introuvable : ${id}`);
            return workspace;
        },
        save: async (workspace) => {
            if (behavior.failSaves) throw new Error('Serveur indisponible');
            files.set(workspace.id, workspace);
            updatedAt.set(workspace.id, `2027-01-01T00:00:${String(++clock).padStart(2, '0')}`);
            saves.push(workspace);
            return summarize(workspace);
        },
        saveOnUnload: (workspace) => {
            if (!behavior.unloadFits) return false;
            unloadSaves.push(workspace);
            return true;
        },
        remove: async (id) => {
            await behavior.removeGate;
            if (behavior.failRemove) throw new Error('Suppression impossible');
            files.delete(id);
            trash.push(id);
        },
        listTemplates: async () => templates.map(summarize),
        loadTemplate: async (id) => templates.find((template) => template.id === id)!,
    };
    return { repository, files, saves, unloadSaves, trash, behavior };
}

function createMemoryStorage(initial: Record<string, string> = {}) {
    const values = new Map(Object.entries(initial));
    return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) };
}

function setup(initial: Workspace[] = [], templates: Workspace[] = [], storage = createMemoryStorage()) {
    const memory = createMemoryRepository(initial, templates);
    const boardStore = createBoardStore();
    const session = createWorkspaceSession(memory.repository, boardStore, storage);
    return { ...memory, boardStore, session, storage };
}

describe('workspaceSession', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('creates and saves a first workspace when there is none', async () => {
        const { session, saves, boardStore } = setup();
        await session.getState().initialize();

        expect(session.getState().isReady).toBe(true);
        expect(saves.map((workspace) => workspace.name)).toEqual(['Mon workspace']);
        expect(boardStore.getState().workspace.name).toBe('Mon workspace');
        expect(session.getState().workspaces.map((summary) => summary.name)).toEqual(['Mon workspace']);
    });

    it('reopens the last used workspace, otherwise the most recent one', async () => {
        const older = createWorkspace('older', 'Ancien');
        const recent = createWorkspace('recent', 'Récent');

        const first = setup([older, recent]);
        await first.session.getState().initialize();
        expect(first.boardStore.getState().workspace.id).toBe('recent');

        const second = setup([older, recent], [], createMemoryStorage({ 'wirecrafter:last-workspace': 'older' }));
        await second.session.getState().initialize();
        expect(second.boardStore.getState().workspace.id).toBe('older');
    });

    it('reopens the last workspace saved under the former name of the application', async () => {
        const older = createWorkspace('older', 'Ancien');
        const recent = createWorkspace('recent', 'Récent');
        const storage = createMemoryStorage({ 'ui-mocker:last-workspace': 'older' });
        const { session, boardStore } = setup([older, recent], [], storage);
        await session.getState().initialize();
        expect(boardStore.getState().workspace.id).toBe('older');
        expect(storage.getItem('wirecrafter:last-workspace')).toBe('older');
    });

    it('saves once, after the autosave delay, with the latest state', async () => {
        const { session, saves, boardStore } = setup([createWorkspace('ws', 'Projet')]);
        await session.getState().initialize();

        boardStore.getState().addElement('button', { x: 100, y: 100 }, 'exact');
        await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS / 2);
        boardStore.getState().addElement('input', { x: 100, y: 300 }, 'exact');
        expect(session.getState().saveStatus).toBe('pending');

        await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS - 1);
        expect(saves).toHaveLength(0);
        await vi.advanceTimersByTimeAsync(1);
        expect(saves).toHaveLength(1);
        expect(saves[0].boards[0].elements).toHaveLength(2);
        expect(session.getState().saveStatus).toBe('saved');
    });

    it('waits for the end of a gesture before saving', async () => {
        const { session, saves, boardStore } = setup([createWorkspace('ws', 'Projet')]);
        await session.getState().initialize();
        boardStore.getState().addElement('button', { x: 100, y: 100 }, 'exact');
        const [id] = boardStore.getState().selectedIds;
        await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS);
        saves.length = 0;

        boardStore.getState().beginGesture();
        boardStore.getState().previewElement(id, { x: 400 });
        await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 3);
        expect(saves).toHaveLength(0);

        boardStore.getState().endGesture();
        await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS);
        expect(saves).toHaveLength(1);
    });

    it('saves pending changes before opening another workspace', async () => {
        const { session, files, boardStore } = setup([createWorkspace('a', 'A'), createWorkspace('b', 'B')]);
        await session.getState().initialize();
        const currentId = boardStore.getState().workspace.id;
        const otherId = currentId === 'a' ? 'b' : 'a';

        boardStore.getState().addElement('button', { x: 100, y: 100 }, 'exact');
        await session.getState().openWorkspace(otherId);

        expect(files.get(currentId)!.boards[0].elements).toHaveLength(1);
        expect(boardStore.getState().workspace.id).toBe(otherId);
        expect(boardStore.getState().past).toHaveLength(0);
    });

    it('trashes the current workspace and opens the next one', async () => {
        const { session, trash, boardStore } = setup([createWorkspace('a', 'A'), createWorkspace('b', 'B')]);
        await session.getState().initialize();
        const currentId = boardStore.getState().workspace.id;

        await session.getState().deleteWorkspace(currentId);

        expect(trash).toEqual([currentId]);
        expect(boardStore.getState().workspace.id).not.toBe(currentId);
        expect(session.getState().workspaces.map((summary) => summary.id)).not.toContain(currentId);
    });

    it('renames a workspace that is not opened, without opening it', async () => {
        const { session, files, boardStore } = setup([createWorkspace('a', 'A'), createWorkspace('b', 'B')]);
        await session.getState().initialize();
        const otherId = boardStore.getState().workspace.id === 'a' ? 'b' : 'a';

        await session.getState().renameWorkspace(otherId, 'Renommé');

        expect(files.get(otherId)!.name).toBe('Renommé');
        expect(boardStore.getState().workspace.id).not.toBe(otherId);
        expect(session.getState().workspaces.find((summary) => summary.id === otherId)!.name).toBe('Renommé');
    });

    it('renames the opened workspace through the board store (undoable, autosaved)', async () => {
        const { session, files, boardStore } = setup([createWorkspace('ws', 'Avant')]);
        await session.getState().initialize();

        await session.getState().renameWorkspace('ws', 'Après');
        expect(boardStore.getState().workspace.name).toBe('Après');
        expect(boardStore.getState().past).toHaveLength(1);

        await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS);
        expect(files.get('ws')!.name).toBe('Après');
    });

    it('creates a workspace from a template, with a new id and a unique name', async () => {
        const template = createWorkspace('demo', 'Démo');
        const { session, saves, boardStore } = setup([createWorkspace('ws', 'Démo')], [template]);
        await session.getState().initialize();

        await session.getState().createWorkspace('demo');

        const created = boardStore.getState().workspace;
        expect(created.id).not.toBe('demo');
        expect(created.name).toBe('Démo 2');
        expect(created.boards).toEqual(template.boards);
        expect(saves.at(-1)).toBe(created);
    });

    describe('when the save fails', () => {
        it('stays on the current workspace instead of opening another one', async () => {
            const { session, files, boardStore, behavior } = setup([createWorkspace('a', 'A'), createWorkspace('b', 'B')]);
            await session.getState().initialize();
            const currentId = boardStore.getState().workspace.id;
            const otherId = currentId === 'a' ? 'b' : 'a';

            boardStore.getState().addElement('button', { x: 100, y: 100 }, 'exact');
            behavior.failSaves = true;
            await session.getState().openWorkspace(otherId);

            expect(boardStore.getState().workspace.id).toBe(currentId);
            expect(boardStore.getState().workspace.boards[0].elements).toHaveLength(1);
            expect(session.getState().saveStatus).toBe('error');
            expect(session.getState().errorMessage).toBe('Serveur indisponible');

            behavior.failSaves = false;
            await session.getState().openWorkspace(otherId);
            expect(files.get(currentId)!.boards[0].elements).toHaveLength(1);
            expect(boardStore.getState().workspace.id).toBe(otherId);
        });

        it('does not create a new workspace', async () => {
            const { session, boardStore, behavior } = setup([createWorkspace('ws', 'Projet')]);
            await session.getState().initialize();

            boardStore.getState().addElement('button', { x: 100, y: 100 }, 'exact');
            behavior.failSaves = true;
            await session.getState().createWorkspace();

            expect(boardStore.getState().workspace.id).toBe('ws');
            expect(boardStore.getState().workspace.boards[0].elements).toHaveLength(1);
            expect(session.getState().saveStatus).toBe('error');
            expect(session.getState().workspaces).toHaveLength(1);
        });
    });

    describe('while the current workspace is being deleted', () => {
        it('never saves it again, even when it is modified before the next one is shown', async () => {
            const { session, files, saves, boardStore, behavior } = setup([createWorkspace('a', 'A'), createWorkspace('b', 'B')]);
            await session.getState().initialize();
            const currentId = boardStore.getState().workspace.id;
            const load = createGate();
            behavior.loadGate = load.promise;

            const deletion = session.getState().deleteWorkspace(currentId);
            await vi.advanceTimersByTimeAsync(0);
            boardStore.getState().addElement('button', { x: 100, y: 100 }, 'exact');
            await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 2);
            load.open();
            await deletion;

            expect(saves.map((workspace) => workspace.id)).not.toContain(currentId);
            expect(files.has(currentId)).toBe(false);
            expect(boardStore.getState().workspace.id).not.toBe(currentId);
        });

        it('saves the changes made meanwhile when the deletion fails', async () => {
            const { session, files, boardStore, behavior } = setup([createWorkspace('ws', 'Projet')]);
            await session.getState().initialize();
            const remove = createGate();
            behavior.removeGate = remove.promise;
            behavior.failRemove = true;

            const deletion = session.getState().deleteWorkspace('ws');
            await vi.advanceTimersByTimeAsync(0);
            boardStore.getState().addElement('button', { x: 100, y: 100 }, 'exact');
            await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 2);
            expect(files.get('ws')!.boards[0].elements).toHaveLength(0);

            remove.open();
            await deletion;
            expect(session.getState().errorMessage).toBe('Suppression impossible');

            await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS);
            expect(files.get('ws')!.boards[0].elements).toHaveLength(1);
            expect(session.getState().saveStatus).toBe('saved');
        });
    });

    describe('when the tab is closing', () => {
        it('sends nothing and asks nothing when everything is saved', async () => {
            const { session, unloadSaves } = setup([createWorkspace('ws', 'Projet')]);
            await session.getState().initialize();

            expect(session.getState().flushOnUnload()).toBe(false);
            expect(unloadSaves).toHaveLength(0);
        });

        it('sends the pending changes', async () => {
            const { session, unloadSaves, boardStore } = setup([createWorkspace('ws', 'Projet')]);
            await session.getState().initialize();
            boardStore.getState().addElement('button', { x: 100, y: 100 }, 'exact');

            expect(session.getState().flushOnUnload()).toBe(false);
            expect(unloadSaves).toEqual([boardStore.getState().workspace]);
        });

        it('asks for confirmation when the pending changes cannot be sent', async () => {
            const { session, unloadSaves, boardStore, behavior } = setup([createWorkspace('ws', 'Projet')]);
            await session.getState().initialize();
            boardStore.getState().addElement('button', { x: 100, y: 100 }, 'exact');
            behavior.unloadFits = false;

            expect(session.getState().flushOnUnload()).toBe(true);
            expect(unloadSaves).toHaveLength(0);
        });
    });
});
