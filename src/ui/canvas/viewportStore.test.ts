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

    describe('focusArea', () => {
        it('zooms so that the area fits and centers it', () => {
            useViewport.getState().focusArea(2000, 1500, 1440, 1024);
            const zoom = (1000 - 2 * FIT_PADDING) / 1440;
            expect(useViewport.getState().zoom).toBeCloseTo(zoom);
            expect(useViewport.getState().panX).toBeCloseTo(500 - (2000 + 720) * zoom);
            expect(useViewport.getState().panY).toBeCloseTo(400 - (1500 + 512) * zoom);
        });

        it('fits the height when it is the limiting side', () => {
            useViewport.getState().focusArea(0, 0, 375, 812);
            expect(useViewport.getState().zoom).toBeCloseTo((800 - 2 * FIT_PADDING) / 812);
        });

        it('never zooms past 100 %', () => {
            useViewport.getState().focusArea(100, 100, 200, 200);
            expect(useViewport.getState()).toMatchObject({ zoom: 1, panX: 500 - 200, panY: 400 - 200 });
        });
    });
});
