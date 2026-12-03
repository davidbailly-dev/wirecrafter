import type { Board } from '../../editing/domain/board/Board';
import { isFramePresetId } from '../../editing/domain/board/Frame';
import type { Workspace } from '../../editing/domain/board/Workspace';
import { isElementType } from '../../editing/domain/element/elementCatalog';
import {
    ELEMENT_PROPERTY_NAMES,
    isPropertyValue,
    type ElementProperties,
} from '../../editing/domain/element/elementProperties';
import type { WireframeElement } from '../../editing/domain/element/WireframeElement';

/**
 * Format de fichier d'un workspace enregistré (JSON). Incrémenter la version et ajouter une migration
 * à chaque changement du modèle enregistré.
 */
export const WORKSPACE_FORMAT = 'wirecrafter/workspace';
/** Formats précédents, encore lus et réécrits au format actuel (l'application s'appelait « UI Mocker »). */
const LEGACY_WORKSPACE_FORMATS: readonly unknown[] = ['ui-mocker/workspace'];
export const WORKSPACE_FORMAT_VERSION = 3;

export interface WorkspaceFile {
    format: typeof WORKSPACE_FORMAT;
    version: typeof WORKSPACE_FORMAT_VERSION;
    id: string;
    name: string;
    /** Renseigné par le stockage. */
    createdAt?: string;
    /** Renseigné par le stockage. */
    updatedAt?: string;
    boards: Board[];
}

export class WorkspaceFormatError extends Error {}

/** Applique `change` à chaque élément du document, sans présumer de sa validité (vérifiée ensuite). */
function mapElements(
    document: Record<string, unknown>,
    change: (element: Record<string, unknown>) => Record<string, unknown>,
): Record<string, unknown> {
    if (!Array.isArray(document.boards)) return document;
    return {
        ...document,
        boards: document.boards.map((board) =>
            isRecord(board) && Array.isArray(board.elements)
                ? { ...board, elements: board.elements.map((element) => (isRecord(element) ? change(element) : element)) }
                : board,
        ),
    };
}

/** Migrations de la version N vers N + 1, appliquées dans l'ordre au chargement. */
const MIGRATIONS: Record<number, (document: Record<string, unknown>) => Record<string, unknown>> = {
    // 1 → 2 : `textColor` devient `color`, la couleur s'appliquant aussi à des éléments sans texte (switch).
    1: (document) =>
        mapElements(document, ({ textColor, ...element }) => (textColor === undefined ? element : { ...element, color: textColor })),
    // 2 → 3 : ajout du type `accordion`, de sa propriété `expanded` et de sa hauteur dépliée `expandedHeight` ;
    // les fichiers existants restent valides.
    // La version change pour qu'une version plus ancienne refuse le fichier au lieu d'ignorer ses accordéons.
    2: (document) => document,
};

export function serializeWorkspace(workspace: Workspace): WorkspaceFile {
    return {
        format: WORKSPACE_FORMAT,
        version: WORKSPACE_FORMAT_VERSION,
        id: workspace.id,
        name: workspace.name,
        boards: workspace.boards.map((board) => ({
            id: board.id,
            name: board.name,
            frameId: board.frameId,
            ...(board.pageHeight !== undefined && { pageHeight: board.pageHeight }),
            elements: board.elements.map((element) => {
                const { id, type, x, y, width, height, label, purpose, expandedHeight } = element;
                return {
                    id,
                    type,
                    x,
                    y,
                    width,
                    height,
                    label,
                    ...(purpose && { purpose }),
                    ...writeProperties(element),
                    ...(expandedHeight !== undefined && { expandedHeight }),
                };
            }),
        })),
    };
}

function fail(message: string): never {
    throw new WorkspaceFormatError(`Fichier de workspace invalide : ${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(record: Record<string, unknown>, key: string, where: string): string {
    const value = record[key];
    if (typeof value !== 'string') fail(`${where}.${key} doit être une chaîne`);
    return value;
}

function readNumber(record: Record<string, unknown>, key: string, where: string): number {
    const value = record[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${where}.${key} doit être un nombre`);
    return value;
}

