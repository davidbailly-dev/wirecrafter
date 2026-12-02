import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import type { Plugin } from 'vite';
import { createExportStore, type ExportStore } from './exportStorage.ts';
import { createDirectoryStore, StorageError, type DirectoryStore } from './workspaceStorage.ts';

const MAX_BODY_BYTES = 10 * 1024 * 1024;

/** Variable d'environnement `WIRECRAFTER_<name>`, ou son ancien nom `UI_MOCKER_<name>`. */
function env(name: string): string | undefined {
    return process.env[`WIRECRAFTER_${name}`] ?? process.env[`UI_MOCKER_${name}`];
}

/**
 * Petite API REST servie par le serveur de dev Vite :
 *   GET    /api/workspaces          liste         GET /api/templates      liste (lecture seule)
 *   GET    /api/workspaces/:id      lecture       GET /api/templates/:id  lecture
 *   PUT    /api/workspaces/:id      création / mise à jour
 *   DELETE /api/workspaces/:id      déplacement dans workspaces/.trash
 *   PUT    /api/exports/:file.md    écriture d'un export ({ content }) dans exports/
 */
export function workspaceApiPlugin(): Plugin {
    return {
        name: 'wirecrafter-workspace-api',
        configureServer(server) {
            const root = server.config.root;
            // WIRECRAFTER_WORKSPACES_DIR permet aux tests (ou à une autre installation) d'utiliser un autre dossier.
            // Les anciens noms UI_MOCKER_* restent acceptés.
            const workspacesDirectory = path.resolve(root, env('WORKSPACES_DIR') ?? 'workspaces');
            const stores: Record<string, DirectoryStore> = {
                workspaces: createDirectoryStore(workspacesDirectory, {
                    trashDirectory: path.join(workspacesDirectory, '.trash'),
                }),
                templates: createDirectoryStore(path.join(root, 'templates'), { readOnly: true }),
            };
            const context: ApiContext = {
                root,
                stores,
                exports: createExportStore(path.resolve(root, env('EXPORTS_DIR') ?? 'exports')),
            };

            server.middlewares.use('/api', (request, response, next) => {
                handle(context, request, response, next).catch((error: unknown) => {
                    if (error instanceof StorageError) {
                        sendJson(response, error.status, { error: error.message });
                    } else if (error instanceof SyntaxError) {
                        sendJson(response, 400, { error: 'JSON invalide' });
                    } else {
                        server.config.logger.error(`[wirecrafter] ${(error as Error).stack ?? error}`);
                        sendJson(response, 500, { error: 'Erreur interne du serveur' });
                    }
                });
            });
        },
    };
}

/** Une URL mal encodée (`%E0%A4%A`) est une erreur du client, pas du serveur. */
export function decodeId(rawId: string): string {
    try {
        return decodeURIComponent(rawId);
    } catch {
        throw new StorageError('Identifiant invalide', 400);
    }
}

interface ApiContext {
    root: string;
    stores: Record<string, DirectoryStore>;
    exports: ExportStore;
}

async function handle(
    { root, stores, exports }: ApiContext,
    request: IncomingMessage,
    response: ServerResponse,
    next: () => void,
): Promise<void> {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    const [collection, rawId, ...rest] = pathname.split('/').filter(Boolean);
    const id = rawId ? decodeId(rawId) : undefined;
    const method = request.method ?? 'GET';

    if (collection === 'exports' && id && rest.length === 0) {
        if (method !== 'PUT') return sendJson(response, 405, { error: `Méthode non autorisée : ${method}` });
        const { content } = JSON.parse(await readBody(request)) as { content?: unknown };
        const file = await exports.write(id, content);
        // Relatif au projet quand le fichier s'y trouve (cas habituel), absolu sinon.
        const relative = path.relative(root, file);
        return sendJson(response, 200, { path: relative.startsWith('..') ? file : relative });
    }

    const store = collection ? stores[collection] : undefined;
    if (!store || rest.length > 0) {
        next();
        return;
    }

    if (!id && method === 'GET') return sendJson(response, 200, await store.list());
    if (id && method === 'GET') return sendJson(response, 200, await store.read(id));
    if (id && method === 'PUT') return sendJson(response, 200, await store.write(id, JSON.parse(await readBody(request))));
    if (id && method === 'DELETE') {
        await store.trash(id);
        response.statusCode = 204;
        response.end();
        return;
    }
    sendJson(response, 405, { error: `Méthode non autorisée : ${method}` });
}

function readBody(request: IncomingMessage): Promise<string> {
    return new Promise((resolve, reject) => {
        let size = 0;
        const chunks: Buffer[] = [];
        request.on('data', (chunk: Buffer) => {
            size += chunk.length;
            if (size > MAX_BODY_BYTES) {
                reject(new StorageError('Document trop volumineux', 413));
                request.destroy();
                return;
            }
            chunks.push(chunk);
        });
        request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        request.on('error', reject);
    });
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
    response.statusCode = status;
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.end(JSON.stringify(body));
}
