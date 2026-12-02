import type { Workspace } from '../domain/board/Workspace';

/** Read model used by the workspace list. */
export interface WorkspaceSummary {
    id: string;
    name: string;
    /** ISO 8601 date of the last save. */
    updatedAt: string;
}

export interface SaveOptions {
    /** Lets the request outlive the page (save on tab close). */
    keepalive?: boolean;
}

/** Port: how workspaces are persisted is decided by the infrastructure layer. */
export interface WorkspaceRepository {
    /** Most recent first. */
    list: () => Promise<WorkspaceSummary[]>;
    load: (id: string) => Promise<Workspace>;
    save: (workspace: Workspace, options?: SaveOptions) => Promise<WorkspaceSummary>;
    /** Moves the workspace to the trash. */
    remove: (id: string) => Promise<void>;
    listTemplates: () => Promise<WorkspaceSummary[]>;
    loadTemplate: (id: string) => Promise<Workspace>;
}
