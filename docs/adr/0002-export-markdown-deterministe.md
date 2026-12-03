# 0002. Export Markdown déterministe, écrit dans `exports/`

- **Statut** : Accepté
- **Date** : 2026-12-02

## Contexte

La raison d'être de Wirecrafter est l'export : une description de l'écran que l'utilisateur colle dans le prompt d'un agent IA (voir la [vision](../vision.md), principe « L'export d'abord »). Cette description doit être comprise par n'importe quel agent sans outil côté IA, relue et corrigée par un humain, et versionnée avec le code si l'utilisateur le souhaite.

## Décision

- L'export est un fichier **Markdown en français**, généré par `src/application/export/wireframeMarkdown.ts`, pour un écran ou pour tout un workspace.
- Il commence par un en-tête YAML (`format: wirecrafter/wireframe-export`, `version`, workspace, écran, nombre d'écrans), puis un préambule qui explique les conventions de lecture (positions `x,y largeur×hauteur`, indentation, lignes, contenus entre « », fonction entre [ ]).
- Chaque écran est décrit dans **l'ordre de lecture**, avec l'imbrication (voir [ADR 0003](0003-imbrication-deduite-de-la-geometrie.md)), les contenus réels, les positions et la fonction des éléments. Les propriétés à leur valeur par défaut sont omises pour garder l'export concis.
- Une **légende** en fin de fichier explique uniquement les composants utilisés.
- L'export est **déterministe** : un même wireframe produit toujours le même fichier.
- Le fichier est écrit dans `exports/` sous un nom dérivé du workspace et de l'écran (`<workspace>--<écran>.md`) ; un nouvel export de même portée remplace le précédent. Une fenêtre en affiche aussi un aperçu à copier.

## Conséquences

- L'export se colle dans n'importe quel agent, se relit et se corrige à la main, et ses diffs sont lisibles.
- Le déterminisme rend l'export testable et évite des diffs parasites quand rien n'a changé.
- Le format est versionné : une évolution incompatible devra incrémenter `version`.
- Le Markdown est fait pour être lu, pas pour être réimporté : il n'y a pas de retour de l'export vers un workspace. Un format structuré (JSON) reste une question ouverte de la vision.
- `exports/` est régénérable et ignoré par Git ; l'utilisateur copie l'export dans son propre dépôt s'il veut le versionner.

## Alternatives envisagées

- **JSON structuré** : plus facile à traiter par un programme, mais moins lisible pour un humain et moins naturel dans un prompt.
- **Capture d'image envoyée à un modèle de vision** : perd la sémantique (type d'élément, fonction, contenu exact) et dépend de l'interprétation du modèle.
- **Génération de code** : hors périmètre ; Wirecrafter décrit l'interface, l'agent la code.
