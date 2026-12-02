import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { workspaceApiPlugin } from './server/workspaceApiPlugin.ts';

export default defineConfig({
    plugins: [react(), workspaceApiPlugin()],
    server: {
        watch: {
            // Saved workspaces and exports are data, not source code.
            ignored: ['**/workspaces/**', '**/exports/**'],
        },
    },
    build: {
        // The whole Lucide set is bundled on purpose (icon search); fine for a local app.
        chunkSizeWarningLimit: 1500,
    },
});
