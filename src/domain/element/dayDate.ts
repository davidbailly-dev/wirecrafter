/** Date du jour au format français JJ/MM/AAAA, sans heure (composant « Date »). */

export const DATE_PLACEHOLDER = 'JJ/MM/AAAA';

export interface DayDate {
    day: number;
    /** 1 à 12. */
    month: number;
    year: number;
}

const DATE_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;

/** Nombre de jours du mois (1 à 12), années bissextiles comprises. */
export function daysInMonth(month: number, year: number): number {
    // Le jour 0 du mois suivant est le dernier jour du mois (années bissextiles comprises).
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** La date si le libellé est une date réelle au format JJ/MM/AAAA, sinon `null` (ex. : placeholder). */
export function parseDayDate(label: string): DayDate | null {
    const match = DATE_PATTERN.exec(label.trim());
    if (!match) return null;
    const [day, month, year] = match.slice(1).map(Number);
    if (month < 1 || month > 12 || day < 1 || day > daysInMonth(month, year)) return null;
    return { day, month, year };
}
