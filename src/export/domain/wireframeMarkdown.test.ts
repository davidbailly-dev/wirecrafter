import { describe, expect, it, vi } from 'vitest';
import type { Board } from '../../editing/domain/board/Board';
import type { Workspace } from '../../editing/domain/board/Workspace';
import type { ElementType, WireframeElement } from '../../editing/domain/element/WireframeElement';
import { renderWireframeExport } from './wireframeMarkdown';

function element(id: string, type: ElementType, x: number, y: number, width: number, height: number, label: string): WireframeElement {
    return { id, type, x, y, width, height, label };
}

const login: Board = {
    id: 'login',
    name: 'Connexion',
    frameId: 'mobile',
    elements: [
        element('submit', 'button', 24, 408, 327, 48, 'Se connecter'),
        element('title', 'heading', 24, 96, 327, 48, 'Connexion'),
        element('email', 'input', 24, 224, 327, 48, 'Adresse e-mail'),
    ],
};

const dashboard: Board = {
    id: 'dashboard',
    name: 'Tableau de bord',
    frameId: 'desktop',
    elements: [
        element('nav', 'navbar', 0, 0, 1440, 64, 'Back-office | Commandes | Clients'),
        element('title', 'heading', 80, 112, 480, 48, 'Tableau de bord'),
        element('period', 'datepicker', 1120, 116, 240, 40, 'Novembre 2026'),
        element('orders', 'table', 80, 544, 1280, 216, 'N° | Client\n#1042 | Alice'),
    ],
};

const workspace: Workspace = { id: 'ws', name: 'Démo — Back-office', boards: [login, dashboard] };

