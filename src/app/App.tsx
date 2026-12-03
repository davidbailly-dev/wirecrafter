import { useEffect } from 'react';
import { useWorkspaceSession } from '../compositionRoot';
import { Canvas } from '../editing/ui/canvas/Canvas';
import { ExportDialog } from '../export/ui/ExportDialog';
import { Inspector } from '../editing/ui/inspector/Inspector';
import { Palette } from '../editing/ui/palette/Palette';
import { useKeyboardShortcuts } from '../editing/ui/useKeyboardShortcuts';
import { exportBoard } from './exportActions';
import { Toolbar } from './Toolbar';

export function App() {
    useKeyboardShortcuts();

    useEffect(() => {
        const session = useWorkspaceSession.getState();
        void session.initialize();
        const handleBeforeUnload = (event: BeforeUnloadEvent) => {
            // Modifications impossibles à envoyer : le navigateur demande à l'utilisateur de rester sur la page.
            if (session.flushOnUnload()) event.preventDefault();
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, []);

    return (
        <div className="app">
            <Toolbar />
            <div className="workspace">
                <Palette />
                <Canvas onExportBoard={exportBoard} />
                <Inspector />
            </div>
            <ExportDialog />
        </div>
    );
}
