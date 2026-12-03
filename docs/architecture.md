# Architecture

Ce document décrit comment Wirecrafter est construit **aujourd'hui** : l'organisation du code, le modèle, la circulation des données et les endroits où intervenir pour une modification courante. Il complète deux autres documents :

- la [vision du produit](vision.md) dit **quoi** et **pour qui** ;
- les [décisions d'architecture (ADR)](adr/README.md) disent **pourquoi**, décision par décision.

Ce document décrit sans justifier : les raisons se trouvent dans les ADR cités. Il se met à jour **dans la pull request qui change l'architecture**.

## Vue d'ensemble

Wirecrafter est une application React d'une seule page. Le serveur de dev Vite la sert et héberge aussi une petite API REST, qui lit et écrit des fichiers dans le dossier du projet ([ADR 0001](adr/0001-stockage-local-en-fichiers-json.md)).

```mermaid
flowchart LR
    subgraph Navigateur
        APP[app : coquille] --> ED[editing : édition]
        APP --> EX[export]
        APP --> WS[workspaces]
        EX --> ED
        WS --> ED
    end
    EX -- "/api/exports" --> API
    WS -- "/api/workspaces, /api/templates" --> API
    subgraph "Serveur de dev Vite"
        API[server/workspaceApiPlugin.ts]
    end
    API --> W[(workspaces/*.json)]
    API --> T[(templates/*.json, lecture seule)]
    API --> E[(exports/*.md)]
```

L'API n'existe qu'avec `npm run dev`. Le front produit par `npm run build` ne peut pas enregistrer.

## Arborescence

| Dossier | Contenu |
|---------|---------|
| `src/app/` | Coquille : `App`, barre d'outils, actions d'export branchées dans les autres contextes (`exportActions.ts`), styles |
| `src/editing/domain/board/` | Workspace, écran (`Board`), formats d'écran (`Frame`) |
| `src/editing/domain/element/` | Élément de wireframe, catalogue des types, propriétés, géométrie, formats de date et de libellé |
| `src/editing/application/` | `boardStore` : workspace ouvert, écran actif, sélection, presse-papiers, historique |
| `src/editing/ui/` | Canevas (`canvas/`), rendu des éléments (`elements/`), inspecteur, palette, navigation entre écrans (`navigator/`), icônes Lucide, raccourcis clavier |
| `src/export/domain/` | Arbre de lecture, génération du Markdown (`wireframeMarkdown.ts`), nom de fichier |
| `src/export/application/` | Port `ExportWriter` |
| `src/export/infrastructure/` | Écriture des exports en HTTP |
| `src/export/ui/` | Fenêtre d'aperçu de l'export |
| `src/workspaces/application/` | `workspaceSession` (liste, ouverture, création, enregistrement), port `WorkspaceRepository` |
| `src/workspaces/infrastructure/` | Dépôt HTTP, sérialiseur des workspaces et migrations |
| `src/workspaces/ui/` | Menu des workspaces |
| `src/shared/domain/`, `src/shared/ui/` | Noyau partagé : identifiants, recherche sans accents, noms uniques ; utilitaires DOM |
| `src/compositionRoot.ts` | Branche les ports sur leurs implémentations |
| `server/` | API du serveur de dev et stockage sur disque |
| `templates/` | Modèles de démonstration, versionnés |
| `CLAUDE.md` | Consignes pour Claude Code : règles du projet et renvois vers cette documentation |
| `.claude/skills/` | Skills Claude Code du projet (mise à jour de la stack, de la documentation) |
| `.github/workflows/` | Intégration continue |

## Contextes délimités et couches

Le code de `src/` est découpé d'abord par **contexte délimité**, puis par **couche** à l'intérieur de chaque contexte ([ADR 0006](adr/0006-decoupage-par-contextes-delimites.md), qui remplace l'[ADR 0004](adr/0004-architecture-en-couches-ddd.md)).

### Contextes

| Contexte | Rôle | Dépend de |
|----------|------|-----------|
| `editing` | Le wireframe tel que l'auteur le dessine : workspace, écrans, éléments, sélection, historique, canevas | `shared` |
| `export` | La description du wireframe pour l'IA, avec son propre modèle (`ReadingNode`) et son vocabulaire (ligne, ligne de flottaison, légende) | `editing`, `shared` |
| `workspaces` | La collection des workspaces et des modèles : liste, ouverture, création, suppression, enregistrement automatique | `editing`, `shared` |
| `shared` | Noyau partagé, sans métier propre | rien |

Le modèle `Workspace` appartient à l'édition : le contexte `workspaces` gère la collection et l'enregistrement, et passe par le store de l'édition pour ouvrir ou renommer un workspace.

**`app/`** est la coquille : elle assemble les interfaces des contextes et branche entre eux les actions qui les traversent (exporter un écran depuis le canevas, exporter le workspace depuis le menu des workspaces). L'édition et les workspaces reçoivent ces actions en propriété, sans dépendre de l'export.

### Couches

Dans chaque contexte :

```mermaid
flowchart TD
    UI[ui] --> APP[application]
    APP --> DOM[domain]
    INFRA[infrastructure] --> APP
    ROOT[compositionRoot.ts] --> INFRA
    UI --> ROOT
```

- **domain** ne dépend d'aucune autre couche ni d'aucun framework (ni React, ni Zustand, ni API du navigateur) : fonctions pures sur des objets immuables.
- **application** utilise le domaine et déclare des **ports** (`WorkspaceRepository`, `ExportWriter`) sans savoir comment ils sont implémentés.
- **infrastructure** implémente ces ports en HTTP.
- **ui** contient les composants React ; c'est la seule couche qui utilise la racine de composition.
- **`src/compositionRoot.ts`** relie les ports à leurs implémentations ; c'est le seul fichier qui importe l'infrastructure. L'interface y récupère la session de workspace et l'`exportWriter`.
- **`server/`** est indépendant de `src/` ; ses fichiers suivent déjà les contextes (`workspaceStorage.ts`, `exportStorage.ts`).

### Vérification

Les dépendances entre contextes et entre couches sont vérifiées par ESLint (`boundaryRules` dans `eslint.config.js`, tables `CONTEXT_DEPENDENCIES` et `LAYER_DEPENDENCIES`) : `npm run lint` refuse un import qui sort des dépendances autorisées. La règle lit le chemin des imports relatifs : un import qui sort d'un contexte ou d'une couche contient le nom du dossier visé.

## Modèle du domaine

- **`Workspace`** (racine d'agrégat) : un nom et une liste ordonnée d'écrans, jamais vide.
- **`Board`** (un écran) : un nom, un format (`frameId`), une liste d'éléments dont l'ordre est l'ordre d'empilement, et une hauteur de page optionnelle pour les pages défilantes.
- **`Frame`** : les formats Desktop (1440 × 1024), Tablette (768 × 1024) et Mobile (375 × 812).
- **`WireframeElement`** : un type, une position et une taille relatives à l'écran, un contenu (`label`), une fonction optionnelle pour l'IA (`purpose`), des propriétés de présentation et, pour un accordéon replié, sa hauteur dépliée (`expandedHeight`).
- **`elementCatalog.ts`** : la définition de chaque type (nom, taille et contenu par défaut, propriétés modifiables, aide affichée dans l'inspecteur).
- **`elementProperties.ts`** : les propriétés de présentation (alignement, couleur, état, défilement…), leurs valeurs et leur valeur par défaut.
- **`geometry.ts`** : grille de 8 px, taille minimale, magnétisme.
- **`export/domain/readingTree.ts`** : l'imbrication et l'ordre de lecture, calculés à partir des positions ([ADR 0003](adr/0003-imbrication-deduite-de-la-geometrie.md)) ; c'est le modèle du contexte d'export.

## État de l'éditeur

L'état vit dans des stores Zustand :

- **`editing/application/boardStore.ts`** : le workspace ouvert, l'écran actif, la sélection, le presse-papiers et l'historique annuler/rétablir (100 états). Chaque action applique une fonction du domaine.
- **`workspaces/application/workspaceSession.ts`** : la liste des workspaces et des modèles, l'ouverture, la création, le renommage, la suppression et l'enregistrement.
- **`editing/ui/canvas/viewportStore.ts`** : zoom et position de la vue.
- **`export/ui/exportDialogStore.ts`** : la fenêtre d'export.

## Flux principaux

### Enregistrement automatique

```mermaid
sequenceDiagram
    participant UI as ui
    participant BS as boardStore
    participant WS as workspaceSession
    participant R as httpWorkspaceRepository
    participant API as API (serveur Vite)
    UI->>BS: action (déplacer, modifier…)
    BS-->>WS: abonnement : le workspace a changé
    WS->>WS: attend 800 ms sans nouvelle modification
    WS->>R: save(workspace)
    R->>API: PUT /api/workspaces/:id
    API->>API: écriture atomique de workspaces/:id.json
```

Les enregistrements passent l'un après l'autre : un état ancien n'écrase jamais un état plus récent. À la fermeture de l'onglet, une dernière sauvegarde part en `keepalive` ; si elle ne peut pas être envoyée (workspace de plus de 64 Kio), la page demande confirmation.

### Export

1. Le bouton d'export d'un écran (canevas) ou du workspace (menu des workspaces) déclenche une action de `app/exportActions.ts`, qui ouvre la fenêtre d'export.
2. La fenêtre d'export appelle `renderWireframeExport(workspace, boardId?)`, qui produit le nom du fichier et son contenu Markdown ([ADR 0002](adr/0002-export-markdown-deterministe.md)).
3. L'`exportWriter` (`export/infrastructure/httpExportWriter.ts`) l'envoie à `PUT /api/exports/:fichier.md`.
4. Le serveur l'écrit dans `exports/` et renvoie son chemin, affiché avec l'aperçu.

## Données sur disque

- **`workspaces/<id>.json`** : un fichier par workspace. Une enveloppe `format: "wirecrafter/workspace"` et `version` (actuellement 3), puis `id`, `name`, `createdAt`, `updatedAt` et `boards`. Le sérialiseur (`src/workspaces/infrastructure/workspaceSerializer.ts`) valide le contenu au chargement et applique les **migrations** d'une version à la suivante ; les types d'élément inconnus sont ignorés. Les workspaces supprimés vont dans `workspaces/.trash/`.
- **`templates/<id>.json`** : même format, en lecture seule.
- **`exports/*.md`** : les exports, avec un en-tête YAML `format: wirecrafter/wireframe-export` et `version`.
- Les dossiers peuvent être changés avec les variables d'environnement `WIRECRAFTER_WORKSPACES_DIR` et `WIRECRAFTER_EXPORTS_DIR`.
- `workspaces/` et `exports/` sont ignorés par Git.

Toute modification du modèle enregistré incrémente `WORKSPACE_FORMAT_VERSION` et ajoute une migration dans le sérialiseur.

## Ajouter un type d'élément

Les fichiers à modifier, d'après l'ajout de l'accordéon :

1. `src/editing/domain/element/WireframeElement.ts` : ajouter le type à `ElementType`.
2. `src/editing/domain/element/elementCatalog.ts` (et son test) : sa définition.
3. `src/editing/domain/element/elementProperties.ts` : seulement s'il a une nouvelle propriété de présentation.
4. `src/export/domain/readingTree.ts` (et son test) : seulement s'il peut contenir d'autres éléments (`PARENT_TYPES`).
5. `src/export/domain/wireframeMarkdown.ts` (et son test) : sa description dans l'export et sa ligne dans `LEGEND`.
6. `src/editing/ui/elements/ElementView.tsx` et `src/app/styles.css` : son rendu.
7. `src/editing/ui/palette/PaletteIcon.tsx` : son icône dans la palette.
8. `src/editing/ui/inspector/Inspector.tsx` : seulement s'il a des réglages particuliers.
9. `README.md` et la section « Non publié » de `CHANGELOG.md`.

Une règle métier propre au type (comme la hauteur d'un accordéon replié) va dans un fichier dédié de `src/editing/domain/element/`, avec ses tests.

## Qualité

- Tests Vitest à côté du code (`*.test.ts`), surtout pour le domaine, l'export et le stockage ; les règles métier s'écrivent en TDD.
- Vérifications à lancer avant une pull request, les mêmes que la CI (`.github/workflows/ci.yml`, Node 24) :

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

- Les dépendances se mettent à jour avec le skill `stack-update`.
- La documentation (vision, architecture, ADR, README, CHANGELOG) se vérifie et se met à jour avec le skill `docs-update`.