describe('renderWireframeExport', () => {
    it('exports the whole workspace with a front matter and one section per screen', () => {
        const { fileName, content } = renderWireframeExport(workspace);
        expect(fileName).toBe('demo-back-office.md');
        expect(content).toContain('format: wirecrafter/wireframe-export');
        expect(content).toContain('version: 2');
        expect(content).toContain('workspace: "Démo — Back-office"');
        expect(content).toContain('screens: 2');
        expect(content).toContain('## Écran 1 — Connexion (Mobile, 375 × 812)');
        expect(content).toContain('## Écran 2 — Tableau de bord (Desktop, 1440 × 1024)');
    });

    it('lists elements in reading order with their geometry', () => {
        const { content } = renderWireframeExport(workspace, 'login');
        const title = content.indexOf('- Titre « Connexion » — 24,96 327×48');
        const email = content.indexOf('- Champ de saisie, placeholder « Adresse e-mail » — 24,224 327×48');
        const submit = content.indexOf('- Bouton « Se connecter » — 24,408 327×48');
        expect(title).toBeGreaterThan(0);
        expect(email).toBeGreaterThan(title);
        expect(submit).toBeGreaterThan(email);
    });

    it('decodes composite components and groups rows', () => {
        const { content } = renderWireframeExport(workspace, 'dashboard');
        expect(content).toContain('- Barre de navigation : logo « Back-office », liens : Commandes, Clients — 0,0 1440×64');
        expect(content).toContain(
            '- Ligne\n  - Titre « Tableau de bord » — 80,112 480×48\n  - Sélecteur mois/année fermé (champ avec icône calendrier), valeur « Novembre 2026 »',
        );
        expect(content).toContain('  | N° | Client |\n  |---|---|\n  | #1042 | Alice |');
    });

    it('exports a single screen with its own file name and only the legend it needs', () => {
        const { fileName, content } = renderWireframeExport(workspace, 'login');
        expect(fileName).toBe('demo-back-office--connexion.md');
        expect(content).toContain('board: "Connexion"');
        expect(content).not.toContain('Tableau de bord');
        expect(content).toContain('- **Bouton** : bouton d’action');
        expect(content).not.toContain('**Tableau**');
    });

    it('exports the purpose of an element, with its explanation in the preamble', () => {
        const board: Board = {
            id: 'tasks',
            name: 'Tâches',
            frameId: 'mobile',
            elements: [
                { ...element('done', 'switch', 24, 24, 40, 24, ''), purpose: 'à faire / fait' },
                { ...element('title', 'heading', 24, 72, 327, 48, 'Tâches'), textAlign: 'center', purpose: 'nom de la liste\nmodifiable' },
            ],
        };
        const { content } = renderWireframeExport({ ...workspace, boards: [board] });
        expect(content).toContain('> Entre [ ] : la fonction de l’élément');
        expect(content).toContain('- Switch, désactivé [fonction : à faire / fait] — 24,24 40×24');
        expect(content).toContain('- Titre « Tâches », centré [fonction : nom de la liste / modifiable] — 24,72 327×48');
    });

    it('describes a scrolling page and places the fold in the reading order', () => {
        const board: Board = {
            id: 'feed',
            name: 'Fil',
            frameId: 'mobile',
            pageHeight: 1600,
            elements: [
                { ...element('nav', 'navbar', 0, 0, 375, 64, 'Logo | Profil'), scrollBehavior: 'fixed' },
                element('intro', 'text', 24, 700, 327, 72, 'Introduction'),
                { ...element('list', 'container', 24, 900, 327, 400, 'Articles'), overflow: 'vertical' },
                element('more', 'button', 24, 1400, 327, 48, 'Voir plus'),
            ],
        };
        const { content } = renderWireframeExport({ ...workspace, boards: [board] });
        expect(content).toContain('Page défilante : 1600 px de haut pour un écran de 812 px (défilement vertical).');
        expect(content).toContain('fixe à l’écran (ne défile pas avec la page)');
        const intro = content.indexOf('- Texte « Introduction »');
        const fold = content.indexOf('- — Ligne de flottaison (bas de l’écran, y = 812)');
        const list = content.indexOf('- Conteneur « Articles », contenu défilant verticalement');
        expect(intro).toBeGreaterThan(0);
        expect(fold).toBeGreaterThan(intro);
        expect(list).toBeGreaterThan(fold);
    });

    it('does not mention scrolling for a page of the screen height', () => {
        const { content } = renderWireframeExport(workspace, 'login');
        expect(content).not.toContain('Page défilante');
        expect(content).not.toContain('Ligne de flottaison');
    });

    it('mentions a disabled button, not an enabled one', () => {
        const board: Board = {
            id: 'actions',
            name: 'Actions',
            frameId: 'mobile',
            elements: [
                element('save', 'button', 24, 24, 128, 40, 'Enregistrer'),
                { ...element('send', 'button', 24, 96, 128, 40, 'Envoyer'), state: 'disabled' },
            ],
        };
        const { content } = renderWireframeExport({ ...workspace, boards: [board] });
        expect(content).toContain('- Bouton « Enregistrer » — 24,24 128×40');
        expect(content).toContain('- Bouton « Envoyer », désactivé (grisé, non cliquable) — 24,96 128×40');
    });

    it('describes accordions with their state and content, and a list of label | value lines', () => {
        const board: Board = {
            id: 'budget',
            name: 'Budget',
            frameId: 'mobile',
            elements: [
                element('food', 'accordion', 24, 24, 327, 200, 'Alimentation | 320,00 €'),
                element('lines', 'list', 36, 84, 303, 72, 'Courses | 120,00 €\nRestaurant | 200,00 €'),
                { ...element('home', 'accordion', 24, 240, 327, 48, 'Logement'), expanded: 'closed' },
            ],
        };
        const { content } = renderWireframeExport({ ...workspace, boards: [board] });
        expect(content).toContain(
            '- Accordéon « Alimentation », valeur « 320,00 € », déplié — 24,24 327×200\n'
                + '  - Liste libellé | valeur (2 éléments) — 36,84 303×72\n'
                + '    - Courses | 120,00 €\n'
                + '    - Restaurant | 200,00 €\n'
                + '- Accordéon « Logement », replié (seul l’en-tête est visible) — 24,240 327×48',
        );
        expect(content).toContain('- **Accordéon** : section repliable');
    });

    it('describes a textarea with its multiline placeholder', () => {
        const board: Board = {
            id: 'contact',
            name: 'Contact',
            frameId: 'mobile',
            elements: [{ ...element('message', 'textarea', 24, 24, 327, 120, 'Ton message\n(500 caractères max.)'), textAlign: 'center' }],
        };
        const { content } = renderWireframeExport({ ...workspace, boards: [board] });
        expect(content).toContain(
            '- Zone de texte multiligne, placeholder « Ton message / (500 caractères max.) », centré — 24,24 327×120',
        );
        expect(content).toContain('- **Zone de texte** : zone de saisie de texte sur plusieurs lignes');
    });

    it('describes a date field, filled or empty', () => {
        const board: Board = {
            id: 'form',
            name: 'Formulaire',
            frameId: 'mobile',
            elements: [
                element('birth', 'date', 24, 24, 200, 40, '15/03/2026'),
                element('empty', 'date', 24, 96, 200, 40, 'JJ/MM/AAAA'),
            ],
        };
        const { content } = renderWireframeExport({ ...workspace, boards: [board] });
        expect(content).toContain('- Champ date (JJ/MM/AAAA), valeur « 15/03/2026 » — 24,24 200×40');
        expect(content).toContain('- Champ date (JJ/MM/AAAA) vide, placeholder « JJ/MM/AAAA » — 24,96 200×40');
        expect(content).toContain('- **Date** : champ de date au format JJ/MM/AAAA');
    });

    it('describes a date wheel with its wheels and the date they show', () => {
        const board: Board = {
            id: 'birth',
            name: 'Naissance',
            frameId: 'mobile',
            elements: [
                element('month', 'monthwheel', 24, 24, 280, 176, 'Mars 2026'),
                { ...element('day', 'monthwheel', 24, 224, 280, 176, '15 Mars 2026'), wheels: 'dayMonth' },
            ],
        };
        const { content } = renderWireframeExport({ ...workspace, boards: [board] });
        expect(content).toContain('- Roulette de date, sélection « Mars 2026 », roues : mois, année — 24,24 280×176');
        expect(content).toContain('- Roulette de date, sélection « 15 Mars », roues : jour, mois — 24,224 280×176');
    });

    it('exports the same date wheel whatever the current year, when the label has no year', () => {
        const board: Board = {
            id: 'birth',
            name: 'Naissance',
            frameId: 'mobile',
            elements: [element('month', 'monthwheel', 24, 24, 280, 176, 'Mars')],
        };
        const exportIn = (isoDate: string) => {
            vi.useFakeTimers({ now: new Date(isoDate) });
            try {
                return renderWireframeExport({ ...workspace, boards: [board] }).content;
            } finally {
                vi.useRealTimers();
            }
        };

        const content = exportIn('2026-06-01T12:00:00Z');
        expect(content).toContain('- Roulette de date, sélection « Mars 2000 », roues : mois, année');
        expect(exportIn('2031-06-01T12:00:00Z')).toBe(content);
    });

    it('does not explain the purpose when no element has one', () => {
        expect(renderWireframeExport(workspace).content).not.toContain('Entre [ ]');
    });

    it('mentions the presentation properties only when they are not the default ones', () => {
        const board: Board = {
            id: 'texts',
            name: 'Textes',
            frameId: 'mobile',
            elements: [
                element('left', 'text', 24, 24, 327, 48, 'Gauche'),
                { ...element('center', 'text', 24, 96, 327, 48, 'Centre'), textAlign: 'center' },
                { ...element('right', 'text', 24, 168, 327, 48, 'Droite'), textAlign: 'right' },
                { ...element('title', 'heading', 24, 240, 327, 48, 'Titre centré'), textAlign: 'center' },
                { ...element('subtitle', 'heading', 24, 312, 327, 48, 'Sous-titre'), color: 'lightGray', textAlign: 'right' },
                { ...element('black', 'heading', 24, 384, 327, 48, 'Noir'), color: 'black' },
                { ...element('search', 'input', 24, 528, 327, 48, 'Rechercher'), textAlign: 'center' },
                // Libellé hérité d'une ancienne version : ignoré.
                element('notify', 'switch', 24, 600, 40, 24, 'Activer les notifications'),
                { ...element('muted', 'switch', 24, 648, 40, 24, ''), color: 'lightGray', checked: 'on' },
                { ...element('search-icon', 'icon', 24, 696, 32, 32, 'search'), color: 'darkGray' },
                // Propriété non supportée par le type : ignorée.
                { ...element('grey-text', 'text', 24, 456, 327, 48, 'Gris'), color: 'darkGray' },
            ],
        };
        const { content } = renderWireframeExport({ ...workspace, boards: [board] });
        expect(content).toContain('- Texte « Gauche » — 24,24 327×48');
        expect(content).toContain('- Texte « Centre », centré — 24,96 327×48');
        expect(content).toContain('- Texte « Droite », aligné à droite — 24,168 327×48');
        expect(content).toContain('- Titre « Titre centré », centré — 24,240 327×48');
        expect(content).toContain('- Titre « Sous-titre », aligné à droite, gris clair — 24,312 327×48');
        expect(content).toContain('- Titre « Noir » — 24,384 327×48');
        expect(content).toContain('- Texte « Gris » — 24,456 327×48');
        expect(content).toContain('- Champ de saisie, placeholder « Rechercher », centré — 24,528 327×48');
        expect(content).toContain('- Switch, désactivé — 24,600 40×24');
        expect(content).toContain('- Switch, activé, gris clair — 24,648 40×24');
        expect(content).toContain('- Icône « search », gris foncé — 24,696 32×32');
    });

    it('is deterministic', () => {
        expect(renderWireframeExport(workspace).content).toBe(renderWireframeExport(workspace).content);
    });
});
