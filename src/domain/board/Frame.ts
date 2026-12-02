export type FramePresetId = 'desktop' | 'tablet' | 'mobile';

export interface FramePreset {
    id: FramePresetId;
    name: string;
    width: number;
    height: number;
}

export const FRAME_PRESETS: Record<FramePresetId, FramePreset> = {
    desktop: { id: 'desktop', name: 'Desktop', width: 1440, height: 1024 },
    tablet: { id: 'tablet', name: 'Tablette', width: 768, height: 1024 },
    mobile: { id: 'mobile', name: 'Mobile', width: 375, height: 812 },
};

export const FRAME_PRESET_IDS: FramePresetId[] = ['desktop', 'tablet', 'mobile'];
