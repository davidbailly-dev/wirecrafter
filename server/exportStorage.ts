import { randomUUID } from 'node:crypto';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { StorageError } from './workspaceStorage.ts';

/** Markdown exports written in a directory; an export of the same scope overwrites the previous one. */

const FILE_NAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,150}\.md$/;
const MAX_CONTENT_LENGTH = 5 * 1024 * 1024;

export interface ExportStore {
    /** Returns the absolute path of the written file. */
    write: (fileName: string, content: unknown) => Promise<string>;
}

export function createExportStore(directory: string): ExportStore {
    return {
        write: async (fileName, content) => {
            if (!FILE_NAME_PATTERN.test(fileName)) throw new StorageError(`Nom de fichier invalide : ${fileName}`, 400);
            if (typeof content !== 'string') throw new StorageError('Contenu invalide', 400);
            if (content.length > MAX_CONTENT_LENGTH) throw new StorageError('Export trop volumineux', 413);

            await mkdir(directory, { recursive: true });
            const file = path.join(directory, fileName);
            const temporaryFile = path.join(directory, `.${fileName}.${randomUUID()}.tmp`);
            await writeFile(temporaryFile, content.endsWith('\n') ? content : `${content}\n`, 'utf8');
            await rename(temporaryFile, file);
            return file;
        },
    };
}
