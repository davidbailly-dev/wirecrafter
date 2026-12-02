import type { WorkspaceRepository, WorkspaceSummary } from '../application/workspaceRepository';
import { deserializeWorkspace, serializeWorkspace } from './workspaceSerializer';

/** WorkspaceRepository backed by the dev server API (server/workspaceApiPlugin.ts). */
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
                // Not a JSON error body.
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
        save: (workspace, options) =>
            request<WorkspaceSummary>(workspaceUrl(workspace.id), {
                method: 'PUT',
                body: JSON.stringify(serializeWorkspace(workspace)),
                keepalive: options?.keepalive,
            }),
        remove: (id) => request<void>(workspaceUrl(id), { method: 'DELETE' }),
        listTemplates: () => request<WorkspaceSummary[]>('/templates'),
        loadTemplate: async (id) => deserializeWorkspace(await request(`/templates/${encodeURIComponent(id)}`)),
    };
}
