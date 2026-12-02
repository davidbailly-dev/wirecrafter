import type { WireframeElement } from './WireframeElement';

/** Visual variants deduced from the size of an element, shared by the canvas and the exports. */

/** Below this height, the month/year picker is shown as a closed field. */
export const DATEPICKER_OPEN_MIN_HEIGHT = 96;

export function isDatepickerOpen(element: WireframeElement): boolean {
    return element.height >= DATEPICKER_OPEN_MIN_HEIGHT;
}

export function isVerticalDivider(element: WireframeElement): boolean {
    return element.height > element.width;
}
