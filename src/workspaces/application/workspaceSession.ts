import { create } from 'zustand';
import { createWorkspace as createEmptyWorkspace, renameWorkspace, type Workspace } from '../../editing/domain/board/Workspace';
import { generateId } from '../../shared/domain/id';
import { uniqueName } from '../../shared/domain/uniqueName';
import { useBoardStore, type BoardStore } from '../../editing/application/boardStore';
import type { WorkspaceRepository, WorkspaceSummary } from './workspaceRepository';

export const AUTOSAVE_DELAY_MS = 800;
const LAST_WORKSPACE_KEY = 'wirecrafter:last-workspace';
/** Clé utilisée quand l'application s'appelait « UI Mocker », encore lue. */
const LEGACY_LAST_WORKSPACE_KEY = 'ui-mocker:last-workspace';
const FIRST_WORKSPACE_NAME = 'Mon workspace';
const NEW_WORKSPACE_NAME = 'Nouveau workspace';

/** `pending` : modifications en attente du délai d'autosave. */
export type SaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

export interface WorkspaceSessionState {
    isReady: boolean;
    workspaces: WorkspaceSummary[];
    templates: WorkspaceSummary[];
    saveStatus: SaveStatus;
    errorMessage: string | null;

    /** Charge les listes et ouvre le dernier workspace utilisé (ou en crée un premier). Ne s'exécute qu'une fois. */
    initialize: () => Promise<void>;
    openWorkspace: (id: string) => Promise<void>;
    /** Crée un workspace vide, ou une copie d'un modèle. */
    createWorkspace: (templateId?: string) => Promise<void>;
    /** Renomme un workspace, ouvert ou non. */
    renameWorkspace: (id: string, name: string) => Promise<void>;
    /** Déplace le workspace dans la corbeille ; en ouvre un autre si c'était le workspace courant. */
    deleteWorkspace: (id: string) => Promise<void>;
    /** Enregistre tout de suite les modifications en attente. Renvoie `false` si l'enregistrement a échoué. */
    flush: () => Promise<boolean>;
    /**
     * Sauvegarde de dernière chance à la fermeture de l'onglet.
     * Renvoie `true` quand des modifications n'ont pas pu être envoyées : la page doit alors demander confirmation.
     */
    flushOnUnload: () => boolean;
}

interface KeyValueStorage {
    getItem: (key: string) => string | null;
    setItem: (key: string, value: string) => void;
}

