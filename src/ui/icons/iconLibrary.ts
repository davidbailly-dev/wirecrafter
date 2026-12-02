import { icons, type LucideIcon } from 'lucide-react';

/**
 * Adaptateur au-dessus du jeu d'icônes Lucide.
 * Le domaine ne stocke qu'un nom d'icône (ex. : « shopping-cart ») dans le libellé de l'élément ;
 * le transformer en icône affichable relève de la présentation.
 */
export interface IconEntry {
    name: string;
    component: LucideIcon;
    keywords: string;
}

export interface IconSearchResult {
    items: IconEntry[];
    total: number;
}

export const ICON_SEARCH_LIMIT = 120;

/** Icônes courantes d'application web, affichées par défaut, avec des mots-clés français pour la recherche. */
const CURATED_KEYWORDS: [string, string][] = [
    ['Search', 'recherche loupe'],
    ['House', 'accueil maison'],
    ['Menu', 'menu burger'],
    ['User', 'utilisateur profil compte'],
    ['Users', 'utilisateurs groupe équipe'],
    ['Settings', 'réglages paramètres'],
    ['Bell', 'notification cloche'],
    ['Mail', 'email courriel'],
    ['MessageCircle', 'message chat discussion'],
    ['Heart', 'favori coeur aimer'],
    ['Star', 'étoile favori note'],
    ['ShoppingCart', 'panier achat'],
    ['X', 'fermer croix annuler'],
    ['Plus', 'ajouter nouveau'],
    ['Minus', 'moins retirer'],
    ['Check', 'valider coche ok'],
    ['ChevronDown', 'chevron bas déplier'],
    ['ChevronRight', 'chevron droite'],
    ['ArrowLeft', 'retour flèche gauche précédent'],
    ['ArrowRight', 'suivant flèche droite'],
    ['Calendar', 'calendrier date'],
    ['Clock', 'heure horloge temps'],
    ['Trash', 'supprimer poubelle corbeille'],
    ['Pencil', 'modifier éditer crayon'],
    ['Copy', 'copier dupliquer'],
    ['Download', 'télécharger'],
    ['Upload', 'importer envoyer téléverser'],
    ['Share2', 'partager'],
    ['Funnel', 'filtrer filtre'],
    ['SlidersHorizontal', 'réglages filtres'],
    ['Eye', 'voir afficher oeil'],
    ['Lock', 'verrou cadenas sécurité mot de passe'],
    ['LogOut', 'déconnexion sortir'],
    ['Info', 'information'],
    ['CircleQuestionMark', 'aide question'],
    ['TriangleExclamationPoint', 'alerte attention avertissement erreur'],
    ['CircleCheck', 'succès validé'],
    ['File', 'fichier document'],
    ['Folder', 'dossier'],
    ['Image', 'image photo'],
    ['Camera', 'appareil photo caméra'],
    ['MapPin', 'lieu adresse localisation'],
    ['Phone', 'téléphone appel'],
    ['CreditCard', 'paiement carte bancaire'],
    ['ChartColumn', 'graphique statistiques'],
    ['LayoutDashboard', 'tableau de bord'],
    ['EllipsisVertical', 'plus options menu'],
    ['ExternalLink', 'lien externe ouvrir'],
    ['Globe', 'langue monde web'],
    ['Sun', 'clair soleil thème'],
    ['Moon', 'sombre lune thème'],
    ['RefreshCw', 'actualiser rafraîchir'],
    ['Bookmark', 'signet enregistrer'],
    ['Play', 'lecture jouer vidéo'],
];

function normalizeText(value: string): string {
    return value
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '');
}

/** Clé de recherche insensible à la casse et aux séparateurs : « Arrow Right », « arrow-right », « ArrowRight ». */
function compactKey(value: string): string {
    return normalizeText(value).replace(/[^a-z0-9]/g, '');
}

function toKebabCase(pascalName: string): string {
    return pascalName.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

const keywordsByIcon = new Map(CURATED_KEYWORDS);

const ALL_ICONS: IconEntry[] = Object.entries(icons).map(([pascalName, component]) => ({
    name: toKebabCase(pascalName),
    component,
    keywords: normalizeText(keywordsByIcon.get(pascalName) ?? ''),
}));

const iconsByKey = new Map(ALL_ICONS.map((entry) => [compactKey(entry.name), entry]));

export const ICON_COUNT = ALL_ICONS.length;

export const CURATED_ICONS: IconEntry[] = CURATED_KEYWORDS.map(([pascalName]) => iconsByKey.get(compactKey(pascalName))).filter(
    (entry): entry is IconEntry => entry !== undefined,
);

export function findIcon(name: string): IconEntry | undefined {
    const key = compactKey(name);
    return key ? iconsByKey.get(key) : undefined;
}

function relevance(entry: IconEntry, query: string): number {
    if (entry.name === query) return 0;
    if (entry.name.startsWith(query)) return 1;
    if (entry.name.includes(query)) return 2;
    return 3;
}

/** Recherche vide : icônes sélectionnées. Sinon, chaque terme doit correspondre au nom ou à un mot-clé. */
export function searchIcons(query: string, limit: number = ICON_SEARCH_LIMIT): IconSearchResult {
    const normalized = normalizeText(query).trim();
    if (!normalized) return { items: CURATED_ICONS, total: CURATED_ICONS.length };

    const terms = normalized.split(/\s+/);
    const matches = ALL_ICONS.filter((entry) => {
        const haystack = `${entry.name} ${entry.keywords}`;
        return terms.every((term) => haystack.includes(term));
    }).sort(
        (a, b) =>
            relevance(a, normalized) - relevance(b, normalized) ||
            a.name.length - b.name.length ||
            a.name.localeCompare(b.name),
    );

    return { items: matches.slice(0, limit), total: matches.length };
}
