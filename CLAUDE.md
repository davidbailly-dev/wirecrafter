# Wirecrafter

Éditeur de wireframes basse fidélité (React 19, Zustand, Vite, TypeScript) qui exporte une description Markdown destinée à un agent IA. Tout est local : une API REST, hébergée par le serveur de dev Vite, lit et écrit des fichiers JSON et Markdown.

## Documentation de référence

À consulter selon la tâche, pas systématiquement ; ne pas recopier leur contenu ici.

- `docs/architecture.md` : avant de créer un fichier, de déplacer du code ou d'ajouter un type d'élément (recette dédiée).
- `docs/vision.md` : avant de proposer ou d'ajouter une fonctionnalité.
- `docs/adr/` : seulement l'ADR concerné, quand une modification touche une décision existante (index dans `docs/adr/README.md`).

## Commandes

- `npm run dev` : application + API (l'API n'existe qu'en dev ; le build ne peut pas enregistrer).
- `npm test` (Vitest), `npm run lint`, `npm run typecheck`, `npm run build`.
- Avant de proposer une PR, lancer la même vérification que la CI :
  `npm run lint && npm run typecheck && npm test && npm run build`

## Architecture : règles à respecter

- `src/` est découpé par contexte délimité (`editing`, `export`, `workspaces`, `shared`), puis par couche (`domain`, `application`, `infrastructure`, `ui`). `app/` est la coquille qui assemble les contextes.
- `domain` : fonctions pures sur des objets immuables, sans React, Zustand ni API du navigateur.
- `application` déclare les ports ; `infrastructure` les implémente ; seul `src/compositionRoot.ts` importe l'infrastructure.
- Les dépendances autorisées sont vérifiées par ESLint (`CONTEXT_DEPENDENCIES`, `LAYER_DEPENDENCIES` dans `eslint.config.js`). Un import refusé se corrige dans le code, pas dans les tables, sauf décision d'architecture (et donc ADR).
- `server/` est indépendant de `src/`.

## Formats de fichiers

- Toute modification du modèle enregistré incrémente `WORKSPACE_FORMAT_VERSION` et ajoute une migration dans `src/workspaces/infrastructure/workspaceSerializer.ts`, avec ses tests.
- Toute modification de la structure de l'export incrémente `EXPORT_FORMAT_VERSION` (`src/export/domain/wireframeMarkdown.ts`). L'export doit rester déterministe (ADR 0002).

## Tests

- TDD pour les règles métier : test d'abord, dans un `*.test.ts` à côté du fichier testé.
- Priorité au domaine, à l'export et au stockage.

## Langues

- Identifiants (fonctions, variables, types, fichiers) en anglais.
- Commentaires, documentation, textes de l'interface et messages de commit en français.

## Données

- `workspaces/` et `exports/` sont les données locales de l'utilisateur, ignorées par Git : ne jamais les modifier ni les supprimer sans demande explicite.
- `templates/` est versionné : modèles de démonstration, au format des workspaces.

## Documentation à tenir

- `CHANGELOG.md` : une entrée par changement visible pour l'utilisateur, dans `## [Non publié]` (`Ajouté`, `Modifié`, `Corrigé`, `Supprimé`), nom de la fonctionnalité en gras. Jamais de changement interne. Les releases regroupent plusieurs fonctionnalités.
- `README.md` : écrit au tutoiement pour l'utilisateur final ; à mettre à jour quand l'usage change (concepts, raccourcis, export).
- `docs/architecture.md` : mis à jour dans la PR qui change l'architecture.
- ADR : un ADR accepté n'est jamais réécrit ; un nouvel ADR le remplace. Ne pas inventer d'alternatives « envisagées » : les faire confirmer.
- Skills : `docs-update` pour vérifier la documentation en fin de feature, `stack-update` pour les dépendances.

## Git

- Branches depuis `main` : `feature/*`, `fix/*`, `refactor/*`, `chore/*`, `docs/*`.
- Claude ne commite pas, ne pousse pas et n'ouvre pas de PR : en fin de travail, il propose un message de commit (Conventional Commits, en français). Après le merge, remettre `main` à jour et supprimer la branche locale.
