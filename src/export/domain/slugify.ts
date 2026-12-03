/** "Démo — Back-office" → "demo-back-office". */
export function slugify(value: string, fallback = 'sans-titre'): string {
    const slug = value
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60)
        .replace(/-+$/, '');
    return slug || fallback;
}
