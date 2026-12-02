import { create } from 'zustand';
import type { Position } from '../../domain/element/WireframeElement';

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 4;
const FIT_PADDING = 48;

interface ViewportState {
    zoom: number;
    panX: number;
    panY: number;
    viewportWidth: number;
    viewportHeight: number;
    isPanMode: boolean;
    showGrid: boolean;

    setViewportSize: (width: number, height: number) => void;
    setPan: (x: number, y: number) => void;
    panBy: (dx: number, dy: number) => void;
    /** Zoome d'un facteur donné, en gardant fixe le point du viewport indiqué. */
    zoomAt: (factor: number, viewportX: number, viewportY: number) => void;
    zoomBy: (factor: number) => void;
    zoomTo: (zoom: number) => void;
    /** Fait tenir la largeur de contenu donnée (à partir de x = 0 sur le stage) dans le viewport, en montrant le haut du stage. */
    fitContent: (contentWidth: number) => void;
    /**
     * Déplace la vue, sans changer le zoom, pour montrer une zone du stage : centrée horizontalement
     * si elle tient, alignée à gauche sinon, et son haut en haut de la vue.
     */
    revealArea: (x: number, y: number, width: number) => void;
    /** Zoome (sans dépasser 100 %) pour que la zone du stage tienne dans le viewport, et la centre. */
    focusArea: (x: number, y: number, width: number, height: number) => void;
    setPanMode: (isPanMode: boolean) => void;
    toggleGrid: () => void;
    /** Centre de la zone visible, en coordonnées de l'écran. */
    getVisibleCenter: () => Position;
}

function clampZoom(zoom: number): number {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export const useViewport = create<ViewportState>()((set, get) => ({
    zoom: 1,
    panX: 0,
    panY: 0,
    viewportWidth: 0,
    viewportHeight: 0,
    isPanMode: false,
    showGrid: true,

    setViewportSize: (width, height) => set({ viewportWidth: width, viewportHeight: height }),

    setPan: (x, y) => set({ panX: x, panY: y }),

    panBy: (dx, dy) => set((state) => ({ panX: state.panX + dx, panY: state.panY + dy })),

    zoomAt: (factor, viewportX, viewportY) => {
        const { zoom, panX, panY } = get();
        const nextZoom = clampZoom(zoom * factor);
        const worldX = (viewportX - panX) / zoom;
        const worldY = (viewportY - panY) / zoom;
        set({ zoom: nextZoom, panX: viewportX - worldX * nextZoom, panY: viewportY - worldY * nextZoom });
    },

    zoomBy: (factor) => {
        const { viewportWidth, viewportHeight, zoomAt } = get();
        zoomAt(factor, viewportWidth / 2, viewportHeight / 2);
    },

    zoomTo: (zoom) => get().zoomBy(zoom / get().zoom),

    fitContent: (contentWidth) => {
        const { viewportWidth } = get();
        const zoom = clampZoom(Math.min(1, (viewportWidth - FIT_PADDING * 2) / contentWidth));
        set({ zoom, panX: (viewportWidth - contentWidth * zoom) / 2, panY: FIT_PADDING });
    },

    revealArea: (x, y, width) => {
        const { viewportWidth, zoom } = get();
        const fits = width * zoom <= viewportWidth - FIT_PADDING * 2;
        set({
            panX: fits ? viewportWidth / 2 - (x + width / 2) * zoom : FIT_PADDING - x * zoom,
            panY: FIT_PADDING - y * zoom,
        });
    },

    focusArea: (x, y, width, height) => {
        const { viewportWidth, viewportHeight } = get();
        const zoom = clampZoom(
            Math.min(1, (viewportWidth - FIT_PADDING * 2) / width, (viewportHeight - FIT_PADDING * 2) / height),
        );
        set({
            zoom,
            panX: viewportWidth / 2 - (x + width / 2) * zoom,
            panY: viewportHeight / 2 - (y + height / 2) * zoom,
        });
    },

    setPanMode: (isPanMode) => set({ isPanMode }),

    toggleGrid: () => set((state) => ({ showGrid: !state.showGrid })),

    getVisibleCenter: () => {
        const { zoom, panX, panY, viewportWidth, viewportHeight } = get();
        return {
            x: (viewportWidth / 2 - panX) / zoom,
            y: (viewportHeight / 2 - panY) / zoom,
        };
    },
}));

// Une mise à jour à chaud du module créerait une seconde instance du store, alors que les écouteurs
// de longue durée (raccourcis clavier) gardent l'ancienne. On recharge la page à la place.
if (import.meta.hot) {
    import.meta.hot.accept(() => window.location.reload());
}
