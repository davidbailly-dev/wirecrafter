import { Check, Copy, FileText, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ExportFile } from '../../application/export/wireframeMarkdown';
import { useExportDialog } from './exportDialogStore';

const COPIED_FEEDBACK_MS = 2000;

type CopyState = 'idle' | 'copied' | 'failed';

/** Affiche l'emplacement de l'export, un aperçu et un bouton de copie (pour le coller dans un prompt). */
export function ExportDialog() {
    const file = useExportDialog((state) => state.file);
    const subject = useExportDialog((state) => state.subject);
    const status = useExportDialog((state) => state.status);
    const path = useExportDialog((state) => state.path);
    const errorMessage = useExportDialog((state) => state.errorMessage);
    // Retour de copie rattaché au fichier copié : un nouvel export repart de « idle ».
    const [copyFeedback, setCopyFeedback] = useState<{ file: ExportFile; state: CopyState } | null>(null);
    const copyState: CopyState = copyFeedback !== null && copyFeedback.file === file ? copyFeedback.state : 'idle';

    useEffect(() => {
        if (!file) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') useExportDialog.getState().close();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [file]);

    if (!file) return null;

    const handleCopy = async () => {
        const copiedFile = file;
        try {
            await navigator.clipboard.writeText(copiedFile.content);
            setCopyFeedback({ file: copiedFile, state: 'copied' });
            setTimeout(
                () => setCopyFeedback((current) => (current?.file === copiedFile ? null : current)),
                COPIED_FEEDBACK_MS,
            );
        } catch {
            setCopyFeedback({ file: copiedFile, state: 'failed' });
        }
    };

    return (
        <div className="dialog-backdrop" onPointerDown={() => useExportDialog.getState().close()}>
            <div
                className="dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="export-dialog-title"
                onPointerDown={(event) => event.stopPropagation()}
            >
                <header className="dialog__header">
                    <h2 id="export-dialog-title" className="dialog__title">
                        Export pour une IA
                    </h2>
                    <button type="button" className="dialog__close" title="Fermer (Échap)" onClick={() => useExportDialog.getState().close()}>
                        <X size={16} />
                    </button>
                </header>

                <p className="dialog__text">
                    Description Markdown {subject}, à donner à un agent comme Claude Code.
                </p>

                <div className={`export-status export-status--${status}`}>
                    <FileText size={14} />
                    {status === 'writing' && <span>Écriture de exports/{file.fileName}…</span>}
                    {status === 'written' && (
                        <span>
                            Enregistré dans <code>{path}</code>
                        </span>
                    )}
                    {status === 'error' && <span>Fichier non écrit : {errorMessage}. Le contenu reste copiable.</span>}
                </div>

                <textarea className="dialog__preview" readOnly value={file.content} spellCheck={false} />

                <footer className="dialog__footer">
                    {copyState === 'failed' && <span className="dialog__error">Copie refusée par le navigateur</span>}
                    <button type="button" className="btn" onClick={() => useExportDialog.getState().close()}>
                        Fermer
                    </button>
                    <button type="button" className="btn btn--active" onClick={handleCopy}>
                        {copyState === 'copied' ? <Check size={14} /> : <Copy size={14} />}
                        {copyState === 'copied' ? 'Copié' : 'Copier'}
                    </button>
                </footer>
            </div>
        </div>
    );
}
