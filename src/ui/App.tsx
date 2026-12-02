import { useEffect } from 'react';
import { useWorkspaceSession } from '../compositionRoot';
import { Canvas } from './canvas/Canvas';
import { ExportDialog } from './export/ExportDialog';
import { Inspector } from './inspector/Inspector';
import { Palette } from './palette/Palette';
import { useKeyboardShortcuts } from './shared/useKeyboardShortcuts';
import { Toolbar } from './toolbar/Toolbar';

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
                <Canvas />
                <Inspector />
            </div>
            <ExportDialog />
        </div>
    );
}
