import type { Workspace } from '../../editing/domain/board/Workspace';

/** Modèle de lecture utilisé par la liste des workspaces. */
export interface WorkspaceSummary {
    id: string;
    name: string;
    /** Date ISO 8601 du dernier enregistrement. */
    updatedAt: string;
}

/** Port : la façon dont les workspaces sont enregistrés est décidée par la couche infrastructure. */
export interface WorkspaceRepository {
    /** Le plus récent en premier. */
    list: () => Promise<WorkspaceSummary[]>;
    load: (id: string) => Promise<Workspace>;
    save: (workspace: Workspace) => Promise<WorkspaceSummary>;
    /**
     * Sauvegarde de dernière chance à la fermeture de l'onglet : la requête survit à la page, mais son résultat
     * n'est jamais connu. Renvoie `false` quand la requête ne peut pas être envoyée (workspace trop volumineux).
     */
    saveOnUnload: (workspace: Workspace) => boolean;
    /** Déplace le workspace dans la corbeille. */
    remove: (id: string) => Promise<void>;
    listTemplates: () => Promise<WorkspaceSummary[]>;
    loadTemplate: (id: string) => Promise<Workspace>;
}