function readElement(value: unknown, where: string): WireframeElement | null {
    if (!isRecord(value)) fail(`${where} doit être un objet`);
    const type = readString(value, 'type', where);
    // Les types d'élément inconnus de cette version sont ignorés plutôt que de bloquer tout le fichier.
    if (!isElementType(type)) {
        console.warn(`[wirecrafter] Type d’élément inconnu ignoré : ${type}`);
        return null;
    }
    return {
        id: readString(value, 'id', where),
        type,
        x: readNumber(value, 'x', where),
        y: readNumber(value, 'y', where),
        width: readNumber(value, 'width', where),
        height: readNumber(value, 'height', where),
        label: readString(value, 'label', where),
        ...readPurpose(value, where),
        ...readProperties(value, where),
        ...readExpandedHeight(value, where),
    };
}

/** Champ optionnel, ajouté sans changer de version : absent des fichiers plus anciens. */
function readPurpose(record: Record<string, unknown>, where: string): Pick<WireframeElement, 'purpose'> {
    if (record.purpose === undefined) return {};
    const purpose = readString(record, 'purpose', where);
    return purpose.trim() ? { purpose } : {};
}

/** Hauteur dépliée d'un accordéon replié : absente dans les autres cas. */
function readExpandedHeight(record: Record<string, unknown>, where: string): Pick<WireframeElement, 'expandedHeight'> {
    if (record.expandedHeight === undefined) return {};
    const expandedHeight = readNumber(record, 'expandedHeight', where);
    if (expandedHeight <= 0) fail(`${where}.expandedHeight doit être positif`);
    return { expandedHeight };
}

/** Propriétés de présentation : écrites seulement quand elles sont définies. */
function writeProperties(element: WireframeElement): ElementProperties {
    return Object.fromEntries(
        ELEMENT_PROPERTY_NAMES.filter((name) => element[name] !== undefined).map((name) => [name, element[name]]),
    );
}

/** Champs optionnels, ajoutés sans changer de version : absents des fichiers plus anciens. */
function readProperties(record: Record<string, unknown>, where: string): ElementProperties {
    const properties: Record<string, unknown> = {};
    for (const name of ELEMENT_PROPERTY_NAMES) {
        const value = record[name];
        if (value === undefined) continue;
        if (!isPropertyValue(name, value)) fail(`${where}.${name} inconnu : ${String(value)}`);
        properties[name] = value;
    }
    return properties as ElementProperties;
}

function readBoard(value: unknown, where: string): Board {
    if (!isRecord(value)) fail(`${where} doit être un objet`);
    const frameId = readString(value, 'frameId', where);
    if (!isFramePresetId(frameId)) fail(`${where}.frameId inconnu : ${frameId}`);
    if (!Array.isArray(value.elements)) fail(`${where}.elements doit être une liste`);
    return {
        id: readString(value, 'id', where),
        name: readString(value, 'name', where),
        frameId,
        ...readPageHeight(value, where),
        elements: value.elements
            .map((element, index) => readElement(element, `${where}.elements[${index}]`))
            .filter((element): element is WireframeElement => element !== null),
    };
}

/** Champ optionnel, ajouté sans changer de version : absent des fichiers plus anciens. */
function readPageHeight(record: Record<string, unknown>, where: string): Pick<Board, 'pageHeight'> {
    if (record.pageHeight === undefined) return {};
    const pageHeight = readNumber(record, 'pageHeight', where);
    if (pageHeight <= 0) fail(`${where}.pageHeight doit être positif`);
    return { pageHeight };
}

export function deserializeWorkspace(data: unknown): Workspace {
    if (!isRecord(data) || (data.format !== WORKSPACE_FORMAT && !LEGACY_WORKSPACE_FORMATS.includes(data.format))) {
        fail('format inconnu');
    }

    let document = data;
    let version = readNumber(document, 'version', 'workspace');
    if (version > WORKSPACE_FORMAT_VERSION) {
        fail(`version ${version} créée par une version plus récente de l’application`);
    }
    while (version < WORKSPACE_FORMAT_VERSION) {
        const migrate = MIGRATIONS[version];
        if (!migrate) fail(`aucune migration depuis la version ${version}`);
        document = migrate(document);
        version++;
    }

    if (!Array.isArray(document.boards) || document.boards.length === 0) fail('le workspace doit contenir un écran');
    return {
        id: readString(document, 'id', 'workspace'),
        name: readString(document, 'name', 'workspace'),
        boards: document.boards.map((board, index) => readBoard(board, `boards[${index}]`)),
    };
}
