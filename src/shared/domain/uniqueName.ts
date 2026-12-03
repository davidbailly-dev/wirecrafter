/** `base`, ou `base 2`, `base 3`… quand le nom est déjà pris. */
export function uniqueName(base: string, existingNames: Iterable<string>): string {
    const names = new Set(existingNames);
    if (!names.has(base)) return base;
    let index = 2;
    while (names.has(`${base} ${index}`)) index++;
    return `${base} ${index}`;
}
