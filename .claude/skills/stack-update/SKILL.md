---
name: stack-update
description: Vérifie si des mises à jour de la stack de Wirecrafter sont disponibles (dépendances npm, Node.js, npm, actions GitHub de la CI) et propose de les appliquer. À utiliser quand l'utilisateur demande de vérifier ou de mettre à jour les dépendances, Node, npm ou la stack du projet.
allowed-tools: Bash(npm outdated:*), Bash(npm view:*), Bash(npm --version), Bash(node --version), Bash(node .claude/skills/stack-update/node-releases.mjs), Bash(gh api repos/*/releases/latest:*)
---

# Mise à jour de la stack

Vérifie d'abord, présente un rapport, **demande** ce qu'il faut mettre à jour, puis applique uniquement ce qui a été choisi. Ne modifie rien avant d'avoir la réponse.

## 1. Vérifier (lecture seule)

Lance ces vérifications en parallèle quand c'est possible.

### Dépendances npm

```bash
npm outdated --json
```

Un code de sortie 1 signifie qu'il y a des mises à jour : ce n'est pas une erreur. Pour chaque paquet :
- `current` : version installée ;
- `wanted` : dernière version autorisée par la plage du `package.json` (`^` = mineures, `~` = patchs) ;
- `latest` : dernière version publiée.

Si `node_modules` est absent ou désynchronisé (`current` vide), le signaler et proposer `npm ci` avant de conclure.

### Node.js

```bash
node .claude/skills/stack-update/node-releases.mjs
```

Le script donne la version en cours (`current`), la dernière de la même majeure (`latestSameMajor`), si cette majeure est une LTS (`currentMajorIsLts`), la dernière LTS (`latestLts`) et la dernière version stable (`latest`).

Compare aussi avec la version de Node utilisée par la CI : `node-version` dans `.github/workflows/ci.yml`. C'est la seule référence de version de Node dans le projet (pas de `.nvmrc` ni de champ `engines`).

Pour une nouvelle majeure, recommander une version **LTS** paire, jamais une version impaire (« Current », sans support long).

### npm

```bash
npm --version
npm view npm version
```

### Actions GitHub de la CI

Pour chaque ligne `uses: <owner>/<repo>@vN` des fichiers `.github/workflows/*.yml` :

```bash
gh api repos/<owner>/<repo>/releases/latest --jq .tag_name
```

Comparer la majeure du tag avec celle utilisée. Si `gh` est absent ou non authentifié, le signaler et passer à la suite.

### Cohérence

- `@types/node` doit avoir la **même majeure** que le Node de la CI : un écart (dans un sens ou dans l'autre) est à signaler, et à corriger avec toute montée de version de Node.
- Paquets à faire évoluer **ensemble** :
    - `react`, `react-dom`, `@types/react`, `@types/react-dom` ;
    - `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh` ;
    - `vite`, `@vitejs/plugin-react`, `vitest` ;
    - `typescript` et `typescript-eslint` (vérifier que `typescript-eslint` supporte la nouvelle majeure de TypeScript : `npm view typescript-eslint peerDependencies`).

Pour une majeure, vérifier les `peerDependencies` des paquets liés avec `npm view <paquet>@latest peerDependencies` avant de la proposer.

## 2. Présenter le rapport

S'il n'y a aucune mise à jour : le dire en une ligne et s'arrêter.

Sinon, un tableau par catégorie (npm, Node, npm CLI, actions CI) avec `actuelle → disponible`, en séparant :

- **Patch / mineure** : dans la plage du `package.json`, faible risque.
- **Majeure** : changements cassants possibles. Pour chacune, donner le lien vers les notes de version (page des releases GitHub du dépôt, trouvé avec `npm view <paquet> repository.url`) et résumer les points cassants qui concernent ce projet si tu les connais. Signaler une incompatibilité de `peerDependencies` qui bloquerait la mise à jour.

Rappel : `typescript` est épinglé en `~` ; ses mineures (6.0 → 6.1) n'arrivent donc pas avec `npm update` et sont à traiter comme une montée explicite.

## 3. Proposer la mise à jour

Utilise `AskUserQuestion` en **choix multiple**, avec une option par lot proposé, par exemple :

- « Patchs et mineures » (tout ce qui est dans les plages) ;
- une option par groupe majeur (« TypeScript 7 », « Vite 9 + Vitest 6 »…) ;
- « Node 26 LTS (CI + @types/node) » ;
- « Actions CI » ;
- « npm 12 ».

Ne propose que les lots qui ont réellement une mise à jour. Si l'utilisateur ne choisit rien, s'arrêter.

## 4. Appliquer ce qui a été choisi

### Branche

Ne jamais travailler sur `main`. Si la branche courante est `main` :

```bash
git switch main && git pull && git switch -c chore/stack-update-AAAA-MM-JJ
```

(avec la date du jour). Si l'utilisateur est déjà sur une autre branche, lui demander s'il veut y rester.

### Par lot

- **Patchs et mineures** : `npm update` (respecte les plages et met à jour `package-lock.json`).
- **Majeure npm** : `npm install <paquet>@latest …` pour tout le groupe d'un coup (avec `-D` pour les devDependencies, pour qu'elles restent dans `devDependencies`), puis lire les notes de version et adapter le code ou la configuration si nécessaire (`vite.config.ts`, `eslint.config.js`, `tsconfig*.json`…).
- **Node** : modifier `node-version` dans `.github/workflows/ci.yml` et installer `@types/node` de la même majeure (`npm install -D @types/node@^<majeure>`). Ne pas installer Node sur la machine soi-même : indiquer à l'utilisateur la commande à lancer avec son gestionnaire (nvm, fnm, paquet système…).
- **Actions CI** : remplacer les tags `@vN` dans `.github/workflows/*.yml`.
- **npm** : ne pas lancer `npm install -g npm@latest` soi-même (installation globale sur le système). Donner la commande à l'utilisateur, à taper avec le préfixe `! `.

### Contrôle après chaque lot

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

En cas d'échec :
1. corriger si la cause est claire et la correction limitée ;
2. sinon, annuler ce lot (`git checkout -- <fichiers modifiés> && npm ci`), le signaler avec l'erreur, et continuer avec les lots suivants.

## 5. Conclure

- Résumé : ce qui a été mis à jour (`avant → après`), ce qui a été écarté ou annulé, et pourquoi.
- `CHANGELOG.md` : ajouter une entrée dans `## [Non publié]` **uniquement** si cela touche l'utilisateur final (ex. la version de Node requise change ; dans ce cas, mettre aussi à jour la ligne « Prérequis » du `README.md`). Les montées de dépendances internes n'y figurent pas.
- Proposer un message de commit au format Conventional Commits, en français, par exemple `chore: mettre à jour les dépendances` ou `chore: passer la CI à Node 26`.
- **Ne pas commiter, ne pas pousser, ne pas ouvrir de PR** : l'utilisateur s'en charge.
