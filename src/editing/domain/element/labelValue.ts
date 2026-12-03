/**
 * Ligne « libellé | valeur » : un libellé, suivi d'une valeur affichée alignée à droite
 * (ex. : « Courses | 120,00 € »). Utilisée par l'en-tête d'un accordéon et les lignes d'une liste.
 */
export interface LabelValue {
    label: string;
    /** Absente quand la ligne n'a pas de `|`, ou rien après. */
    value?: string;
}

/** Seul le premier `|` sépare le libellé de la valeur : la valeur peut en contenir d'autres. */
export function parseLabelValue(line: string): LabelValue {
    const separator = line.indexOf('|');
    if (separator < 0) return { label: line.trim() };
    const label = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    return value ? { label, value } : { label };
}
