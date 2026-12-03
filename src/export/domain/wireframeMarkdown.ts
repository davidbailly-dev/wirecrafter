import { isScrollablePage, resolvePageHeight, type Board } from '../../editing/domain/board/Board';
import { FRAME_PRESETS } from '../../editing/domain/board/Frame';
import type { Workspace } from '../../editing/domain/board/Workspace';
import { parseDayDate } from '../../editing/domain/element/dayDate';
import { parseLabelValue } from '../../editing/domain/element/labelValue';
import { formatWheelDate, parseWheelDate } from '../../editing/domain/element/dateWheels';
import { ELEMENT_CATALOG, propertiesOf } from '../../editing/domain/element/elementCatalog';
import { isDatepickerOpen, isVerticalDivider } from '../../editing/domain/element/elementVariants';
import {
    ELEMENT_PROPERTIES,
    resolveProperty,
    type ElementPropertyName,
    type ElementPropertyValue,
} from '../../editing/domain/element/elementProperties';
import type { ElementType, WireframeElement } from '../../editing/domain/element/WireframeElement';
import { buildReadingTree, type ReadingNode } from './readingTree';
import { slugify } from './slugify';

/**
 * Export d'un workspace, ou d'un seul board, en Markdown destiné à un agent IA :
 * une description structurée et déterministe (même wireframe → même fichier), en français.
 */

export const EXPORT_FORMAT = 'wirecrafter/wireframe-export';
export const EXPORT_FORMAT_VERSION = 2;

export interface ExportFile {
    fileName: string;
    content: string;
}

/** Signification de chaque composant, listée en fin de fichier pour les composants utilisés. */
const LEGEND: Record<ElementType, string> = {
    container: 'zone qui regroupe d’autres éléments (section, panneau, cadre)',
    divider: 'ligne de séparation, éventuellement avec un texte au centre',
    heading: 'titre ; sa taille de texte suit la hauteur du bloc',
    text: 'paragraphe de texte',
    button: 'bouton d’action',
    input: 'champ de saisie texte ; le contenu indiqué est le placeholder',
    textarea: 'zone de saisie de texte sur plusieurs lignes ; le contenu indiqué est le placeholder',
    select: 'liste déroulante ; le contenu indiqué est le placeholder',
    date: 'champ de date au format JJ/MM/AAAA (jour, mois, année), sans heure, avec une icône calendrier',
    datepicker: 'sélection d’un mois et d’une année : champ fermé avec icône calendrier, ou grille des 12 mois avec l’année et des flèches',
    monthwheel: 'sélecteur de date à roues indépendantes (jour, mois et/ou année), style iOS/Android, affiché directement dans la page ; ses roues sont indiquées',
    checkbox: 'case à cocher avec son libellé',
    switch: 'interrupteur on/off seul, sans libellé ; son état (activé ou désactivé) est indiqué',
    image: 'emplacement d’image',
    navbar: 'barre de navigation horizontale : logo à gauche, liens à droite',
    card: 'carte : image en haut, titre et texte en dessous',
    accordion:
        'section repliable : un en-tête (titre, valeur éventuelle alignée à droite, chevron) affiche ou masque au toucher le contenu indenté dessous ; '
        + 'tout l’en-tête est cliquable, plusieurs sections peuvent être ouvertes en même temps, et son état (déplié ou replié) est indiqué',
    list: 'liste à puces ; des lignes « libellé | valeur » forment une liste sans puces, valeur alignée à droite',
    table: 'tableau de données ; la première ligne est l’en-tête',
    icon: 'icône : nom d’une icône Lucide (https://lucide.dev/icons) ou caractère / emoji',
};

const PREAMBLE = [
    '> Wireframe basse fidélité exporté depuis Wirecrafter : il décrit la structure, les contenus et la disposition,',
    '> pas le style visuel (couleurs, typographie, ombres et arrondis sont à définir).',
    '> Positions en px depuis le coin haut-gauche de l’écran, notées `x,y largeur×hauteur`.',
    '> Éléments dans l’ordre de lecture (haut → bas, gauche → droite). L’indentation indique qu’un élément',
    '> est contenu dans un autre ; « Ligne » regroupe des éléments alignés horizontalement.',
    '> Les textes entre « » sont les contenus réels à afficher.',
];

