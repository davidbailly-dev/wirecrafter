import type { ExportWriter } from '../application/export/exportWriter';

/** ExportWriter qui s'appuie sur l'API du serveur de dev (écrit dans exports/). */
export function createHttpExportWriter(baseUrl = '/api'): ExportWriter {
    return {
        write: async ({ fileName, content }) => {
            const response = await fetch(`${baseUrl}/exports/${encodeURIComponent(fileName)}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ content }),
            });
            const body = response.headers.get('Content-Type')?.includes('application/json') ? await response.json() : null;
            if (!response.ok || typeof body?.path !== 'string') {
                throw new Error(body?.error ?? 'API indisponible (lance l’application avec npm run dev)');
            }
            return body.path;
        },
    };
}
