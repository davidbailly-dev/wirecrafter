# 0003. Imbrication et ordre de lecture déduits de la géométrie

- **Statut** : Accepté
- **Date** : 2026-12-02

## Contexte

L'export doit dire à l'IA quel élément est dans quelle carte ou quelle section, et dans quel ordre lire l'écran. Demander à l'utilisateur de grouper les éléments à la main (calques, groupes, arborescence) ralentit le dessin et produit une structure qui peut contredire ce que l'on voit à l'écran. La vision pose le principe « La structure se dessine, elle ne se déclare pas ».

## Décision

La structure d'un écran est calculée à partir de la position des éléments, dans `src/export/domain/readingTree.ts` :

- un élément **entièrement contenu** dans un conteneur, une carte ou un accordéon devient l'enfant du **plus petit** d'entre eux qui le contient ;
- des éléments frères qui se chevauchent verticalement sur au moins **la moitié de la hauteur du plus haut** forment une **ligne** ;
- chaque niveau est trié dans l'ordre de lecture : de haut en bas, puis de gauche à droite.

Le modèle ne stocke aucune relation parent-enfant : seules les positions et les tailles sont enregistrées.

## Conséquences

- Rien à grouper à la main : déplacer un élément dans une carte suffit à l'y imbriquer.
- La structure exportée correspond toujours à ce que l'on voit.
- Le format des workspaces reste simple (une liste plate d'éléments).
- Un élément qui déborde d'un conteneur, même d'un pixel, n'en fait pas partie : la précision du placement compte, d'où le magnétisme sur la grille.
- Les seuils (contenance stricte, chevauchement de 50 %) sont des heuristiques : un cas ambigu se règle en ajustant la disposition, pas en déclarant une relation.
- Seuls certains types peuvent être parents ; en ajouter un (comme l'accordéon) passe par `readingTree.ts`.

## Alternatives envisagées

- **Groupes ou calques déclarés à la main** (comme dans les outils de design) : plus de contrôle, mais plus lent et source d'incohérences entre le dessin et la structure.
- **Arborescence éditable dans un panneau** : contredit le principe de dessiner la structure plutôt que de la déclarer.
