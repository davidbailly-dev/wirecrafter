import { createWorkspaceSession } from './application/workspaceSession';
import { createHttpExportWriter } from './infrastructure/httpExportWriter';
import { createHttpWorkspaceRepository } from './infrastructure/httpWorkspaceRepository';

/** Relie la couche application à ses implémentations d'infrastructure. */
export const useWorkspaceSession = createWorkspaceSession(createHttpWorkspaceRepository());

export const exportWriter = createHttpExportWriter();

// Même raison que pour les stores : une mise à jour à chaud créerait une seconde session, déconnectée.
if (import.meta.hot) {
    import.meta.hot.accept(() => window.location.reload());
}
