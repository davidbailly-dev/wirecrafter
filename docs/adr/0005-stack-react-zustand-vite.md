# 0005. Stack front : React, Zustand et Vite, sans framework

- **Statut** : Accepté
- **Date** : 2026-12-02

## Contexte

Wirecrafter est une application d'une seule page, utilisée en local par une seule personne : un canevas interactif (glisser-déposer, zoom, sélection, annuler/rétablir) et quelques panneaux. Il n'y a ni routage, ni rendu côté serveur, ni référencement à gérer. L'installation doit rester `npm install` puis `npm run dev`.

## Décision

- **TypeScript** en mode strict, pour le front et le serveur.
- **React** pour l'interface.
- **Zustand** pour l'état partagé de l'éditeur (workspace, sélection, historique, vue), avec des stores légers.
- **Vite** comme serveur de dev et outil de build ; il héberge aussi l'API de stockage (voir [ADR 0001](0001-stockage-local-en-fichiers-json.md)).
- **Vitest** pour les tests, **ESLint** pour le lint.
- **Lucide** pour les icônes, seule dépendance d'exécution en dehors de React et Zustand.
- Pas de framework applicatif (Next.js, Remix…), pas de bibliothèque de composants ni de framework CSS : les styles sont écrits à la main.

## Conséquences

- Peu de dépendances : moins de mises à jour à suivre et un démarrage rapide.
- Un seul outil (Vite) sert l'application, l'API et le build.
- Zustand permet de lire et de modifier l'état hors des composants React, ce qui simplifie le canevas et les raccourcis clavier.
- Tout le jeu d'icônes Lucide est inclus (pour la recherche d'icônes), ce qui alourdit le bundle ; c'est acceptable pour une application locale.
- Si Wirecrafter devait un jour être disponible en ligne (question ouverte de la vision), le stockage serait à revoir, mais pas la stack front.

## Alternatives envisagées

- **Next.js** : routage et rendu serveur inutiles ici, et une configuration plus lourde pour une application locale d'une page.
- **Redux Toolkit** : plus de code pour le même résultat ; **Context React seul** : rendus inutiles fréquents sur un canevas interactif.
- **Bibliothèque de canevas (Konva, Fabric…) ou de diagrammes (React Flow)** : les éléments sont des nœuds DOM simples ; une bibliothèque imposerait son modèle et compliquerait le rendu des éléments.
