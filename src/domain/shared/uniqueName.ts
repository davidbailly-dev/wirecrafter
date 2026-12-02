/** `base`, or `base 2`, `base 3`… when the name is already taken. */
export function uniqueName(base: string, existingNames: Iterable<string>): string {
    const names = new Set(existingNames);
    if (!names.has(base)) return base;
    let index = 2;
    while (names.has(`${base} ${index}`)) index++;
    return `${base} ${index}`;
}
