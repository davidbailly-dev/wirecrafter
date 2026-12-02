import { randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Enregistre les documents de workspace en fichiers JSON dans un dossier, un fichier `<id>.json` par workspace.
 * Seule l'enveloppe du document est vérifiée ici ; le contenu est validé par le sérialiseur du client.
 */

export const WORKSPACE_FORMAT = 'wirecrafter/workspace';
/** Formats précédents, encore lus (l'application s'appelait « UI Mocker »). */
const LEGACY_WORKSPACE_FORMATS: readonly string[] = ['ui-mocker/workspace'];
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const JSON_INDENT = 4;

export interface StoredSummary {
    id: string;
    name: string;
    updatedAt: string;
}

export class StorageError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
    }
}

export interface DirectoryStoreOptions {
    /** Les fichiers supprimés y sont déplacés au lieu d'être effacés. */
    trashDirectory?: string;
    readOnly?: boolean;
}

export interface DirectoryStore {
    list: () => Promise<StoredSummary[]>;
    read: (id: string) => Promise<unknown>;
    write: (id: string, document: unknown) => Promise<StoredSummary>;
    trash: (id: string) => Promise<void>;
}

type Envelope = Record<string, unknown> & { format: string; id: string; name: string; boards: unknown[] };

function isEnvelope(value: unknown): value is Envelope {
    if (typeof value !== 'object' || value === null) return false;
    const candidate = value as Record<string, unknown>;
    return (
        typeof candidate.format === 'string' &&
        (candidate.format === WORKSPACE_FORMAT || LEGACY_WORKSPACE_FORMATS.includes(candidate.format)) &&
        typeof candidate.id === 'string' &&
        typeof candidate.name === 'string' &&
        Array.isArray(candidate.boards)
    );
}

function isMissingFile(error: unknown): boolean {
    return (error as NodeJS.ErrnoException)?.code === 'ENOENT';
}

export function createDirectoryStore(directory: string, options: DirectoryStoreOptions = {}): DirectoryStore {
    /** L'id est vérifié pour qu'aucun chemin ne puisse sortir du dossier. */
    const fileOf = (id: string) => {
        if (!ID_PATTERN.test(id)) throw new StorageError(`Identifiant invalide : ${id}`, 400);
        return path.join(directory, `${id}.json`);
    };

    const assertWritable = () => {
        if (options.readOnly) throw new StorageError('Ce dossier est en lecture seule', 405);
    };

    /**
     * Les écritures et suppressions d'un même id passent une par une, dans l'ordre d'arrivée :
     * une sauvegarde envoyée à la fermeture de l'onglet ne se mélange pas avec un autosave encore en cours.
     */
    const queues = new Map<string, Promise<unknown>>();
    const serialized = <T>(id: string, task: () => Promise<T>): Promise<T> => {
        const result = (queues.get(id) ?? Promise.resolve()).then(task);
        const tail = result.catch(() => undefined);
        queues.set(id, tail);
        void tail.then(() => {
            if (queues.get(id) === tail) queues.delete(id);
        });
        return result;
    };

    return {
        list: async () => {
            let fileNames: string[];
            try {
                fileNames = await readdir(directory);
            } catch (error) {
                if (isMissingFile(error)) return [];
                throw error;
            }

            const summaries: StoredSummary[] = [];
            for (const fileName of fileNames.filter((name) => name.endsWith('.json'))) {
                const file = path.join(directory, fileName);
                try {
                    const document: unknown = JSON.parse(await readFile(file, 'utf8'));
                    if (!isEnvelope(document)) throw new Error('format inconnu');
                    // read / write passent par `<id>.json` : un id différent du nom (copie à la main) mènerait au mauvais fichier.
                    const fileId = fileName.slice(0, -'.json'.length);
                    if (document.id !== fileId) {
                        throw new Error(`l'id « ${document.id} » ne correspond pas au nom du fichier`);
                    }
                    const updatedAt =
                        typeof document.updatedAt === 'string' ? document.updatedAt : (await stat(file)).mtime.toISOString();
                    summaries.push({ id: document.id, name: document.name, updatedAt });
                } catch (error) {
                    console.warn(`[wirecrafter] Fichier ignoré ${file} : ${(error as Error).message}`);
                }
            }
            return summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        },

        read: async (id) => {
            try {
                return JSON.parse(await readFile(fileOf(id), 'utf8'));
            } catch (error) {
                if (isMissingFile(error)) throw new StorageError(`Workspace introuvable : ${id}`, 404);
                throw error;
            }
        },

        write: async (id, document) => {
            assertWritable();
            const file = fileOf(id);
            if (!isEnvelope(document) || document.id !== id) {
                throw new StorageError('Document de workspace invalide', 400);
            }
            return serialized(id, () => writeDocument(file, id, document));
        },

        trash: async (id) => {
            assertWritable();
            const file = fileOf(id);
            return serialized(id, () => trashFile(file, id));
        },
    };

    async function writeDocument(file: string, id: string, document: Envelope): Promise<StoredSummary> {
        const now = new Date().toISOString();
        let createdAt = now;
        try {
            const existing = JSON.parse(await readFile(file, 'utf8'));
            if (typeof existing?.createdAt === 'string') createdAt = existing.createdAt;
        } catch {
            // Nouveau workspace.
        }

        // Ordre des clés stable : fichiers et diffs lisibles.
        const { format, version, name, boards, id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...rest } = document;
        const content = { format, version, id, name, createdAt, updatedAt: now, ...rest, boards };

        // Écriture atomique : un crash ne laisse jamais un fichier à moitié écrit.
        // Nom unique par écriture : deux requêtes simultanées ne partagent jamais le même fichier temporaire.
        await mkdir(directory, { recursive: true });
        const temporaryFile = path.join(directory, `.${id}.${randomUUID()}.tmp`);
        await writeFile(temporaryFile, `${JSON.stringify(content, null, JSON_INDENT)}\n`, 'utf8');
        await rename(temporaryFile, file);

        return { id, name, updatedAt: now };
    }

    async function trashFile(file: string, id: string): Promise<void> {
        try {
            await stat(file);
        } catch (error) {
            if (isMissingFile(error)) throw new StorageError(`Workspace introuvable : ${id}`, 404);
            throw error;
        }
        if (!options.trashDirectory) throw new StorageError('Aucune corbeille configurée', 500);

        await mkdir(options.trashDirectory, { recursive: true });
        const stamp = new Date().toISOString().replace(/[:.]/g, '-');
        await rename(file, path.join(options.trashDirectory, `${id}--${stamp}.json`));
    }
}
