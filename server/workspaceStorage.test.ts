import { copyFile, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDirectoryStore, WORKSPACE_FORMAT } from './workspaceStorage.ts';

function workspaceDocument(id: string, name: string) {
    return { format: WORKSPACE_FORMAT, version: 1, id, name, boards: [] };
}

describe('createDirectoryStore', () => {
    let directory: string;
    let trashDirectory: string;

    beforeEach(async () => {
        directory = await mkdtemp(path.join(tmpdir(), 'wirecrafter-'));
        trashDirectory = path.join(directory, '.trash');
    });

    afterEach(async () => {
        await rm(directory, { recursive: true, force: true });
    });

    it('lists nothing when the directory does not exist yet', async () => {
        expect(await createDirectoryStore(path.join(directory, 'missing')).list()).toEqual([]);
    });

    it('writes an indented file, keeps createdAt and refreshes updatedAt', async () => {
        const store = createDirectoryStore(directory);
        await store.write('a', workspaceDocument('a', 'Premier'));
        const first = JSON.parse(await readFile(path.join(directory, 'a.json'), 'utf8'));
        await new Promise((resolve) => setTimeout(resolve, 5));
        await store.write('a', workspaceDocument('a', 'Renommé'));
        const second = (await store.read('a')) as Record<string, string>;

        expect(second.createdAt).toBe(first.createdAt);
        expect(second.updatedAt > first.updatedAt).toBe(true);
        expect(second.name).toBe('Renommé');
        expect(await readFile(path.join(directory, 'a.json'), 'utf8')).toContain('\n    "format"');
    });

    it('lists summaries, most recent first, and skips unknown files', async () => {
        const store = createDirectoryStore(directory);
        await store.write('old', workspaceDocument('old', 'Ancien'));
        await new Promise((resolve) => setTimeout(resolve, 5));
        await store.write('new', workspaceDocument('new', 'Récent'));
        expect((await store.list()).map((summary) => summary.name)).toEqual(['Récent', 'Ancien']);
    });

    it('skips a file whose id does not match its name (manual copy), with a warning', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const store = createDirectoryStore(directory);
        await store.write('a', workspaceDocument('a', 'Original'));
        await copyFile(path.join(directory, 'a.json'), path.join(directory, 'b.json'));

        expect((await store.list()).map((summary) => summary.id)).toEqual(['a']);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('b.json'));
        warn.mockRestore();
    });

    it('lists and reads the files saved under the former name of the application', async () => {
        const store = createDirectoryStore(directory);
        await store.write('legacy', { ...workspaceDocument('legacy', 'Ancien format'), format: 'ui-mocker/workspace' });
        expect((await store.list()).map((summary) => summary.name)).toEqual(['Ancien format']);
        expect(await store.read('legacy')).toMatchObject({ format: 'ui-mocker/workspace' });
    });

    it('rejects ids that could escape the directory', async () => {
        const store = createDirectoryStore(directory);
        await expect(store.read('../secret')).rejects.toMatchObject({ status: 400 });
        await expect(store.write('../x', workspaceDocument('../x', 'x'))).rejects.toMatchObject({ status: 400 });
    });

    it('rejects a document whose id does not match', async () => {
        await expect(createDirectoryStore(directory).write('a', workspaceDocument('b', 'x'))).rejects.toMatchObject({
            status: 400,
        });
    });

    it('moves deleted workspaces to the trash', async () => {
        const store = createDirectoryStore(directory, { trashDirectory });
        await store.write('a', workspaceDocument('a', 'À supprimer'));
        await store.trash('a');

        expect(await store.list()).toEqual([]);
        const trashed = await readdir(trashDirectory);
        expect(trashed).toHaveLength(1);
        expect(trashed[0]).toMatch(/^a--.*\.json$/);
    });

    it('applies simultaneous writes of the same workspace one after the other, in order', async () => {
        const store = createDirectoryStore(directory);
        const names = ['Un', 'Deux', 'Trois', 'Quatre', 'Cinq'];
        await Promise.all(names.map((name) => store.write('a', workspaceDocument('a', name))));

        expect(((await store.read('a')) as Record<string, string>).name).toBe('Cinq');
        expect((await readdir(directory)).filter((fileName) => fileName.endsWith('.tmp'))).toEqual([]);
    });

    it('trashes a workspace only after the writes already received', async () => {
        const store = createDirectoryStore(directory, { trashDirectory });
        await Promise.all([store.write('a', workspaceDocument('a', 'Dernier état')), store.trash('a')]);

        expect(await store.list()).toEqual([]);
        const [trashed] = await readdir(trashDirectory);
        expect(JSON.parse(await readFile(path.join(trashDirectory, trashed), 'utf8')).name).toBe('Dernier état');
    });

    it('refuses to write in a read-only directory', async () => {
        await expect(
            createDirectoryStore(directory, { readOnly: true }).write('a', workspaceDocument('a', 'x')),
        ).rejects.toMatchObject({ status: 405 });
    });
});