function errorMessageOf(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

export function createWorkspaceSession(
    repository: WorkspaceRepository,
    boardStore: BoardStore = useBoardStore,
    storage: KeyValueStorage | null = typeof localStorage === 'undefined' ? null : localStorage,
) {
    /** Dernier état du workspace connu sur le disque. */
    let lastSaved: Workspace | null = null;
    let autosaveTimer: ReturnType<typeof setTimeout> | null = null;
    /** Les enregistrements passent l'un après l'autre : un état ancien n'écrase jamais un état plus récent. */
    let saveQueue: Promise<boolean> = Promise.resolve(true);
    /** Workspaces supprimés (ou en cours de suppression) : plus jamais enregistrés, pour ne pas les recréer. */
    const removedIds = new Set<string>();
    let initialization: Promise<void> | null = null;

    const cancelAutosave = () => {
        if (autosaveTimer !== null) clearTimeout(autosaveTimer);
        autosaveTimer = null;
    };

    const session = create<WorkspaceSessionState>()((set, get) => {
        const fail = (error: unknown) => set({ saveStatus: 'error', errorMessage: errorMessageOf(error) });

        const upsertSummary = (summary: WorkspaceSummary) =>
            set((state) => ({ workspaces: [summary, ...state.workspaces.filter((other) => other.id !== summary.id)] }));

        /** Renvoie `false` si l'enregistrement a échoué (l'erreur est alors affichée). */
        const save = (workspace: Workspace): Promise<boolean> => {
            saveQueue = saveQueue.then(async () => {
                if (workspace === lastSaved || removedIds.has(workspace.id)) return true;
                set({ saveStatus: 'saving' });
                try {
                    upsertSummary(await repository.save(workspace));
                    lastSaved = workspace;
                    const isUpToDate = boardStore.getState().workspace === workspace;
                    set({ saveStatus: isUpToDate ? 'saved' : 'pending', errorMessage: null });
                    return true;
                } catch (error) {
                    fail(error);
                    return false;
                }
            });
            return saveQueue;
        };

        /** Affiche un workspace déjà présent sur le disque. */
        const show = (workspace: Workspace) => {
            cancelAutosave();
            lastSaved = workspace;
            boardStore.getState().loadWorkspace(workspace);
            storage?.setItem(LAST_WORKSPACE_KEY, workspace.id);
            set({ saveStatus: 'saved', errorMessage: null });
        };

        /** Affiche un workspace qui n'existe pas encore sur le disque, et l'enregistre. */
        const showAndSave = async (workspace: Workspace) => {
            show(workspace);
            lastSaved = null;
            await save(workspace);
        };

        const nameFor = (base: string) => uniqueName(base, get().workspaces.map((summary) => summary.name));

        return {
            isReady: false,
            workspaces: [],
            templates: [],
            saveStatus: 'idle',
            errorMessage: null,

            initialize: () => {
                initialization ??= (async () => {
                    try {
                        const [workspaces, templates] = await Promise.all([repository.list(), repository.listTemplates()]);
                        set({ workspaces, templates });

                        const lastId = storage?.getItem(LAST_WORKSPACE_KEY) ?? storage?.getItem(LEGACY_LAST_WORKSPACE_KEY);
                        const target = workspaces.find((summary) => summary.id === lastId) ?? workspaces[0];
                        if (target) show(await repository.load(target.id));
                        else await showAndSave(createEmptyWorkspace(generateId(), FIRST_WORKSPACE_NAME));
                        set({ isReady: true });
                    } catch (error) {
                        set({ saveStatus: 'error', errorMessage: `Enregistrement indisponible : ${errorMessageOf(error)}` });
                    }
                })();
                return initialization;
            },

            openWorkspace: async (id) => {
                if (!get().isReady || boardStore.getState().workspace.id === id) return;
                try {
                    // Sans enregistrement réussi, on reste sur le workspace courant pour ne pas perdre ses modifications.
                    if (!(await get().flush())) return;
                    show(await repository.load(id));
                } catch (error) {
                    fail(error);
                }
            },

            createWorkspace: async (templateId) => {
                if (!get().isReady) return;
                try {
                    if (!(await get().flush())) return;
                    if (templateId) {
                        const template = await repository.loadTemplate(templateId);
                        await showAndSave({ ...template, id: generateId(), name: nameFor(template.name) });
                    } else {
                        await showAndSave(createEmptyWorkspace(generateId(), nameFor(NEW_WORKSPACE_NAME)));
                    }
                } catch (error) {
                    fail(error);
                }
            },

            renameWorkspace: async (id, name) => {
                if (!get().isReady) return;
                // Le workspace ouvert passe par le board store : annulable et enregistré automatiquement.
                if (boardStore.getState().workspace.id === id) {
                    boardStore.getState().renameWorkspace(name);
                    return;
                }
                try {
                    const workspace = await repository.load(id);
                    const renamed = renameWorkspace(workspace, name);
                    if (renamed !== workspace) upsertSummary(await repository.save(renamed));
                } catch (error) {
                    fail(error);
                }
            },

            deleteWorkspace: async (id) => {
                if (!get().isReady) return;
                const isCurrent = boardStore.getState().workspace.id === id;
                try {
                    if (isCurrent) cancelAutosave();
                    await saveQueue;
                    // Une modification faite pendant la suppression ne doit pas recréer le fichier.
                    removedIds.add(id);
                    try {
                        await repository.remove(id);
                    } catch (error) {
                        removedIds.delete(id);
                        // Les modifications ignorées pendant la tentative doivent de nouveau être enregistrées.
                        if (isCurrent && boardStore.getState().workspace !== lastSaved) scheduleAutosave();
                        throw error;
                    }
                    set((state) => ({ workspaces: state.workspaces.filter((summary) => summary.id !== id) }));
                    if (!isCurrent) return;

                    const next = get().workspaces[0];
                    if (next) show(await repository.load(next.id));
                    else await showAndSave(createEmptyWorkspace(generateId(), FIRST_WORKSPACE_NAME));
                } catch (error) {
                    fail(error);
                }
            },

            flush: async () => {
                if (!get().isReady) return true;
                cancelAutosave();
                return save(boardStore.getState().workspace);
            },

            flushOnUnload: () => {
                const { workspace } = boardStore.getState();
                if (!get().isReady || workspace === lastSaved || removedIds.has(workspace.id)) return false;
                return !repository.saveOnUnload(workspace);
            },
        };
    });

    const scheduleAutosave = () => {
        cancelAutosave();
        autosaveTimer = setTimeout(() => {
            autosaveTimer = null;
            // Attend la fin d'un glisser, d'un redimensionnement ou d'une saisie.
            if (boardStore.getState().gestureSnapshot !== null) scheduleAutosave();
            else void session.getState().flush();
        }, AUTOSAVE_DELAY_MS);
    };

    boardStore.subscribe((state, previous) => {
        if (state.workspace === previous.workspace || !session.getState().isReady) return;
        if (state.workspace === lastSaved) {
            // Retour à l'état enregistré (ex. : annulation, ou workspace tout juste ouvert).
            cancelAutosave();
            session.setState({ saveStatus: 'saved' });
            return;
        }
        session.setState({ saveStatus: 'pending' });
        scheduleAutosave();
    });

    return session;
}

export type WorkspaceSession = ReturnType<typeof createWorkspaceSession>;
