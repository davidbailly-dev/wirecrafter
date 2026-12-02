import { beforeEach, describe, expect, it } from 'vitest';
import { useViewport } from './viewportStore';

const FIT_PADDING = 48;

describe('viewportStore', () => {
    beforeEach(() => {
        useViewport.setState({ zoom: 0.5, panX: 0, panY: 0 });
        useViewport.getState().setViewportSize(1000, 800);
    });

    describe('fitContent', () => {
        it('fits the width and shows the top of the stage', () => {
            useViewport.setState({ panY: -500 });
            useViewport.getState().fitContent(1808);
            expect(useViewport.getState()).toMatchObject({ zoom: 0.5, panX: 48, panY: FIT_PADDING });
        });
    });

    describe('revealArea', () => {
        it('centers horizontally an area that fits and shows its top', () => {
            useViewport.getState().revealArea(1000, 2000, 400);
            expect(useViewport.getState()).toMatchObject({ zoom: 0.5, panX: 500 - 1200 * 0.5, panY: FIT_PADDING - 2000 * 0.5 });
        });

        it('aligns on the left an area wider than the viewport', () => {
            useViewport.getState().revealArea(1000, 0, 3000);
            expect(useViewport.getState()).toMatchObject({ panX: FIT_PADDING - 1000 * 0.5, panY: FIT_PADDING });
        });
    });
});
