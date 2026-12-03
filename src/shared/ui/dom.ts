export function isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    return (
        target.isContentEditable ||
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
    );
}

/** Une fenêtre modale (comme celle de l'export) est ouverte : les raccourcis globaux n'agissent pas derrière elle. */
export function isModalOpen(): boolean {
    return document.querySelector('[aria-modal="true"]') !== null;
}

/** Retire le focus du champ actif pour que sa modification en cours soit validée avant une autre interaction. */
export function blurActiveElement(): void {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

/**
 * Suit le pointeur depuis un événement pointerdown jusqu'à ce qu'il soit relâché.
 * `onMove` reçoit le déplacement total depuis le début, en coordonnées écran.
 */
export function trackPointer(
    startEvent: { clientX: number; clientY: number },
    onMove: (dx: number, dy: number, event: PointerEvent) => void,
    onEnd?: () => void,
): void {
    const startX = startEvent.clientX;
    const startY = startEvent.clientY;

    const handleMove = (event: PointerEvent) => onMove(event.clientX - startX, event.clientY - startY, event);
    const handleEnd = () => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleEnd);
        window.removeEventListener('pointercancel', handleEnd);
        onEnd?.();
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleEnd);
    window.addEventListener('pointercancel', handleEnd);
}
