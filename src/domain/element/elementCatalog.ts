import { DATE_PLACEHOLDER } from './dayDate';
import type { ElementPropertyName } from './elementProperties';
import type { ElementType, Size } from './WireframeElement';

export interface ElementDefinition {
    type: ElementType;
    name: string;
    defaultSize: Size;
    defaultLabel: string;
    multiline: boolean;
    fullWidth: boolean;
    /** `false` : pas de libellé (ni champ « Contenu » dans l'inspecteur, ni édition au double-clic). */
    hasLabel?: boolean;
    /** Propriétés de présentation modifiables dans l'inspecteur, dans l'ordre d'affichage. */
    properties?: readonly ElementPropertyName[];
    hint?: string;
}

/** Propriétés disponibles pour tous les types, affichées après les leurs. */
const UNIVERSAL_PROPERTIES: readonly ElementPropertyName[] = ['scrollBehavior'];

const definitions: ElementDefinition[] = [
    {
        type: 'container',
        name: 'Conteneur',
        defaultSize: { width: 320, height: 200 },
        defaultLabel: 'Conteneur',
        multiline: false,
        fullWidth: false,
        properties: ['overflow'],
    },
    {
        type: 'divider',
        name: 'Séparateur',
        defaultSize: { width: 320, height: 16 },
        defaultLabel: '',
        multiline: false,
        fullWidth: false,
        hint: 'Texte optionnel au centre (ex. : ou). Plus haut que large : séparateur vertical.',
    },
    {
        type: 'heading',
        name: 'Titre',
        defaultSize: { width: 320, height: 48 },
        defaultLabel: 'Titre de la page',
        multiline: false,
        fullWidth: false,
        properties: ['textAlign', 'color'],
        hint: 'La taille du texte suit la hauteur du bloc.',
    },
    {
        type: 'text',
        name: 'Texte',
        defaultSize: { width: 320, height: 72 },
        defaultLabel:
            'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore.',
        multiline: true,
        fullWidth: false,
        properties: ['textAlign'],
    },
    {
        type: 'button',
        name: 'Bouton',
        defaultSize: { width: 128, height: 40 },
        defaultLabel: 'Bouton',
        multiline: false,
        fullWidth: false,
        properties: ['state'],
    },
    {
        type: 'input',
        name: 'Champ',
        defaultSize: { width: 240, height: 40 },
        defaultLabel: 'Saisir un texte…',
        multiline: false,
        fullWidth: false,
        properties: ['textAlign'],
    },
    {
        type: 'textarea',
        name: 'Zone de texte',
        defaultSize: { width: 320, height: 120 },
        defaultLabel: 'Saisir un message…',
        multiline: true,
        fullWidth: false,
        properties: ['textAlign'],
        hint: 'Placeholder du champ multiligne.',
    },
    {
        type: 'select',
        name: 'Liste dér.',
        defaultSize: { width: 240, height: 40 },
        defaultLabel: 'Choisir une option',
        multiline: false,
        fullWidth: false,
    },
    {
        type: 'date',
        name: 'Date',
        defaultSize: { width: 200, height: 40 },
        defaultLabel: DATE_PLACEHOLDER,
        multiline: false,
        fullWidth: false,
        hint: `Date au format ${DATE_PLACEHOLDER}, sans heure (ex. : 15/03/2026). Laisse ${DATE_PLACEHOLDER} pour un champ vide.`,
    },
    {
        type: 'datepicker',
        name: 'Mois/année',
        defaultSize: { width: 256, height: 232 },
        defaultLabel: 'Mars 2026',
        multiline: false,
        fullWidth: false,
        hint: 'Mois et année sélectionnés (ex. : Mars 2026). Réduis la hauteur sous 96 px pour afficher le champ fermé.',
    },
    {
        type: 'monthwheel',
        name: 'Roulette',
        defaultSize: { width: 280, height: 176 },
        defaultLabel: 'Mars 2026',
        multiline: false,
        fullWidth: false,
        properties: ['wheels'],
        hint: 'Date au centre des roues (ex. : 15 Mars 2026) ; seules les roues affichées sont utilisées. La hauteur fixe le nombre de lignes visibles.',
    },
    {
        type: 'checkbox',
        name: 'Case',
        defaultSize: { width: 200, height: 24 },
        defaultLabel: 'Option',
        multiline: false,
        fullWidth: false,
    },
    {
        type: 'switch',
        name: 'Switch',
        defaultSize: { width: 40, height: 24 },
        defaultLabel: '',
        multiline: false,
        fullWidth: false,
        hasLabel: false,
        properties: ['checked', 'color'],
    },
    {
        type: 'image',
        name: 'Image',
        defaultSize: { width: 240, height: 160 },
        defaultLabel: 'Image',
        multiline: false,
        fullWidth: false,
    },
    {
        type: 'navbar',
        name: 'Navigation',
        defaultSize: { width: 960, height: 64 },
        defaultLabel: 'Logo | Accueil | Produits | Contact',
        multiline: false,
        fullWidth: true,
        hint: 'Le premier élément est le logo. Sépare les liens par |',
    },
    {
        type: 'card',
        name: 'Carte',
        defaultSize: { width: 280, height: 320 },
        defaultLabel: 'Titre de la carte\nUne courte description du contenu de la carte.',
        multiline: true,
        fullWidth: false,
        hint: 'Première ligne : titre. Lignes suivantes : description.',
    },
    {
        type: 'accordion',
        name: 'Accordéon',
        defaultSize: { width: 320, height: 200 },
        defaultLabel: 'Section | Valeur',
        multiline: false,
        fullWidth: false,
        properties: ['expanded'],
        hint: 'Titre de l’en-tête, puis « | valeur » optionnelle alignée à droite (ex. : Alimentation | 320,00 €). Pose le contenu dans la section dépliée ; repliée, elle se réduit à son en-tête.',
    },
    {
        type: 'list',
        name: 'Liste',
        defaultSize: { width: 240, height: 136 },
        defaultLabel: 'Premier élément\nDeuxième élément\nTroisième élément\nQuatrième élément',
        multiline: true,
        fullWidth: false,
        hint: 'Un élément par ligne. Ajoute « | valeur » pour une valeur alignée à droite (ex. : Courses | 120,00 €) : la liste s’affiche alors sans puces.',
    },
    {
        type: 'table',
        name: 'Tableau',
        defaultSize: { width: 560, height: 144 },
        defaultLabel:
            'Nom | Email | Rôle\nAlice | alice@exemple.fr | Admin\nBob | bob@exemple.fr | Éditeur\nChloé | chloe@exemple.fr | Lecteur',
        multiline: true,
        fullWidth: false,
        hint: 'Une ligne par rangée (la première est l’en-tête), colonnes séparées par |',
    },
    {
        type: 'icon',
        name: 'Icône',
        defaultSize: { width: 32, height: 32 },
        defaultLabel: 'star',
        multiline: false,
        fullWidth: false,
        properties: ['color'],
        hint: 'Nom d’une icône Lucide (ex. : search), ou un caractère / emoji.',
    },
];

