import { create } from 'zustand';
import { useBoardStore } from '../../application/boardStore';
import { renderWireframeExport, type ExportFile } from '../../application/export/wireframeMarkdown';
import { exportWriter } from '../../compositionRoot';

type ExportStatus = 'writing' | 'written' | 'error';

interface ExportDialogState {
    file: ExportFile | null;
    /** Nom de ce qui est exporté (workspace ou écran). */
    subject: string;
    status: ExportStatus;
    path: string | null;
    errorMessage: string | null;
    /** Exporte le workspace courant, ou un seul de ses écrans. */
    open: (boardId?: string) => void;
    close: () => void;
}

export const useExportDialog = create<ExportDialogState>()((set, get) => ({
    file: null,
    subject: '',
    status: 'writing',
    path: null,
    errorMessage: null,

    open: (boardId) => {
        const { workspace } = useBoardStore.getState();
        const file = renderWireframeExport(workspace, boardId);
        const board = workspace.boards.find((candidate) => candidate.id === boardId);
        set({
            file,
            subject: board ? `de l’écran « ${board.name} »` : `du workspace « ${workspace.name} »`,
            status: 'writing',
            path: null,
            errorMessage: null,
        });

        // Le contenu reste disponible pour la copie même si le fichier ne peut pas être écrit.
        exportWriter
            .write(file)
            .then((path) => {
                if (get().file === file) set({ status: 'written', path });
            })
            .catch((error: unknown) => {
                if (get().file === file) set({ status: 'error', errorMessage: error instanceof Error ? error.message : String(error) });
            });
    },

    close: () => set({ file: null }),
}));

// Même raison que pour les autres stores : éviter deux instances après une mise à jour à chaud.
if (import.meta.hot) {
    import.meta.hot.accept(() => window.location.reload());
}
