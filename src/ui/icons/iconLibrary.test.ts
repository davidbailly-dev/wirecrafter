import { describe, expect, it } from 'vitest';
import { CURATED_ICONS, findIcon, searchIcons } from './iconLibrary';

describe('iconLibrary', () => {
    it('resolves every curated icon (guards against Lucide renames)', () => {
        expect(CURATED_ICONS).toHaveLength(54);
    });

    it('finds an icon whatever the name format', () => {
        expect(findIcon('shopping-cart')?.name).toBe('shopping-cart');
        expect(findIcon('ShoppingCart')?.name).toBe('shopping-cart');
        expect(findIcon('Shopping Cart')?.name).toBe('shopping-cart');
    });

    it('does not resolve plain characters', () => {
        expect(findIcon('★')).toBeUndefined();
        expect(findIcon('')).toBeUndefined();
    });

    it('searches by English name, best match first', () => {
        expect(searchIcons('search').items[0].name).toBe('search');
    });

    it('searches by French keyword, without accents', () => {
        expect(searchIcons('panier').items.map((entry) => entry.name)).toContain('shopping-cart');
        expect(searchIcons('reglages').items.map((entry) => entry.name)).toContain('settings');
    });

    it('returns the curated icons for an empty query', () => {
        expect(searchIcons('  ').items).toBe(CURATED_ICONS);
    });
});