/** Ajouté au préambule seulement si un élément exporté a une fonction. */
const PURPOSE_NOTE = '> Entre [ ] : la fonction de l’élément précisée par l’auteur (à quoi il sert) ; ce texte n’est pas affiché.';

function quote(text: string): string {
    return `« ${text.replace(/\s*\n\s*/g, ' / ').trim()} »`;
}

/** Fonction de l'élément, sur une ligne. Ex. : « [fonction : à faire / fait] ». */
function describePurpose(element: WireframeElement): string {
    const purpose = element.purpose?.replace(/\s*\n\s*/g, ' / ').trim();
    return purpose ? ` [fonction : ${purpose}]` : '';
}

function splitCells(line: string): string[] {
    return line.split('|').map((cell) => cell.trim());
}

function splitLines(label: string): string[] {
    return label.split('\n').filter((line) => line.trim() !== '');
}

const PROPERTY_VALUE_NAMES: { [K in ElementPropertyName]: Record<ElementPropertyValue<K>, string> } = {
    textAlign: { left: 'aligné à gauche', center: 'centré', right: 'aligné à droite' },
    color: { black: 'noir', darkGray: 'gris foncé', lightGray: 'gris clair' },
    checked: { off: 'désactivé', on: 'activé' },
    state: { enabled: 'activé', disabled: 'désactivé (grisé, non cliquable)' },
    scrollBehavior: { scroll: 'défile avec la page', fixed: 'fixe à l’écran (ne défile pas avec la page)' },
    overflow: { none: 'sans défilement', vertical: 'contenu défilant verticalement', horizontal: 'contenu défilant horizontalement' },
    wheels: {
        day: 'roue : jour',
        month: 'roue : mois',
        year: 'roue : année',
        dayMonth: 'roues : jour, mois',
        monthYear: 'roues : mois, année',
        dayMonthYear: 'roues : jour, mois, année',
    },
    expanded: { open: 'déplié', closed: 'replié (seul l’en-tête est visible)' },
};

/** Propriétés indiquées même à leur valeur par défaut : l'état d'un switch ou d'un accordéon, les roues d'une roulette. */
const ALWAYS_DESCRIBED: ReadonlySet<ElementPropertyName> = new Set(['checked', 'wheels', 'expanded']);

/**
 * Propriétés de présentation supportées par le type, sauf celles à leur valeur par défaut
 * (non mentionnées pour garder l'export concis). Ex. : « , centré, gris clair ».
 */
function describeProperties(element: WireframeElement): string {
    const names = propertiesOf(element.type);
    return names
        .map((name) => {
            const value = resolveProperty(element, name);
            if (value === ELEMENT_PROPERTIES[name].defaultValue && !ALWAYS_DESCRIBED.has(name)) return '';
            return `, ${(PROPERTY_VALUE_NAMES[name] as Record<string, string>)[value]}`;
        })
        .join('');
}

function geometry(element: WireframeElement): string {
    return `${element.x},${element.y} ${element.width}×${element.height}`;
}

interface Description {
    summary: string;
    /** Lignes affichées sous l'élément (éléments de liste, tableau). */
    details?: string[];
    /** Le détail est un tableau Markdown, qui doit être entouré de lignes vides. */
    isTable?: boolean;
}

