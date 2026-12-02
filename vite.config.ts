import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { workspaceApiPlugin } from './server/workspaceApiPlugin.ts';

export default defineConfig({
    plugins: [react(), workspaceApiPlugin()],
    server: {
        watch: {
            // Les workspaces enregistrés et les exports sont des données, pas du code source.
            ignored: ['**/workspaces/**', '**/exports/**'],
        },
    },
    build: {
        // Tout le jeu Lucide est inclus volontairement (recherche d'icônes) ; acceptable pour une application locale.
        chunkSizeWarningLimit: 1500,
    },
});
