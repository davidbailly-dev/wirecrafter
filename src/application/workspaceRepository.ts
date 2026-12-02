import type { Workspace } from '../domain/board/Workspace';

/** Read model used by the workspace list. */
export interface WorkspaceSummary {
    id: string;
    name: string;
    /** ISO 8601 date of the last save. */
    updatedAt: string;
}

/** Port: how workspaces are persisted is decided by the infrastructure layer. */
export interface WorkspaceRepository {
    /** Most recent first. */
    list: () => Promise<WorkspaceSummary[]>;
    load: (id: string) => Promise<Workspace>;
    save: (workspace: Workspace) => Promise<WorkspaceSummary>;
    /**
     * Sauvegarde de dernière chance à la fermeture de l'onglet : la requête survit à la page, mais son résultat
     * n'est jamais connu. Renvoie `false` quand la requête ne peut pas être envoyée (workspace trop volumineux).
     */
    saveOnUnload: (workspace: Workspace) => boolean;
    /** Moves the workspace to the trash. */
    remove: (id: string) => Promise<void>;
    listTemplates: () => Promise<WorkspaceSummary[]>;
    loadTemplate: (id: string) => Promise<Workspace>;
}