function describe(element: WireframeElement): Description {
    const { label } = element;
    switch (element.type) {
        case 'container':
            return { summary: label.trim() && label !== ELEMENT_CATALOG.container.defaultLabel ? `Conteneur ${quote(label)}` : 'Conteneur' };
        case 'divider': {
            const direction = isVerticalDivider(element) ? 'vertical' : 'horizontal';
            return { summary: `Séparateur ${direction}${label.trim() ? ` avec texte ${quote(label)}` : ''}` };
        }
        case 'heading':
            return { summary: `Titre ${quote(label)}` };
        case 'text':
            return { summary: `Texte ${quote(label)}` };
        case 'button':
            return { summary: `Bouton ${quote(label)}` };
        case 'input':
            return { summary: `Champ de saisie, placeholder ${quote(label)}` };
        case 'textarea':
            return { summary: `Zone de texte multiligne, placeholder ${quote(label)}` };
        case 'select':
            return { summary: `Liste déroulante, placeholder ${quote(label)}` };
        case 'date':
            return {
                summary: parseDayDate(label)
                    ? `Champ date (JJ/MM/AAAA), valeur ${quote(label)}`
                    : `Champ date (JJ/MM/AAAA) vide, placeholder ${quote(label)}`,
            };
        case 'datepicker':
            return {
                summary: isDatepickerOpen(element)
                    ? `Sélecteur mois/année ouvert (grille des 12 mois), sélection ${quote(label)}`
                    : `Sélecteur mois/année fermé (champ avec icône calendrier), valeur ${quote(label)}`,
            };
        case 'monthwheel': {
            const wheels = resolveProperty(element, 'wheels');
            const date = parseWheelDate(label);
            return { summary: `Roulette de date, sélection ${quote(formatWheelDate(date, wheels))}` };
        }
        case 'checkbox':
            return { summary: `Case à cocher ${quote(label)}` };
        case 'switch':
            return { summary: 'Switch' };
        case 'image':
            return { summary: label.trim() ? `Image ${quote(label)}` : 'Image' };
        case 'navbar': {
            const [logo = '', ...links] = splitCells(label);
            const linkList = links.filter(Boolean).join(', ');
            return { summary: `Barre de navigation : logo ${quote(logo)}${linkList ? `, liens : ${linkList}` : ''}` };
        }
        case 'card': {
            const [title = '', ...description] = label.split('\n');
            const text = description.join('\n').trim();
            return { summary: `Carte : image, titre ${quote(title)}${text ? `, texte ${quote(text)}` : ''}` };
        }
        case 'accordion': {
            const header = parseLabelValue(label);
            return { summary: `Accordéon ${quote(header.label)}${header.value ? `, valeur ${quote(header.value)}` : ''}` };
        }
        case 'list': {
            const items = splitLines(label);
            const count = `${items.length} élément${items.length > 1 ? 's' : ''}`;
            if (!items.some((item) => parseLabelValue(item).value !== undefined)) {
                return { summary: `Liste (${count})`, details: items.map((item) => `- ${item}`) };
            }
            const toDetail = (item: string) => {
                const line = parseLabelValue(item);
                return line.value ? `- ${line.label} | ${line.value}` : `- ${line.label}`;
            };
            return { summary: `Liste libellé | valeur (${count})`, details: items.map(toDetail) };
        }
        case 'table': {
            const [header = [], ...rows] = splitLines(label).map(splitCells);
            const cell = (row: string[], index: number) => (row[index] ?? '').replace(/\|/g, '\\|');
            const toLine = (row: string[]) => `| ${header.map((_, index) => cell(row, index)).join(' | ')} |`;
            return {
                summary: `Tableau (${header.length} colonnes, ${rows.length} ligne${rows.length > 1 ? 's' : ''})`,
                details: [toLine(header), `|${header.map(() => '---').join('|')}|`, ...rows.map(toLine)],
                isTable: true,
            };
        }
        case 'icon':
            return { summary: `Icône ${quote(label)}` };
    }
}

function renderNodes(nodes: ReadingNode[], depth: number, lines: string[]): void {
    const indent = '  '.repeat(depth);
    for (const node of nodes) {
        if (node.kind === 'row') {
            lines.push(`${indent}- Ligne`);
            renderNodes(node.children, depth + 1, lines);
            continue;
        }
        const { summary, details, isTable } = describe(node.element);
        const { element } = node;
        lines.push(`${indent}- ${summary}${describeProperties(element)}${describePurpose(element)} — ${geometry(element)}`);
        if (details) {
            if (isTable) lines.push('');
            for (const detail of details) lines.push(`${indent}  ${detail}`);
            if (isTable) lines.push('');
        }
        renderNodes(node.children, depth + 1, lines);
    }
}

