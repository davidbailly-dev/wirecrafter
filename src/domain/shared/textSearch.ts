/** Texte comparable dans une recherche : sans majuscules ni accents. */
export function normalizeText(value: string): string {
    return value
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '');
}

/** Chaque mot de la recherche apparaît dans le texte, dans n'importe quel ordre. Une recherche vide correspond à tout. */
export function matchesQuery(text: string, query: string): boolean {
    const haystack = normalizeText(text);
    return normalizeText(query)
        .split(/\s+/)
        .filter(Boolean)
        .every((term) => haystack.includes(term));
}
