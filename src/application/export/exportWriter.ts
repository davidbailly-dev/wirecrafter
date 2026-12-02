import type { ExportFile } from './wireframeMarkdown';

/** Port: where exports are written is decided by the infrastructure layer. */
export interface ExportWriter {
    /** Returns the path of the written file, relative to the project. */
    write: (file: ExportFile) => Promise<string>;
}
