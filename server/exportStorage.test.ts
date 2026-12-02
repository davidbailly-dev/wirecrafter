import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createExportStore } from './exportStorage.ts';

describe('createExportStore', () => {
    let directory: string;

    beforeEach(async () => {
        directory = await mkdtemp(path.join(tmpdir(), 'wirecrafter-exports-'));
    });

    afterEach(async () => {
        await rm(directory, { recursive: true, force: true });
    });

    it('writes and overwrites a Markdown file', async () => {
        const store = createExportStore(path.join(directory, 'exports'));
        await store.write('demo.md', '# Avant');
        const file = await store.write('demo.md', '# Après');
        expect(await readFile(file, 'utf8')).toBe('# Après\n');
    });

    it('accepts simultaneous writes of the same file', async () => {
        const store = createExportStore(directory);
        const contents = ['# Un', '# Deux', '# Trois'];
        await Promise.all(contents.map((content) => store.write('demo.md', content)));

        expect(contents).toContain((await readFile(path.join(directory, 'demo.md'), 'utf8')).trim());
        expect(await readdir(directory)).toEqual(['demo.md']);
    });

    it('rejects file names that are not simple Markdown names', async () => {
        const store = createExportStore(directory);
        for (const fileName of ['../escape.md', 'demo.txt', 'Démo.md', '.hidden.md']) {
            await expect(store.write(fileName, 'x')).rejects.toMatchObject({ status: 400 });
        }
    });
});
