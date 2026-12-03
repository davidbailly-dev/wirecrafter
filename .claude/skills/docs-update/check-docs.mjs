// Vérifie, dans la documentation, les liens relatifs et les chemins de fichiers cités entre backticks,
// et affiche en JSON ceux qui ne mènent plus à rien. Aucune dépendance : Node >= 20.
//
// Usage : node .claude/skills/docs-update/check-docs.mjs [dossier racine, par défaut le dossier courant]
// Code de sortie : 0 si tout est valide, 1 si un lien ou un chemin est cassé.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? '.');

/** Dossiers créés à l'exécution (données locales, build) : cités dans la doc sans exister forcément. */
const RUNTIME_DIRECTORIES = new Set(['workspaces', 'exports', 'node_modules', 'dist', 'coverage']);

/** Dossiers ignorés quand on recense les chemins du dépôt. */
const SKIPPED_DIRECTORIES = new Set(['.git', ...RUNTIME_DIRECTORIES]);

/**
 * Tous les fichiers et dossiers du dépôt, relatifs à la racine (les dossiers finissent par `/`).
 * Sert à reconnaître les chemins abrégés : `application/boardStore.ts` pour `src/editing/application/boardStore.ts`.
 */
function repositoryPaths() {
    const paths = [];
    const walk = (directory) => {
        for (const entry of readdirSync(path.join(root, directory), { withFileTypes: true })) {
            if (SKIPPED_DIRECTORIES.has(entry.name)) continue;
            const relative = path.posix.join(directory, entry.name);
            if (entry.isDirectory()) {
                paths.push(`${relative}/`);
                walk(relative);
            } else {
                paths.push(relative);
            }
        }
    };
    walk('.');
    return paths.map((entry) => entry.replace(/^\.\//, ''));
}

function documentationFiles() {
    const files = ['README.md', 'CHANGELOG.md'].filter((file) => existsSync(path.join(root, file)));
    const docs = path.join(root, 'docs');
    if (existsSync(docs)) {
        for (const entry of readdirSync(docs, { recursive: true, withFileTypes: true })) {
            if (entry.isFile() && entry.name.endsWith('.md')) {
                files.push(path.relative(root, path.join(entry.parentPath, entry.name)));
            }
        }
    }
    return files.sort();
}

function isExternal(target) {
    return /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('#') || target.startsWith('//');
}

/**
 * Un chemin de fichier plausible : avec un `/`, une extension ou un `/` final, sans espace, sans motif (`*`, `<id>`)
 * ni route d'API (`/api/…`, `:id`). Les identifiants comme `wirecrafter/workspace` ne sont pas des chemins.
 */
function looksLikeFilePath(text) {
    if (!text.includes('/') || /[\s*<>{}$:|]/.test(text) || text.startsWith('/')) return false;
    return text.endsWith('/') || /\.[a-z0-9]+$/i.test(text);
}

function pathExists(file, citedPath, knownPaths) {
    const normalized = citedPath.replace(/^\.\//, '');
    if (RUNTIME_DIRECTORIES.has(normalized.split('/')[0])) return true;
    const documentDirectory = path.dirname(path.join(root, file));
    if (existsSync(path.resolve(documentDirectory, citedPath)) || existsSync(path.resolve(root, citedPath))) return true;
    return knownPaths.some((known) => known.endsWith(`/${normalized}`));
}

const brokenLinks = [];
const missingPaths = [];
const files = documentationFiles();
const knownPaths = repositoryPaths();

for (const file of files) {
    const lines = readFileSync(path.join(root, file), 'utf8').split('\n');
    let inCodeBlock = false;

    lines.forEach((line, index) => {
        // Les blocs de code (commandes, diagrammes, exemples d'export) ne sont pas vérifiés.
        if (line.trimStart().startsWith('```')) {
            inCodeBlock = !inCodeBlock;
            return;
        }
        if (inCodeBlock) return;
        const lineNumber = index + 1;

        const targets = [
            ...[...line.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map((match) => match[1]),
            ...[...line.matchAll(/\b(?:src|href)="([^"]+)"/g)].map((match) => match[1]),
        ];
        for (const target of targets) {
            if (isExternal(target)) continue;
            const targetPath = decodeURI(target.split('#')[0]);
            if (!existsSync(path.resolve(path.dirname(path.join(root, file)), targetPath))) {
                brokenLinks.push({ file, line: lineNumber, target });
            }
        }

        // Le texte des liens est retiré pour ne pas vérifier deux fois `[`chemin`](chemin)`.
        const withoutLinks = line.replace(/\]\([^)]*\)/g, ']');
        for (const [, cited] of withoutLinks.matchAll(/`([^`]+)`/g)) {
            if (looksLikeFilePath(cited) && !pathExists(file, cited, knownPaths)) {
                missingPaths.push({ file, line: lineNumber, path: cited });
            }
        }
    });
}

console.log(JSON.stringify({ checkedFiles: files, brokenLinks, missingPaths }, null, 4));
process.exit(brokenLinks.length > 0 || missingPaths.length > 0 ? 1 : 0);
