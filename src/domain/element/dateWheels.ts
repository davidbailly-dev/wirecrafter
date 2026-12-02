import { daysInMonth } from './dayDate';
import type { ElementPropertyValue } from './elementProperties';
import { MONTH_FULL_NAMES, parseMonthYear } from './monthYear';

/**
 * Roues affichées par une roulette de date (propriété `wheels`). Seules les combinaisons valides
 * existent : au moins une roue, et jamais jour + année sans le mois (date sans signification).
 */
export type DateWheels = ElementPropertyValue<'wheels'>;

export type DatePart = 'day' | 'month' | 'year';

/** Ordre d'affichage des roues, de gauche à droite. */
export const DATE_PARTS: readonly DatePart[] = ['day', 'month', 'year'];

const WHEEL_PARTS: Record<DateWheels, readonly DatePart[]> = {
    day: ['day'],
    month: ['month'],
    year: ['year'],
    dayMonth: ['day', 'month'],
    monthYear: ['month', 'year'],
    dayMonthYear: ['day', 'month', 'year'],
};

export function wheelParts(wheels: DateWheels): readonly DatePart[] {
    return WHEEL_PARTS[wheels];
}

/** La combinaison formée par ces roues, ou `null` si elle n'est pas permise. */
export function wheelsOf(parts: readonly DatePart[]): DateWheels | null {
    const wanted = DATE_PARTS.filter((part) => parts.includes(part));
    const entry = Object.entries(WHEEL_PARTS).find(
        ([, candidate]) => candidate.length === wanted.length && candidate.every((part, index) => part === wanted[index]),
    );
    return entry ? (entry[0] as DateWheels) : null;
}

/**
 * Affiche ou masque une roue. `null` en entrée : aucune roue commune (sélection multiple).
 * Renvoie `null` si le résultat n'est pas permis (plus aucune roue, ou jour + année).
 */
export function toggleWheel(wheels: DateWheels | null, part: DatePart): DateWheels | null {
    const parts = wheels ? wheelParts(wheels) : [];
    const next = parts.includes(part) ? parts.filter((current) => current !== part) : [...parts, part];
    return wheelsOf(next);
}

export interface WheelDate {
    day: number;
    /** Index du mois, de 0 à 11. */
    month: number;
    year: number;
}

const DAY_PATTERN = /(?<!\d)\d{1,2}(?!\d)/;

/**
 * Année retenue quand le libellé n'en donne pas. Elle est fixe, et non l'année courante, pour qu'une
 * même maquette s'affiche et s'exporte toujours de la même façon. 2000 est bissextile : « 29 février » reste valide.
 */
export const DEFAULT_WHEEL_YEAR = 2000;

/**
 * Date au centre des roues, lue dans un libellé libre (« 15 Mars 2026 », « Mars 2026 », « 2026 »).
 * Les parties absentes prennent une valeur par défaut : le 1er, janvier, l'année `fallbackYear`.
 */
export function parseWheelDate(label: string, fallbackYear = DEFAULT_WHEEL_YEAR): WheelDate {
    const { month, year } = parseMonthYear(label);
    const resolvedMonth = month ?? 0;
    const resolvedYear = year ? Number(year) : fallbackYear;
    const day = Number(label.match(DAY_PATTERN)?.[0] ?? 1);
    const dayCount = daysInMonth(resolvedMonth + 1, resolvedYear);
    return { day: Math.min(Math.max(day, 1), dayCount), month: resolvedMonth, year: resolvedYear };
}

/** La date telle que l'affichent les roues, ex. « 15 Mars » pour les roues jour + mois. */
export function formatWheelDate(date: WheelDate, wheels: DateWheels): string {
    const values: Record<DatePart, string> = {
        day: String(date.day),
        month: MONTH_FULL_NAMES[date.month],
        year: String(date.year),
    };
    return wheelParts(wheels)
        .map((part) => values[part])
        .join(' ');
}
