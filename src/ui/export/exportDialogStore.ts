import { create } from 'zustand';
import { useBoardStore } from '../../application/boardStore';
import { renderWireframeExport, type ExportFile } from '../../application/export/wireframeMarkdown';
import { exportWriter } from '../../compositionRoot';

type ExportStatus = 'writing' | 'written' | 'error';

interface ExportDialogState {
    file: ExportFile | null;
    /** Name of what is exported (workspace or screen). */
    subject: string;
    status: ExportStatus;
    path: string | null;
    errorMessage: string | null;
    /** Exports the current workspace, or only one of its screens. */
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

        // The content stays available for copy even if the file cannot be written.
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

// Same reason as the other stores: avoid two instances after a hot update.
if (import.meta.hot) {
    import.meta.hot.accept(() => window.location.reload());
}
