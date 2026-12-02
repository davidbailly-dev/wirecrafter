import { createWorkspaceSession } from './application/workspaceSession';
import { createHttpExportWriter } from './infrastructure/httpExportWriter';
import { createHttpWorkspaceRepository } from './infrastructure/httpWorkspaceRepository';

/** Wires the application layer to its infrastructure implementations. */
export const useWorkspaceSession = createWorkspaceSession(createHttpWorkspaceRepository());

export const exportWriter = createHttpExportWriter();

// Same reason as the stores: a hot update would create a second, disconnected session.
if (import.meta.hot) {
    import.meta.hot.accept(() => window.location.reload());
}
