import { describe, expect, it } from 'vitest';
import { slugify } from './slugify';

describe('slugify', () => {
    it('removes accents, punctuation and spaces', () => {
        expect(slugify('Démo — Back-office')).toBe('demo-back-office');
        expect(slugify('  Écran n°2 : Paiement ! ')).toBe('ecran-n-2-paiement');
    });

    it('falls back when nothing is left', () => {
        expect(slugify('★ ★')).toBe('sans-titre');
    });
});
