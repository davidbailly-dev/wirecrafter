---
name: docs-update
description: Vérifie que la documentation de Wirecrafter (vision, architecture, ADR, README, CHANGELOG) reflète les derniers changements du projet et propose les mises à jour. À utiliser quand l'utilisateur demande de mettre à jour, relire ou vérifier la documentation, la vision produit, l'architecture ou les ADR, en fin de feature ou avant une release.
allowed-tools: Bash(git log:*), Bash(git diff:*), Bash(git show:*), Bash(git status:*), Bash(git branch --show-current), Bash(node .claude/skills/docs-update/check-docs.mjs)
---

# Mise à jour de la documentation

Confronte les changements récents à toute la documentation, présente un rapport, **demande** ce qu'il faut mettre à jour, puis applique uniquement ce qui a été choisi. Ne modifie rien avant d'avoir la réponse.

## Les documents et leur rôle

| Document | Rôle | Lecteur | Évolution |
|----------|------|---------|-----------|
| `docs/vision.md` | Quoi et pour qui : problème, périmètre, ce que l'outil ne fait pas | Contributeurs | Rare, versionné (`> Version X.Y · AAAA-MM-JJ` + « Historique ») |
| `docs/architecture.md` | Comment, aujourd'hui : organisation, modèle, flux, recettes | Contributeurs, agents IA | Suit le code, sans version |
| `docs/adr/` | Pourquoi, décision par décision (règles dans `docs/adr/README.md`) | Contributeurs | Jamais réécrit : un nouvel ADR remplace l'ancien |
| `README.md` | Installer et utiliser l'outil, au tutoiement | Utilisateurs finaux | Suit les fonctionnalités |
| `CHANGELOG.md` | Changements visibles, dans `## [Non publié]` jusqu'à la release | Utilisateurs finaux | Une entrée par changement visible |

Chaque information a **un seul endroit** : l'architecture renvoie aux ADR au lieu de recopier leurs justifications, la vision ne liste pas les fonctionnalités.

## 1. Déterminer la plage à analyser (lecture seule)

```bash
git branch --show-current
git status --short
```

- **Sur une branche de travail** (`feature/*`, `fix/*`, `chore/*`…) : analyser les changements de la branche (`git log --no-merges main..HEAD`, `git diff --stat main...HEAD`) et le travail non commité. La documentation se met alors à jour **dans la même PR** que le code.
- **Sur `main`** : pour chaque document, partir de sa dernière modification :

    ```bash
    git log -1 --format='%h %ad' --date=short -- <document>
    git log --no-merges --format='%h %ad %s' --date=short <ref>..HEAD
    git diff --stat <ref>..HEAD
    ```

    Pour `docs/adr/`, prendre le dernier commit qui touche le dossier.

Lire ensuite le diff des fichiers utiles (`git diff <ref>..HEAD -- <chemins>`) plutôt que tout le diff. Ignorer ce qui ne touche ni le produit ni l'architecture : montées de dépendances, réglages du lint, corrections sans effet visible.

## 2. Vérifier chaque document

### Liens et chemins

```bash
node .claude/skills/docs-update/check-docs.mjs
```

Le script parcourt `README.md`, `CHANGELOG.md` et `docs/**/*.md`, hors blocs de code, et liste en JSON :
- `brokenLinks` : les liens relatifs (`](…)`, `src="…"`) qui ne mènent à aucun fichier ;
- `missingPaths` : les chemins entre backticks (avec un `/` et une extension, ou un `/` final) introuvables dans le dépôt. Les chemins abrégés (`application/boardStore.ts`) sont acceptés s'ils correspondent à la fin d'un chemin réel.

Un code de sortie 1 signifie qu'il y a des problèmes : ce n'est pas une erreur du script. Il ne voit pas les noms de fichiers cités sans dossier (`readingTree.ts`) : vérifier ceux des fichiers renommés ou supprimés dans la plage analysée.

### `CHANGELOG.md`

- Chaque changement **visible pour l'utilisateur** (en général `feat:`, et `fix:` quand le comportement change) a une entrée dans `## [Non publié]`, sous `Ajouté`, `Modifié`, `Corrigé` ou `Supprimé`.
- Style des entrées existantes : nom de la fonctionnalité en gras, puis ce que l'utilisateur peut faire.
- Jamais de changement interne (refactor, tests, dépendances, CI, documentation projet).

### `README.md`

Concepts, usage, raccourcis clavier, prérequis, commandes, section « Exporter pour une IA » : tout doit correspondre au comportement actuel. Écrit au tutoiement, pour l'utilisateur final.

### `docs/adr/`

