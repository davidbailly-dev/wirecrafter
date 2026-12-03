# 0006. Découpage par contextes délimités, puis par couches

- **Statut** : Proposé
- **Date** : 2026-12-03
- **Remplace** : [0004](0004-architecture-en-couches-ddd.md)

## Contexte

L'[ADR 0004](0004-architecture-en-couches-ddd.md) découpe `src/` en couches techniques (`domain/`, `application/`, `infrastructure/`, `ui/`). Le métier de Wirecrafter se partage pourtant en plusieurs **contextes délimités**, chacun avec son modèle et son vocabulaire :

- **l'édition** : workspace, écran, élément, empilement, grille, sélection, historique ;
- **l'export** : arbre de lecture (`ReadingNode`), ligne, ligne de flottaison, légende, fonction de l'élément. C'est le cœur du produit (principe « l'export d'abord » de la [vision](../vision.md)) ;
- **les workspaces** : la collection des workspaces et des modèles, leur ouverture et leur enregistrement.

Avec le découpage par couches, chaque contexte était éclaté : l'export avait du code dans les quatre couches, et son modèle était rangé avec celui de l'édition. Rien n'empêchait un contexte de dépendre d'un autre dans le mauvais sens (l'édition ouvrait la fenêtre d'export), et la règle de dépendance entre couches n'était vérifiée qu'à la relecture.

## Décision

Le code de `src/` est découpé d'abord par contexte délimité, puis par couche à l'intérieur de chaque contexte :

- `src/editing/`, `src/export/`, `src/workspaces/` : les trois contextes, chacun avec les couches dont il a besoin (`domain/`, `application/`, `infrastructure/`, `ui/`) ;
- `src/shared/` : un noyau partagé, sans métier propre (identifiants, recherche sans accents, noms uniques, utilitaires DOM) ;
- `src/app/` : la coquille, qui assemble les interfaces des contextes et branche entre eux les actions qui les traversent ;
- `src/compositionRoot.ts` : la racine de composition, seul fichier qui importe l'infrastructure.

L'édition est le contexte amont : l'export et les workspaces dépendent d'elle (relation conformiste), jamais l'inverse, et ne dépendent pas l'un de l'autre. Quand un contexte doit proposer une action d'un autre (exporter un écran depuis le canevas), la coquille la lui passe en propriété.

Dans chaque contexte, les règles de l'ADR 0004 restent en vigueur : domaine en fonctions pures sans framework, ports déclarés par la couche application, stores Zustand dans la couche application, règles métier en TDD.

Les dépendances autorisées entre contextes et entre couches sont décrites dans `eslint.config.js` et vérifiées par `npm run lint` (`no-restricted-imports`).

Le code serveur (`server/`) reste à part et à plat : ses fichiers correspondent déjà aux contextes (`workspaceStorage.ts`, `exportStorage.ts`).

## Conséquences

- Le métier se lit dans l'arborescence : une évolution de l'export, comme un nouveau format, se fait dans `src/export/`.
- Les frontières entre contextes et entre couches sont vérifiées automatiquement, et non plus seulement à la relecture.
- La vérification lit le chemin des imports relatifs : elle suppose que les imports restent relatifs (pas d'alias de chemin).
- Les autres contextes importent directement les modules de l'édition dont ils ont besoin : il n'y a pas d'API publique par contexte. Si cela crée trop de couplage, chaque couche de l'édition pourra exposer un point d'entrée et la règle interdire les imports profonds.
- Ajouter un type d'élément touche toujours l'édition et l'export : chacun garde sa propre vue du type (le catalogue pour l'édition, la description et la légende pour l'export).
- Plus de dossiers, dont certains ne contiennent qu'un fichier (le port `ExportWriter`, l'écriture HTTP des exports).

## Alternatives envisagées

- **Couches d'abord, contextes dans chaque couche** (un dossier `export/` dans la couche domaine) : moins de déplacements, mais les contextes restent éclatés entre les couches.
- **Découpage par contexte pour l'export seul** : deux conventions côte à côte dans le même dossier `src/`.
- **Garder l'organisation de l'ADR 0004** : aucun déplacement, mais des contextes invisibles et des frontières vérifiées par rien.
