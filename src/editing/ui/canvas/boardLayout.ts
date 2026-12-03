import { resolvePageHeight, type Board } from '../../domain/board/Board';
import { FRAME_PRESETS, type FramePreset } from '../../domain/board/Frame';

/**
 * Placement des boards sur le canvas, en lignes de quatre (présentation uniquement : seul l'ordre
 * des boards est enregistré).
 */

export const BOARD_GAP = 160;
export const BOARDS_PER_ROW = 4;
/**
 * Écart entre deux lignes : l'en-tête d'un board (au-dessus) et la poignée de page (en dessous)
 * gardent une taille fixe à l'écran, donc grandissent sur le stage quand on dézoome.
 */
export const ROW_GAP = 320;
const GHOST_MAX_WIDTH = 480;

interface Area {
    x: number;
    y: number;
    width: number;
    height: number;
    row: number;
}

export interface BoardSlot extends Area {
    board: Board;
    frame: FramePreset;
}

export type GhostSlot = Area;

export interface BoardRow {
    y: number;
    /** Hauteur de la page la plus haute de la ligne. */
    height: number;
}

export interface BoardLayout {
    slots: BoardSlot[];
    ghost: GhostSlot;
    /** Lignes de haut en bas, celle de l'emplacement fantôme comprise. */
    rows: BoardRow[];
    /** Largeur de la ligne la plus large, emplacement fantôme compris. */
    contentWidth: number;
}

/** Trait indiquant où le board déplacé sera inséré, en coordonnées du stage. */
export interface InsertionMarker {
    x: number;
    y: number;
    height: number;
}

export interface Insertion {
    /** Position finale du board s'il était relâché maintenant. */
    index: number;
    marker: InsertionMarker;
}

export function layoutBoards(boards: Board[]): BoardLayout {
    const rows: BoardRow[] = [];
    let x = 0;
    let y = 0;
    const place = <T extends Omit<Area, 'x' | 'y' | 'row'>>(index: number, area: T): T & Area => {
        const row = Math.floor(index / BOARDS_PER_ROW);
        if (row === rows.length) {
            const previous = rows[rows.length - 1];
            if (previous) y = previous.y + previous.height + ROW_GAP;
            rows.push({ y, height: 0 });
            x = 0;
        }
        rows[row].height = Math.max(rows[row].height, area.height);
        const placed = { ...area, x, y, row };
        x += area.width + BOARD_GAP;
        return placed;
    };

    const slots = boards.map((board, index) => {
        const frame = FRAME_PRESETS[board.frameId];
        // Hauteur choisie par l'auteur (page défilante), jamais déduite des éléments : un élément placé
        // plus bas dépasse du cadre.
        return place(index, { board, frame, width: frame.width, height: resolvePageHeight(board) });
    });

    const lastFrame = slots[slots.length - 1].frame;
    const ghost = place(slots.length, { width: Math.min(lastFrame.width, GHOST_MAX_WIDTH), height: lastFrame.height });
    const contentWidth = Math.max(...[...slots, ghost].map((area) => area.x + area.width));
    return { slots, ghost, rows, contentWidth };
}

export function findSlot(layout: BoardLayout, boardId: string): BoardSlot | undefined {
    return layout.slots.find((slot) => slot.board.id === boardId);
}

/** Distance d'un point à une zone : nulle à l'intérieur. */
function distanceTo(area: Area, x: number, y: number): number {
    const dx = Math.max(area.x - x, 0, x - (area.x + area.width));
    const dy = Math.max(area.y - y, 0, y - (area.y + area.height));
    return Math.hypot(dx, dy);
}

/** Ce qui se trouve sous un point du stage : le board le plus proche, ou l'emplacement fantôme. */
export function slotAt(layout: BoardLayout, stageX: number, stageY: number): BoardSlot | 'ghost' {
    let closest: BoardSlot | 'ghost' = 'ghost';
    let closestDistance = distanceTo(layout.ghost, stageX, stageY);
    for (const slot of layout.slots) {
        const distance = distanceTo(slot, stageX, stageY);
        if (distance < closestDistance) {
            closest = slot;
            closestDistance = distance;
        }
    }
    return closest;
}

/**
 * Où irait un board déplacé dont le centre horizontal est en `centerX` et le haut en `top` :
 * dans la ligne dont le haut est le plus proche, après les autres boards des lignes précédentes
 * et ceux de cette ligne dont le milieu est à sa gauche.
 *
 * La fin d'une ligne et le début de la suivante sont le même point d'insertion : le repère est
 * dessiné du côté où le board atterrira, avant le board suivant s'il ouvre une ligne, après le
 * précédent sinon.
 */
export function insertionAt(layout: BoardLayout, boardId: string, centerX: number, top: number): Insertion {
    let targetRow = 0;
    layout.rows.forEach((row, index) => {
        if (Math.abs(row.y - top) < Math.abs(layout.rows[targetRow].y - top)) targetRow = index;
    });

    // Les autres boards sont dans l'ordre : ceux qui le précèdent en forment le début.
    const others = layout.slots.filter((slot) => slot.board.id !== boardId);
    const index = others.filter(
        (slot) => slot.row < targetRow || (slot.row === targetRow && slot.x + slot.width / 2 < centerX),
    ).length;
    const previous = others[index - 1];
    const next = others[index];
    const startsRow = index % BOARDS_PER_ROW === 0;

    const markerIn = (row: number, x: number): InsertionMarker => ({ x, y: layout.rows[row].y, height: layout.rows[row].height });
    let marker = markerIn(targetRow, -BOARD_GAP / 2);
    if (next && (startsRow || !previous)) marker = markerIn(next.row, next.x - BOARD_GAP / 2);
    else if (previous) marker = markerIn(previous.row, previous.x + previous.width + BOARD_GAP / 2);

    return { index, marker };
}