export const ELEMENT_TYPES: ElementType[] = definitions.map((definition) => definition.type);

export const ELEMENT_CATALOG = Object.fromEntries(
    definitions.map((definition) => [definition.type, definition]),
) as Record<ElementType, ElementDefinition>;

/** Propriétés d'un type, dans l'ordre d'affichage : les siennes puis les universelles. */
export function propertiesOf(type: ElementType): ElementPropertyName[] {
    return [...(ELEMENT_CATALOG[type].properties ?? []), ...UNIVERSAL_PROPERTIES];
}

/**
 * Propriétés supportées par tous les types donnés (aucune pour une liste vide), dans l'ordre
 * d'affichage du premier type : le même que pour un élément seul.
 */
export function sharedProperties(types: readonly ElementType[]): ElementPropertyName[] {
    const [first, ...others] = types;
    if (!first) return [];
    return propertiesOf(first).filter((name) => others.every((type) => propertiesOf(type).includes(name)));
}

export function hasLabel(type: ElementType): boolean {
    return ELEMENT_CATALOG[type].hasLabel !== false;
}

export function isElementType(value: string): value is ElementType {
    // `in` accepterait aussi les clés héritées d'Object.prototype (« constructor », « toString »…).
    return Object.hasOwn(ELEMENT_CATALOG, value);
}
