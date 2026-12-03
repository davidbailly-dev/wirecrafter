import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Frontières de l'architecture (docs/adr/0006) : chaque contexte délimité ne dépend que des contextes listés,
 * et dans chaque contexte une couche ne dépend que des couches listées. Les imports étant relatifs, un import
 * qui sort d'un contexte ou d'une couche contient forcément le nom du dossier visé.
 */
const CONTEXT_DEPENDENCIES = {
    shared: [],
    editing: ['shared'],
    export: ['shared', 'editing'],
    workspaces: ['shared', 'editing'],
};
const LAYER_DEPENDENCIES = {
    domain: [],
    application: ['domain'],
    infrastructure: ['domain', 'application'],
    ui: ['domain', 'application'],
};
/** Couches qui utilisent la racine de composition, seule à connaître l'infrastructure (avec la coquille `app/`). */
const COMPOSITION_ROOT_LAYERS = ['ui'];
const FRAMEWORKS = ['react', 'react-dom', 'zustand', 'lucide-react'];

const segments = (names) => `(^|/)(${names.join('|')})(/|$)`;
const allowed = (names, none) => (names.length > 0 ? `ne dépend que de : ${names.join(', ')}` : none);

function boundaryRules() {
    const contexts = Object.keys(CONTEXT_DEPENDENCIES);
    const layers = Object.keys(LAYER_DEPENDENCIES);
    const configs = [];
    for (const context of contexts) {
        const otherContexts = [...contexts, 'app'].filter(
            (name) => name !== context && !CONTEXT_DEPENDENCIES[context].includes(name),
        );
        for (const layer of layers) {
            const otherLayers = layers.filter((name) => name !== layer && !LAYER_DEPENDENCIES[layer].includes(name));
            const patterns = [
                {
                    regex: segments(otherLayers),
                    message: `La couche ${layer} ${allowed(LAYER_DEPENDENCIES[layer], 'ne dépend d’aucune autre couche')}.`,
                },
            ];
            if (otherContexts.length > 0) {
                patterns.push({
                    regex: segments(otherContexts),
                    message: `Le contexte ${context} ${allowed(CONTEXT_DEPENDENCIES[context], 'ne dépend d’aucun autre contexte')}.`,
                });
            }
            if (!COMPOSITION_ROOT_LAYERS.includes(layer)) {
                patterns.push({ regex: '(^|/)compositionRoot$', message: 'Seule l’interface utilise la racine de composition.' });
            }
            if (layer === 'domain') {
                patterns.push({ regex: `^${segments(FRAMEWORKS).slice('(^|/)'.length)}`, message: 'Le domaine ne dépend d’aucun framework.' });
            }
            configs.push({
                files: [`src/${context}/${layer}/**`],
                rules: { 'no-restricted-imports': ['error', { patterns }] },
            });
        }
    }
    configs.push({
        files: ['src/app/**'],
        rules: {
            'no-restricted-imports': [
                'error',
                { patterns: [{ regex: segments(['infrastructure']), message: 'Seule la racine de composition connaît l’infrastructure.' }] },
            ],
        },
    });
    return configs;
}

export default defineConfig([
    globalIgnores(['dist', 'workspaces', 'exports', 'templates']),
    {
        files: ['**/*.{ts,tsx}'],
        extends: [js.configs.recommended, tseslint.configs.recommended],
        languageOptions: {
            ecmaVersion: 2022,
        },
        rules: {
            // Préfixe « _ » : variable volontairement ignorée (ex. propriété retirée par déstructuration).
            '@typescript-eslint/no-unused-vars': [
                'error',
                {
                    argsIgnorePattern: '^_',
                    varsIgnorePattern: '^_',
                    caughtErrorsIgnorePattern: '^_',
                    destructuredArrayIgnorePattern: '^_',
                },
            ],
        },
    },
    {
        // Application front : navigateur + règles React.
        files: ['src/**/*.{ts,tsx}'],
        extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
        languageOptions: {
            globals: globals.browser,
        },
    },
    ...boundaryRules(),
    {
        // Plugin Vite et serveur de fichiers : Node.
        files: ['server/**/*.ts', 'vite.config.ts'],
        languageOptions: {
            globals: globals.node,
        },
    },
]);
