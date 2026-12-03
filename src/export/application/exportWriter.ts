import type { ExportFile } from '../domain/wireframeMarkdown';

/** Port : l'endroit où les exports sont écrits est décidé par la couche infrastructure. */
export interface ExportWriter {
    /** Renvoie le chemin du fichier écrit, relatif au projet. */
    write: (file: ExportFile) => Promise<string>;
}
