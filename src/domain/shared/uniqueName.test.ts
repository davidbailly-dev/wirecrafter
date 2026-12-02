import { describe, expect, it } from 'vitest';
import { uniqueName } from './uniqueName';

describe('uniqueName', () => {
    it('keeps a free name', () => {
        expect(uniqueName('Démo', ['Autre'])).toBe('Démo');
    });

    it('appends the first free number', () => {
        expect(uniqueName('Démo', ['Démo', 'Démo 2'])).toBe('Démo 3');
    });
});
