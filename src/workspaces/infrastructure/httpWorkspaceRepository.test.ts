import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createWorkspace } from '../../editing/domain/board/Workspace';
import { createHttpWorkspaceRepository, KEEPALIVE_MAX_BODY_BYTES } from './httpWorkspaceRepository';

describe('httpWorkspaceRepository', () => {
    const fetchMock = vi.fn();

    beforeEach(() => {
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe('saveOnUnload', () => {
        it('sends a keepalive PUT when the body fits the browser limit', () => {
            fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
            const repository = createHttpWorkspaceRepository();

            expect(repository.saveOnUnload(createWorkspace('ws', 'Projet'))).toBe(true);
            expect(fetchMock).toHaveBeenCalledWith('/api/workspaces/ws', expect.objectContaining({ method: 'PUT', keepalive: true }));
        });

        it('sends nothing when the body exceeds the browser limit', () => {
            const repository = createHttpWorkspaceRepository();

            expect(repository.saveOnUnload(createWorkspace('ws', 'x'.repeat(KEEPALIVE_MAX_BODY_BYTES)))).toBe(false);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it('measures the body in bytes, not in characters', () => {
            const repository = createHttpWorkspaceRepository();
            // Chaque « é » pèse 2 octets en UTF-8 : le corps dépasse la limite avec moitié moins de caractères.
            const name = 'é'.repeat(KEEPALIVE_MAX_BODY_BYTES / 2);

            expect(repository.saveOnUnload(createWorkspace('ws', name))).toBe(false);
        });

        it('reports a failed request instead of swallowing it', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
            fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
            createHttpWorkspaceRepository().saveOnUnload(createWorkspace('ws', 'Projet'));

            await vi.waitFor(() => expect(warn).toHaveBeenCalled());
        });
    });
});