/** Haut d'un nœud de premier niveau : celui de l'élément, ou du plus haut élément d'une ligne. */
function nodeTop(node: ReadingNode): number {
    return node.kind === 'element' ? node.element.y : Math.min(...node.children.map(nodeTop));
}

function renderBoard(board: Board, title: string, lines: string[]): void {
    const frame = FRAME_PRESETS[board.frameId];
    lines.push(`## ${title} (${frame.name}, ${frame.width} × ${frame.height})`, '');
    const isScrollable = isScrollablePage(board);
    if (isScrollable) {
        lines.push(
            `Page défilante : ${resolvePageHeight(board)} px de haut pour un écran de ${frame.height} px (défilement vertical).`,
            `Seul ce qui est au-dessus de la ligne de flottaison (y = ${frame.height}) est visible sans faire défiler.`,
            '',
        );
    }
    if (board.elements.length === 0) {
        lines.push('_Écran vide._');
    } else {
        const nodes = buildReadingTree(board.elements);
        // La ligne de flottaison s'insère avant le premier élément de premier niveau qui commence en dessous.
        const foldIndex = isScrollable ? nodes.findIndex((node) => nodeTop(node) >= frame.height) : -1;
        if (foldIndex < 0) {
            renderNodes(nodes, 0, lines);
        } else {
            renderNodes(nodes.slice(0, foldIndex), 0, lines);
            lines.push(`- — Ligne de flottaison (bas de l’écran, y = ${frame.height}) : la suite n’apparaît qu’en faisant défiler —`);
            renderNodes(nodes.slice(foldIndex), 0, lines);
        }
    }
    lines.push('');
}

/** Scalaire YAML : une chaîne JSON est du YAML valide. */
function yamlString(value: string): string {
    return JSON.stringify(value);
}

/** Exporte tout le workspace, ou seulement `boardId` s'il est donné. */
export function renderWireframeExport(workspace: Workspace, boardId?: string): ExportFile {
    const board = boardId ? workspace.boards.find((candidate) => candidate.id === boardId) : undefined;
    if (boardId && !board) throw new Error(`Écran introuvable : ${boardId}`);
    const boards = board ? [board] : workspace.boards;

    const lines = [
        '---',
        `format: ${EXPORT_FORMAT}`,
        `version: ${EXPORT_FORMAT_VERSION}`,
        `workspace: ${yamlString(workspace.name)}`,
        ...(board ? [`board: ${yamlString(board.name)}`] : []),
        `screens: ${boards.length}`,
        '---',
        '',
        `# Wireframe — ${workspace.name}${board ? ` / ${board.name}` : ''}`,
        '',
        ...PREAMBLE,
        ...(boards.some((current) => current.elements.some((element) => element.purpose)) ? [PURPOSE_NOTE] : []),
        '',
    ];

    boards.forEach((current, index) => {
        renderBoard(current, board ? current.name : `Écran ${index + 1} — ${current.name}`, lines);
    });

    const usedTypes = new Set(boards.flatMap((current) => current.elements.map((element) => element.type)));
    if (usedTypes.size > 0) {
        lines.push('## Légende des composants', '');
        for (const definition of Object.values(ELEMENT_CATALOG)) {
            if (usedTypes.has(definition.type)) lines.push(`- **${definition.name}** : ${LEGEND[definition.type]}`);
        }
        lines.push('');
    }

    const fileName = board ? `${slugify(workspace.name)}--${slugify(board.name)}.md` : `${slugify(workspace.name)}.md`;
    // Chaque bloc (tableau, section) ajoute une ligne vide : on n'en garde qu'une entre deux blocs.
    const content = lines.filter((line, index) => line !== '' || lines[index - 1] !== '').join('\n');
    return { fileName, content };
}
