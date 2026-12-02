import { describe, expect, it } from 'vitest';
import { decodeId } from './workspaceApiPlugin.ts';
import { StorageError } from './workspaceStorage.ts';

describe('decodeId', () => {
    it('decodes an encoded id', () => {
        expect(decodeId('mon%20id')).toBe('mon id');
    });

    it('turns a badly encoded id into a 400 error instead of a server error', () => {
        expect(() => decodeId('%E0%A4%A')).toThrow(StorageError);
        expect(() => decodeId('%E0%A4%A')).toThrow(expect.objectContaining({ status: 400 }));
    });
});
