# 0001. Stockage local en fichiers JSON, servi par le serveur Vite

- **Statut** : Accepté
- **Date** : 2026-12-02

## Contexte

Wirecrafter fonctionne en local, sans compte ni cloud, et les données doivent appartenir à l'utilisateur dans des formats ouverts et lisibles (voir la [vision](../vision.md)). Le navigateur ne peut pas écrire directement dans le dossier du projet, et le stockage du navigateur (`localStorage`, IndexedDB) enferme les données dans un profil, sans fichier que l'on peut relire, sauvegarder ou versionner. L'installation doit rester `npm install` puis `npm run dev`, sans configuration.

## Décision

- Chaque workspace est un fichier `workspaces/<id>.json`, indenté de 4 espaces, avec un ordre de clés stable et une enveloppe versionnée (`format: "wirecrafter/workspace"`, `version`).
- Une petite API REST (`/api/workspaces`, `/api/templates`, `/api/exports`) est servie par un **plugin du serveur de dev Vite** (`server/workspaceApiPlugin.ts`) : pas de backend séparé, pas de base de données.
- Les écritures sont **atomiques** (fichier temporaire puis renommage) et **sérialisées par workspace**, pour qu'un enregistrement interrompu ou concurrent ne corrompe jamais un fichier.
- La suppression déplace le fichier dans `workspaces/.trash/` au lieu de l'effacer.
- Les modèles de démonstration sont dans `templates/`, en lecture seule et versionnés ; `workspaces/` et `exports/` sont ignorés par Git.
- Le client n'accède au stockage qu'à travers le port `WorkspaceRepository`, implémenté en HTTP par `src/workspaces/infrastructure/httpWorkspaceRepository.ts`.

## Conséquences

- Les données sont des fichiers ordinaires : lisibles, récupérables à la main, faciles à sauvegarder ou à versionner, et leurs diffs restent lisibles.
- Un seul processus à lancer (`npm run dev`) : l'application et l'API démarrent ensemble.
- L'API n'existe **qu'en mode développement** : `npm run build` produit un front statique qui ne peut pas enregistrer. Distribuer Wirecrafter autrement (application en ligne, binaire) demandera un autre serveur ou une autre implémentation du dépôt.
- Le contenu des workspaces n'est validé qu'à l'enveloppe côté serveur ; la validation détaillée est faite par le sérialiseur du client.
- Un changement du format des fichiers impose de continuer à lire les anciens (c'est déjà le cas pour l'ancien format `ui-mocker/workspace`).

## Alternatives envisagées

- **Stockage du navigateur (`localStorage`, IndexedDB)** : aucun serveur nécessaire, mais les données restent prisonnières du navigateur, sans fichier lisible ni versionnable.
- **Backend séparé (Express ou autre) avec base de données (SQLite…)** : plus de pièces à installer et à lancer, et des données moins faciles à lire à la main, pour un outil mono-utilisateur local.
- **File System Access API** : permettrait d'écrire dans un dossier choisi par l'utilisateur, mais n'est pas disponible dans tous les navigateurs et demande une autorisation à chaque session.
