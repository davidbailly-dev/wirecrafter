import type { WorkspaceRepository, WorkspaceSummary } from '../application/workspaceRepository';
import { deserializeWorkspace, serializeWorkspace } from './workspaceSerializer';

/** Les navigateurs refusent une requête `keepalive` dont le corps dépasse 64 Kio. */
export const KEEPALIVE_MAX_BODY_BYTES = 64 * 1024;

/** WorkspaceRepository qui s'appuie sur l'API du serveur de dev (server/workspaceApiPlugin.ts). */
export function createHttpWorkspaceRepository(baseUrl = '/api'): WorkspaceRepository {
    async function request<T>(path: string, init?: RequestInit): Promise<T> {
        const response = await fetch(`${baseUrl}${path}`, {
            ...init,
            headers: { 'Content-Type': 'application/json', ...init?.headers },
        });
        if (!response.ok) {
            let message = `${response.status} ${response.statusText}`;
            try {
                const body = await response.json();
                if (typeof body?.error === 'string') message = body.error;
            } catch {
                // Le corps de l'erreur n'est pas du JSON.
            }
            throw new Error(message);
        }
        if (response.status === 204) return undefined as T;
        if (!response.headers.get('Content-Type')?.includes('application/json')) {
            throw new Error('API indisponible (lance l’application avec npm run dev)');
        }
        return response.json() as Promise<T>;
    }

    const workspaceUrl = (id: string) => `/workspaces/${encodeURIComponent(id)}`;

    return {
        list: () => request<WorkspaceSummary[]>('/workspaces'),
        load: async (id) => deserializeWorkspace(await request(workspaceUrl(id))),
        save: (workspace) =>
            request<WorkspaceSummary>(workspaceUrl(workspace.id), {
                method: 'PUT',
                body: JSON.stringify(serializeWorkspace(workspace)),
            }),
        saveOnUnload: (workspace) => {
            const body = JSON.stringify(serializeWorkspace(workspace));
            if (new TextEncoder().encode(body).length > KEEPALIVE_MAX_BODY_BYTES) return false;
            request(workspaceUrl(workspace.id), { method: 'PUT', body, keepalive: true }).catch((error: unknown) => {
                console.warn('[wirecrafter] Sauvegarde à la fermeture échouée :', error);
            });
            return true;
        },
        remove: (id) => request<void>(workspaceUrl(id), { method: 'DELETE' }),
        listTemplates: () => request<WorkspaceSummary[]>('/templates'),
        loadTemplate: async (id) => deserializeWorkspace(await request(`/templates/${encodeURIComponent(id)}`)),
    };
}
