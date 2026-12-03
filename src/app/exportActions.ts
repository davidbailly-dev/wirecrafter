import { useExportDialog } from '../export/ui/exportDialogStore';

/**
 * Actions d'export branchées par l'application dans les autres contextes : l'édition et les workspaces
 * proposent d'exporter sans dépendre du contexte d'export. Fonctions stables, sans re-rendu des écrans.
 */

export function exportBoard(boardId: string): void {
    useExportDialog.getState().open(boardId);
}

export function exportWorkspace(): void {
    useExportDialog.getState().open();
}
