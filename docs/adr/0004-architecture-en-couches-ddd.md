# 0004. Architecture en couches inspirée du DDD

- **Statut** : Remplacé par [0006](0006-decoupage-par-contextes-delimites.md)
- **Date** : 2026-12-02

## Contexte

Wirecrafter a un vrai métier à modéliser : workspaces, écrans, éléments, géométrie, arbre de lecture, export. Ces règles doivent être testables sans navigateur ni serveur, et ne pas dépendre de la façon dont les données sont enregistrées (fichiers aujourd'hui, peut-être autre chose demain, voir [ADR 0001](0001-stockage-local-en-fichiers-json.md)).

## Décision

Le code de `src/` est organisé en quatre couches :

- **`domain/`** : le modèle métier (`board/`, `element/`, `shared/`), en fonctions pures, **sans aucune dépendance** externe (ni React, ni Zustand, ni API du navigateur).
- **`application/`** : les cas d'usage et l'état de l'éditeur (`boardStore`, `workspaceSession`, export Markdown), et les **ports** qui décrivent ce dont ils ont besoin (`WorkspaceRepository`, `ExportWriter`).
- **`infrastructure/`** : les implémentations des ports (dépôt et écriture d'export en HTTP, sérialiseur des workspaces).
- **`ui/`** : les composants React, qui s'appuient sur la couche application.

`src/compositionRoot.ts` relie les ports à leurs implémentations ; c'est le seul endroit qui connaît l'infrastructure. Le code serveur (`server/`) est à part et ne dépend pas de `src/`.

Les règles métier sont développées en TDD, avec des tests unitaires à côté du code (`*.test.ts`).

## Conséquences

- Le domaine se teste rapidement, sans DOM ni réseau.
- Changer de stockage revient à écrire une nouvelle implémentation de `WorkspaceRepository` et à la brancher dans `compositionRoot.ts`.
- Les stores Zustand vivent dans `application/` : c'est un compromis assumé, l'état de l'éditeur étant un cas d'usage plus qu'un détail d'interface. Le domaine, lui, n'en dépend pas.
- Plus de fichiers et d'indirections qu'une application React classique ; la règle de dépendance (ui → application → domain, infrastructure → application) doit être respectée à la relecture, car aucun outil ne la vérifie aujourd'hui.

## Alternatives envisagées

- **Organisation par composant React**, logique dans les composants ou des hooks : plus directe au départ, mais mêle règles métier et rendu, et rend le métier difficile à tester.
- **Architecture hexagonale complète** (adaptateurs pour chaque dépendance, y compris l'état) : plus de cérémonie que nécessaire pour un outil de cette taille.
