export const MONTH_SHORT_NAMES = [
    'Janv.',
    'Févr.',
    'Mars',
    'Avr.',
    'Mai',
    'Juin',
    'Juil.',
    'Août',
    'Sept.',
    'Oct.',
    'Nov.',
    'Déc.',
];

export const MONTH_FULL_NAMES = [
    'Janvier',
    'Février',
    'Mars',
    'Avril',
    'Mai',
    'Juin',
    'Juillet',
    'Août',
    'Septembre',
    'Octobre',
    'Novembre',
    'Décembre',
];

const MONTH_NAMES = [
    'janvier',
    'fevrier',
    'mars',
    'avril',
    'mai',
    'juin',
    'juillet',
    'aout',
    'septembre',
    'octobre',
    'novembre',
    'decembre',
];

export interface MonthYear {
    /** Index du mois à partir de 0, ou `null` quand aucun mois n'est reconnu. */
    month: number | null;
    year: string | null;
}

function normalize(value: string): string {
    return value
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '');
}

/** Lit un libellé libre comme « Mars 2026 », « sept. 2025 » ou « 2024 ». */
export function parseMonthYear(label: string): MonthYear {
    const year = label.match(/\d{4}/)?.[0] ?? null;
    const words = normalize(label).match(/\p{L}+/gu) ?? [];

    let month: number | null = null;
    for (const word of words) {
        const index = MONTH_NAMES.findIndex((name) => name === word || (word.length >= 3 && name.startsWith(word)));
        if (index >= 0) {
            month = index;
            break;
        }
    }

    return { month, year };
}

/** Index du mois après un déplacement de `offset` crans sur une roue des mois qui boucle. */
export function shiftMonth(month: number, offset: number): number {
    return (((month + offset) % 12) + 12) % 12;
}
