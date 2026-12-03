import { describe, expect, it, vi } from 'vitest';
import { addElement, setPageHeight } from '../../editing/domain/board/Board';
import { createWorkspace, replaceBoard } from '../../editing/domain/board/Workspace';
import { createElement } from '../../editing/domain/element/elementFactory';
import { deserializeWorkspace, serializeWorkspace, WorkspaceFormatError } from './workspaceSerializer';

function sampleWorkspace() {
    const workspace = createWorkspace('ws', 'Back-office', 'board');
    return replaceBoard(workspace, addElement(workspace.boards[0], createElement('button', { x: 200, y: 100 }, 1440, 'btn')));
}

describe('workspaceSerializer', () => {
    it('round-trips a workspace', () => {
        const workspace = sampleWorkspace();
        const file = JSON.parse(JSON.stringify(serializeWorkspace(workspace)));
        expect(file).toMatchObject({ format: 'wirecrafter/workspace', version: 3, id: 'ws', name: 'Back-office' });
        expect(deserializeWorkspace(file)).toEqual(workspace);
    });

    it('ignores storage metadata on load', () => {
        const file = { ...serializeWorkspace(sampleWorkspace()), createdAt: '2026-01-01', updatedAt: '2026-01-02' };
        expect(deserializeWorkspace(file)).toEqual(sampleWorkspace());
    });

    it('rejects an unknown format', () => {
        expect(() => deserializeWorkspace({ format: 'other' })).toThrow(WorkspaceFormatError);
    });

    it('rejects a file made by a newer version', () => {
        const file = { ...serializeWorkspace(sampleWorkspace()), version: 99 };
        expect(() => deserializeWorkspace(file)).toThrow(/plus récente/);
    });

    it('rejects an unknown frame format', () => {
        const file = serializeWorkspace(sampleWorkspace());
        const broken = { ...file, boards: [{ ...file.boards[0], frameId: 'watch' }] };
        expect(() => deserializeWorkspace(broken)).toThrow(/frameId/);
    });

    it('rejects a frame format named like a key of Object.prototype', () => {
        const file = serializeWorkspace(sampleWorkspace());
        for (const frameId of ['toString', 'constructor']) {
            const broken = { ...file, boards: [{ ...file.boards[0], frameId }] };
            expect(() => deserializeWorkspace(broken)).toThrow(/frameId/);
        }
    });

    it('skips an element whose type is named like a key of Object.prototype', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const file = serializeWorkspace(sampleWorkspace());
        const [element] = file.boards[0].elements;
        const odd = { ...file, boards: [{ ...file.boards[0], elements: [{ ...element, type: 'constructor' }, element] }] };

        expect(deserializeWorkspace(odd)).toEqual(sampleWorkspace());
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('constructor'));
        warn.mockRestore();
    });

    it('round-trips the presentation properties and omits them when undefined', () => {
        const workspace = sampleWorkspace();
        const aligned = replaceBoard(
            workspace,
            addElement(workspace.boards[0], {
                ...createElement('heading', { x: 200, y: 300 }, 1440, 'title'),
                textAlign: 'center',
                color: 'darkGray',
            }),
        );
        const file = JSON.parse(JSON.stringify(serializeWorkspace(aligned)));
        expect(file.boards[0].elements[0]).not.toHaveProperty('textAlign');
        expect(file.boards[0].elements[0]).not.toHaveProperty('color');
        expect(file.boards[0].elements[1]).toMatchObject({ textAlign: 'center', color: 'darkGray' });
        expect(deserializeWorkspace(file)).toEqual(aligned);
    });

    it('rejects an unknown text alignment', () => {
        const file = serializeWorkspace(sampleWorkspace());
        const broken = { ...file, boards: [{ ...file.boards[0], elements: [{ ...file.boards[0].elements[0], textAlign: 'justify' }] }] };
        expect(() => deserializeWorkspace(broken)).toThrow(/textAlign/);
    });

    it('reads a workspace saved under the former name of the application, and writes the new format', () => {
        const file = { ...serializeWorkspace(sampleWorkspace()), format: 'ui-mocker/workspace' };
        const workspace = deserializeWorkspace(file);
        expect(workspace).toEqual(sampleWorkspace());
        expect(serializeWorkspace(workspace).format).toBe('wirecrafter/workspace');
    });

    it('rejects a forbidden combination of wheels (day + year)', () => {
        const file = serializeWorkspace(sampleWorkspace());
        const broken = { ...file, boards: [{ ...file.boards[0], elements: [{ ...file.boards[0].elements[0], wheels: 'dayYear' }] }] };
        expect(() => deserializeWorkspace(broken)).toThrow(/wheels/);
    });

    it('round-trips the purpose and omits it when undefined', () => {
        const workspace = sampleWorkspace();
        const withPurpose = replaceBoard(
            workspace,
            addElement(workspace.boards[0], { ...createElement('switch', { x: 200, y: 300 }, 1440, 'sw'), purpose: 'à faire / fait' }),
        );
        const file = JSON.parse(JSON.stringify(serializeWorkspace(withPurpose)));
        expect(file.boards[0].elements[0]).not.toHaveProperty('purpose');
        expect(file.boards[0].elements[1].purpose).toBe('à faire / fait');
        expect(deserializeWorkspace(file)).toEqual(withPurpose);
    });

    it('rejects a purpose that is not a string', () => {
        const file = serializeWorkspace(sampleWorkspace());
        const broken = { ...file, boards: [{ ...file.boards[0], elements: [{ ...file.boards[0].elements[0], purpose: 42 }] }] };
        expect(() => deserializeWorkspace(broken)).toThrow(/purpose/);
    });

    it('migrates a version 1 file: textColor becomes color', () => {
        const file = serializeWorkspace(sampleWorkspace());
        const [button] = file.boards[0].elements;
        const legacy = {
            ...file,
            version: 1,
            boards: [{ ...file.boards[0], elements: [button, { ...button, id: 'title', type: 'heading', textColor: 'lightGray' }] }],
        };
        const [migratedButton, title] = deserializeWorkspace(legacy).boards[0].elements;
        expect(migratedButton).not.toHaveProperty('color');
        expect(title).toMatchObject({ color: 'lightGray' });
        expect(title).not.toHaveProperty('textColor');
    });

    it('migrates a version 2 file unchanged: the accordion, its state and its open height appear in version 3', () => {
        const file = serializeWorkspace(sampleWorkspace());
        const legacy = { ...file, version: 2 };
        expect(deserializeWorkspace(legacy)).toEqual(sampleWorkspace());
    });

    it('round-trips a closed accordion and the height it had when open', () => {
        const workspace = sampleWorkspace();
        const accordion = {
            ...createElement('accordion', { x: 24, y: 24 }, 375, 'acc'),
            height: 48,
            expanded: 'closed' as const,
            expandedHeight: 320,
        };
        const withAccordion = replaceBoard(workspace, addElement(workspace.boards[0], accordion));
        const file = JSON.parse(JSON.stringify(serializeWorkspace(withAccordion)));
        expect(file.boards[0].elements[1]).toMatchObject({ expanded: 'closed', expandedHeight: 320 });
        expect(deserializeWorkspace(file)).toEqual(withAccordion);
        expect(serializeWorkspace(workspace).boards[0].elements[0]).not.toHaveProperty('expandedHeight');
    });

    it('rejects an invalid open height', () => {
        const file = serializeWorkspace(sampleWorkspace());
        const broken = { ...file, boards: [{ ...file.boards[0], elements: [{ ...file.boards[0].elements[0], expandedHeight: 0 }] }] };
        expect(() => deserializeWorkspace(broken)).toThrow(/expandedHeight/);
    });

    it('round-trips the page height and omits it for a non-scrolling page', () => {
        const workspace = sampleWorkspace();
        const long = replaceBoard(workspace, setPageHeight(workspace.boards[0], 2400));
        const file = JSON.parse(JSON.stringify(serializeWorkspace(long)));
        expect(file.boards[0].pageHeight).toBe(2400);
        expect(deserializeWorkspace(file)).toEqual(long);
        expect(serializeWorkspace(workspace).boards[0]).not.toHaveProperty('pageHeight');
    });

    it('rejects an invalid page height', () => {
        const file = serializeWorkspace(sampleWorkspace());
        const broken = { ...file, boards: [{ ...file.boards[0], pageHeight: -10 }] };
        expect(() => deserializeWorkspace(broken)).toThrow(/pageHeight/);
    });

    it('rejects an unknown color', () => {
        const file = serializeWorkspace(sampleWorkspace());
        const broken = { ...file, boards: [{ ...file.boards[0], elements: [{ ...file.boards[0].elements[0], color: 'red' }] }] };
        expect(() => deserializeWorkspace(broken)).toThrow(/color/);
    });

    it('skips element types unknown to this version', () => {
        const file = serializeWorkspace(sampleWorkspace());
        const future = {
            ...file,
            boards: [{ ...file.boards[0], elements: [...file.boards[0].elements, { ...file.boards[0].elements[0], id: 'x', type: 'hologram' }] }],
        };
        expect(deserializeWorkspace(future).boards[0].elements.map((element) => element.id)).toEqual(['btn']);
    });
});
