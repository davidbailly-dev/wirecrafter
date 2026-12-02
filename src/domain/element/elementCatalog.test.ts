import { describe, expect, it } from 'vitest';
import { isElementType, propertiesOf, sharedProperties } from './elementCatalog';

describe('propertiesOf', () => {
    it('lists the properties of the type, then the universal ones', () => {
        expect(propertiesOf('heading')).toEqual(['textAlign', 'color', 'scrollBehavior']);
        expect(propertiesOf('button')).toEqual(['state', 'scrollBehavior']);
        expect(propertiesOf('container')).toEqual(['overflow', 'scrollBehavior']);
        expect(propertiesOf('accordion')).toEqual(['expanded', 'scrollBehavior']);
    });
});

describe('sharedProperties', () => {
    it('returns the properties supported by every given type, in the display order of the first one', () => {
        expect(sharedProperties(['heading'])).toEqual(['textAlign', 'color', 'scrollBehavior']);
        expect(sharedProperties(['heading', 'text', 'input'])).toEqual(['textAlign', 'scrollBehavior']);
        expect(sharedProperties(['heading', 'switch', 'icon'])).toEqual(['color', 'scrollBehavior']);
        expect(sharedProperties(['switch'])).toEqual(['checked', 'color', 'scrollBehavior']);
    });

    it('keeps only the universal properties for unrelated types, and nothing without types', () => {
        expect(sharedProperties(['heading', 'button'])).toEqual(['scrollBehavior']);
        expect(sharedProperties([])).toEqual([]);
    });
});

describe('isElementType', () => {
    it('accepts the types of the catalog', () => {
        expect(isElementType('button')).toBe(true);
    });

    it('rejects the keys inherited from Object.prototype', () => {
        for (const value of ['constructor', 'toString', 'hasOwnProperty', '__proto__']) {
            expect(isElementType(value)).toBe(false);
        }
    });
});
