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
        UI[ui : composants React] --> APP[application : stores et cas d'usage]
        APP --> DOM[domain : modèle métier]
        APP --> INFRA[infrastructure : dépôts HTTP]
    end
    INFRA -- "/api (JSON)" --> API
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
| `src/domain/board/` | Workspace, écran (`Board`), formats d'écran (`Frame`), arbre de lecture |
| `src/domain/element/` | Élément de wireframe, catalogue des types, propriétés, géométrie, formats de date et de libellé |
| `src/domain/shared/` | Utilitaires métier : identifiants, slug, recherche sans accents, noms uniques |
| `src/application/` | Stores de l'éditeur (`boardStore`, `workspaceSession`), ports (`workspaceRepository`, `export/exportWriter`) |
| `src/application/export/` | Génération de l'export Markdown (`wireframeMarkdown.ts`) |
| `src/infrastructure/` | Implémentations HTTP des ports, sérialiseur des workspaces et migrations |
| `src/ui/canvas/` | Canevas : disposition des écrans, glisser-déposer, vue (zoom, déplacement) |
| `src/ui/elements/` | Rendu des éléments de wireframe |
| `src/ui/inspector/` | Inspecteur : contenu, fonction et propriétés de l'élément sélectionné |
| `src/ui/palette/` | Palette des éléments à poser |
| `src/ui/toolbar/` | Barre d'outils, menu des workspaces, navigation entre écrans |
| `src/ui/export/` | Fenêtre d'aperçu de l'export |
| `src/ui/icons/`, `src/ui/shared/` | Bibliothèque d'icônes Lucide, raccourcis clavier, utilitaires DOM |
| `server/` | API du serveur de dev et stockage sur disque |
| `templates/` | Modèles de démonstration, versionnés |
| `.claude/skills/` | Skills Claude Code du projet (mise à jour de la stack) |
| `.github/workflows/` | Intégration continue |

## Couches

Le code de `src/` suit une architecture en couches ([ADR 0004](adr/0004-architecture-en-couches-ddd.md)) :

```mermaid
flowchart TD
    UI[ui] --> APP[application]
    APP --> DOM[domain]
    INFRA[infrastructure] --> APP
    ROOT[compositionRoot.ts] --> INFRA
    UI --> ROOT
```

- **domain** ne dépend de rien d'autre (ni React, ni Zustand, ni API du navigateur) : fonctions pures sur des objets immuables.
- **application** utilise le domaine et déclare des **ports** (`WorkspaceRepository`, `ExportWriter`) sans savoir comment ils sont implémentés.
- **infrastructure** implémente ces ports en HTTP.
- **`src/compositionRoot.ts`** relie les ports à leurs implémentations ; c'est le seul fichier qui importe l'infrastructure. L'interface y récupère la session de workspace et l'`exportWriter`.
- **`server/`** est indépendant de `src/`.

Aucun outil ne vérifie cette règle : elle se contrôle à la relecture.

## Modèle du domaine

- **`Workspace`** (racine d'agrégat) : un nom et une liste ordonnée d'écrans, jamais vide.
- **`Board`** (un écran) : un nom, un format (`frameId`), une liste d'éléments dont l'ordre est l'ordre d'empilement, et une hauteur de page optionnelle pour les pages défilantes.
- **`Frame`** : les formats Desktop (1440 × 1024), Tablette (768 × 1024) et Mobile (375 × 812).
- **`WireframeElement`** : un type, une position et une taille relatives à l'écran, un contenu (`label`), une fonction optionnelle pour l'IA (`purpose`) et des propriétés de présentation.
- **`elementCatalog.ts`** : la définition de chaque type (nom, taille et contenu par défaut, propriétés modifiables, aide affichée dans l'inspecteur).
- **`elementProperties.ts`** : les propriétés de présentation (alignement, couleur, état, défilement…), leurs valeurs et leur valeur par défaut.
- **`geometry.ts`** : grille de 8 px, taille minimale, magnétisme.
- **`readingTree.ts`** : l'imbrication et l'ordre de lecture, calculés à partir des positions ([ADR 0003](adr/0003-imbrication-deduite-de-la-geometrie.md)).

## État de l'éditeur

L'état vit dans des stores Zustand :

- **`application/boardStore.ts`** : le workspace ouvert, l'écran actif, la sélection, le presse-papiers et l'historique annuler/rétablir (100 états). Chaque action applique une fonction du domaine.
- **`application/workspaceSession.ts`** : la liste des workspaces et des modèles, l'ouverture, la création, le renommage, la suppression et l'enregistrement.
- **`ui/canvas/viewportStore.ts`** : zoom et position de la vue.
- **`ui/export/exportDialogStore.ts`** : la fenêtre d'export.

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

1. La fenêtre d'export appelle `renderWireframeExport(workspace, boardId?)`, qui produit le nom du fichier et son contenu Markdown ([ADR 0002](adr/0002-export-markdown-deterministe.md)).
2. L'`exportWriter` (`infrastructure/httpExportWriter.ts`) l'envoie à `PUT /api/exports/:fichier.md`.
3. Le serveur l'écrit dans `exports/` et renvoie son chemin, affiché avec l'aperçu.

## Données sur disque

- **`workspaces/<id>.json`** : un fichier par workspace. Une enveloppe `format: "wirecrafter/workspace"` et `version` (actuellement 2), puis `id`, `name`, `createdAt`, `updatedAt` et `boards`. Le sérialiseur (`infrastructure/workspaceSerializer.ts`) valide le contenu au chargement et applique les **migrations** d'une version à la suivante ; les types d'élément inconnus sont ignorés. Les workspaces supprimés vont dans `workspaces/.trash/`.
- **`templates/<id>.json`** : même format, en lecture seule.
- **`exports/*.md`** : les exports, avec un en-tête YAML `format: wirecrafter/wireframe-export` et `version`.
- Les dossiers peuvent être changés avec les variables d'environnement `WIRECRAFTER_WORKSPACES_DIR` et `WIRECRAFTER_EXPORTS_DIR`.
- `workspaces/` et `exports/` sont ignorés par Git.

Toute modification du modèle enregistré incrémente `WORKSPACE_FORMAT_VERSION` et ajoute une migration dans le sérialiseur.

## Ajouter un type d'élément

Les fichiers à modifier, d'après l'ajout de l'accordéon :

1. `src/domain/element/WireframeElement.ts` : ajouter le type à `ElementType`.
2. `src/domain/element/elementCatalog.ts` (et son test) : sa définition.
3. `src/domain/element/elementProperties.ts` : seulement s'il a une nouvelle propriété de présentation.
4. `src/domain/board/readingTree.ts` (et son test) : seulement s'il peut contenir d'autres éléments (`PARENT_TYPES`).
5. `src/application/export/wireframeMarkdown.ts` (et son test) : sa description dans l'export et sa ligne dans `LEGEND`.
6. `src/ui/elements/ElementView.tsx` et `src/ui/styles.css` : son rendu.
7. `src/ui/palette/PaletteIcon.tsx` : son icône dans la palette.
8. `src/ui/inspector/Inspector.tsx` : seulement s'il a des réglages particuliers.
9. `README.md` et la section « Non publié » de `CHANGELOG.md`.

Une règle métier propre au type (comme la hauteur d'un accordéon replié) va dans un fichier dédié de `src/domain/element/`, avec ses tests.

## Qualité

- Tests Vitest à côté du code (`*.test.ts`), surtout pour le domaine, l'export et le stockage ; les règles métier s'écrivent en TDD.
- Vérifications à lancer avant une pull request, les mêmes que la CI (`.github/workflows/ci.yml`, Node 24) :

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

- Les dépendances se mettent à jour avec le skill `stack-update`.
- La documentation (vision, architecture, ADR, README, CHANGELOG) se vérifie et se met à jour avec le skill `docs-update`.