- Un changement porte-t-il une **décision structurante** sans ADR ? Nouvelle dépendance d'exécution, changement de stockage, de format des fichiers ou de l'export, nouvelle couche ou nouveau port, réponse à une question ouverte de la vision. Si oui, proposer un **nouvel ADR** : copie de `docs/adr/0000-modele.md`, numéro suivant de l'index, ligne ajoutée à l'index de `docs/adr/README.md`.
- Un changement **contredit-il** un ADR accepté ? Ne jamais réécrire l'ADR : proposer un nouvel ADR qui le remplace, et passer le statut de l'ancien à « Remplacé par NNNN ». Seuls le statut et les corrections de forme (liens, chemins, fautes) se modifient dans un ADR accepté.
- Un ADR ne rapporte que ce qui est dans le code ou ce que l'utilisateur a dit. Les alternatives envisagées sont à **faire confirmer** par l'utilisateur, jamais inventées comme si elles avaient été débattues.

### `docs/architecture.md`

- Arborescence : dossiers ajoutés, renommés ou supprimés.
- Contextes délimités et couches (et leurs tables dans `eslint.config.js`), stores, ports et `src/compositionRoot.ts`.
- Flux (enregistrement automatique, export) et leurs valeurs (`AUTOSAVE_DELAY_MS`, limite de l'historique…).
- Données sur disque : `WORKSPACE_FORMAT_VERSION` (`src/workspaces/infrastructure/workspaceSerializer.ts`), `EXPORT_FORMAT_VERSION` (`src/export/domain/wireframeMarkdown.ts`), variables d'environnement.
- Recette « Ajouter un type d'élément » : la confronter au dernier commit qui a ajouté un type.
- Qualité : scripts npm et `.github/workflows/ci.yml`.

Le document décrit sans justifier : une raison nouvelle va dans un ADR, auquel il renvoie.

### `docs/vision.md`

- **Périmètre** : une capacité nouvelle de premier plan (nouveau format d'export, liens entre écrans…) ? Ne pas y ajouter chaque élément de la palette ni chaque raccourci.
- **Questions ouvertes** : un ADR en tranche-t-il une ? Retirer la question et intégrer la décision dans la section concernée, avec un lien vers l'ADR. Un changement en soulève-t-il une nouvelle ?
- **Ce que Wirecrafter ne fait pas** : un changement contredit-il une ligne ? Le signaler comme **écart** et demander s'il faut revoir la vision ou le changement. Ne jamais corriger la vision en silence.
- **Positionnement, Pour qui, Principes, Critères de réussite** : seulement si un changement les remet clairement en cause.

## 3. Présenter le rapport

- S'il n'y a rien à changer : le dire en une ligne, avec la plage analysée (`<ref>..HEAD`), et s'arrêter.
- Sinon, une section par document, dans l'ordre du tableau ci-dessus : « à jour », ou la liste des propositions (texte actuel → texte proposé, et commit ou fichier qui la justifie).
- Les **écarts** (vision ou ADR contredits) sont présentés à part, en premier.
- Si la vision change, indiquer sa nouvelle version :
    - **mineure** (1.0 → 1.1) : périmètre, questions ouvertes, critères de réussite ;
    - **majeure** (1.x → 2.0) : positionnement, cible, principes, « Ce que Wirecrafter ne fait pas ».

## 4. Demander

`AskUserQuestion` en **choix multiple**, une question par document qui a des propositions (4 questions au plus), une option par proposition. Au-delà de 4 propositions pour un document, les regrouper (ex. « Liens et chemins : 6 corrections »). Pour un écart, proposer les deux voies (« Revoir la vision » / « Revoir le changement »).

Si l'utilisateur ne choisit rien, s'arrêter.

## 5. Appliquer ce qui a été choisi

### Branche

- Sur une branche de travail : y rester.
- Sur `main` :

    ```bash
    git switch main && git pull && git switch -c docs/maj-AAAA-MM-JJ
    ```

    (avec la date du jour).

### Ordre

1. **ADR** (les autres documents y renvoient), avec l'index de `docs/adr/README.md`.
2. `docs/architecture.md`.
3. `docs/vision.md` : en plus des sections retenues, mettre à jour l'en-tête `> Version X.Y · AAAA-MM-JJ` (date du jour) et ajouter une ligne **en haut** du tableau « Historique » qui résume les changements en une phrase. Si la vision n'est pas modifiée, ne toucher ni à sa version ni à sa date.
4. `README.md`.
5. `CHANGELOG.md`.

Garder le style de chaque document : phrases courtes, gras pour les notions clés, accents corrects, tableaux alignés.

### Contrôle

```bash
node .claude/skills/docs-update/check-docs.mjs
```

Aucun lien ni chemin cassé ne doit rester.

## 6. Conclure

- Résumé par document : ce qui a été mis à jour, ce qui a été écarté.
- Proposer un message de commit au format Conventional Commits, en français :
    - sur `main` : `docs: mettre à jour la documentation` (ou plus précis, ex. `docs: consigner le choix de l'export JSON (ADR 0006)`) ;
    - sur une branche de travail : les fichiers de documentation rejoignent le commit de la feature.
- **Ne pas commiter, ne pas pousser, ne pas ouvrir de PR** : l'utilisateur s'en charge.
