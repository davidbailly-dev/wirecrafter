export function isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    return (
        target.isContentEditable ||
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
    );
}

/** Blurs the focused field so that its pending edit is committed before another interaction. */
export function blurActiveElement(): void {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

/**
 * Follows the pointer from a pointerdown event until it is released.
 * `onMove` receives the total screen-space delta since the start.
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
