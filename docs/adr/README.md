# Décisions d'architecture (ADR)

Ce dossier consigne les décisions qui engagent Wirecrafter : ce qui a été décidé, dans quel contexte, et quelles options ont été écartées. Un ADR (*Architecture Decision Record*) permet de comprendre plus tard pourquoi le projet est construit ainsi, et d'éviter de rouvrir une question déjà tranchée sans élément nouveau.

Pour l'état actuel du code (organisation, modèle, flux de données), voir [`architecture.md`](../architecture.md).

## Quand écrire un ADR

- Un choix **difficile à défaire** : stockage, format d'export, stack, architecture, dépendance structurante.
- La réponse à une **question ouverte** de la [vision du produit](../vision.md).
- L'**abandon** d'une approche ou d'une fonctionnalité envisagée.

Un détail d'implémentation, un choix de nommage ou une correction de bug ne demandent pas d'ADR.

## Écrire un ADR

1. Copier [`0000-modele.md`](0000-modele.md) en `NNNN-titre-en-kebab-case.md`, avec le numéro suivant du tableau ci-dessous (4 chiffres, jamais réutilisé).
2. Remplir les sections, au statut **Proposé**.
3. Ajouter une ligne au tableau ci-dessous.
4. Ouvrir une pull request : l'ADR passe au statut **Accepté** (ou **Rejeté**) quand la décision est prise, au plus tard au merge.

## Statuts

| Statut              | Signification                                                     |
|---------------------|-------------------------------------------------------------------|
| Proposé             | En discussion, pas encore appliqué.                               |
| Accepté             | Décision prise et en vigueur.                                     |
| Rejeté              | Décision écartée ; l'ADR reste pour garder la trace du débat.     |
| Remplacé par NNNN   | Décision remplacée par un ADR plus récent, lié dans le statut.    |
| Obsolète            | Ne s'applique plus (fonctionnalité retirée), sans remplaçant.     |

## Règle d'immuabilité

Un ADR accepté ne se réécrit pas. Pour changer une décision, on écrit un **nouvel ADR** qui explique ce qui a changé, et on passe l'ancien au statut « Remplacé par NNNN ». Seuls le statut et les corrections de forme (fautes, liens) peuvent être modifiés dans un ADR accepté.

## Index

| N°                                                   | Titre                                                        | Statut  | Date       |
|------------------------------------------------------|--------------------------------------------------------------|---------|------------|
| [0001](0001-stockage-local-en-fichiers-json.md)      | Stockage local en fichiers JSON, servi par le serveur Vite   | Accepté | 2026-12-02 |
| [0002](0002-export-markdown-deterministe.md)         | Export Markdown déterministe, écrit dans `exports/`          | Accepté | 2026-12-02 |
| [0003](0003-imbrication-deduite-de-la-geometrie.md)  | Imbrication et ordre de lecture déduits de la géométrie      | Accepté | 2026-12-02 |
| [0004](0004-architecture-en-couches-ddd.md)          | Architecture en couches inspirée du DDD                      | Remplacé par [0006](0006-decoupage-par-contextes-delimites.md) | 2026-12-02 |
| [0005](0005-stack-react-zustand-vite.md)             | Stack front : React, Zustand et Vite, sans framework         | Accepté | 2026-12-02 |
| [0006](0006-decoupage-par-contextes-delimites.md)    | Découpage par contextes délimités, puis par couches          | Proposé | 2026-12-03 |
