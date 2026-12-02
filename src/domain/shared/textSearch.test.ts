import { describe, expect, it } from 'vitest';
import { matchesQuery, normalizeText } from './textSearch';

describe('normalizeText', () => {
    it('ignores case and accents', () => {
        expect(normalizeText('Écran Paramètres')).toBe('ecran parametres');
    });
});

describe('matchesQuery', () => {
    it('matches every text when the query is blank', () => {
        expect(matchesQuery('Accueil', '')).toBe(true);
        expect(matchesQuery('Accueil', '   ')).toBe(true);
    });

    it('finds the query anywhere in the text, whatever the case and accents', () => {
        expect(matchesQuery('Paramètres du compte', 'PARAME')).toBe(true);
        expect(matchesQuery('Ecran de connexion', 'écran')).toBe(true);
        expect(matchesQuery('Accueil', 'compte')).toBe(false);
    });

    it('requires every word of the query, in any order', () => {
        expect(matchesQuery('Admin — Tableau de bord', 'bord admin')).toBe(true);
        expect(matchesQuery('Admin — Tableau de bord', 'admin profil')).toBe(false);
    });
});
