# Vision du produit

> Version 1.0 · 2026-12-03

Ce document fixe le cadre de Wirecrafter : le problème qu'il résout, pour qui, et ce qu'il ne fera pas. Il sert à trancher quand une idée de fonctionnalité se présente. Il évolue rarement, et toujours par une pull request.

## Le problème

Pour faire coder une interface par un agent IA, il faut la lui décrire. En texte libre, la description est vite imprécise : où est ce bouton, qu'est-ce qui est dans quelle carte, dans quel ordre lire l'écran, à quoi sert tel élément ? L'IA comble les trous à sa façon, et on corrige ensuite à coups de prompts.

Les outils de maquettage ont commencé à répondre à ce besoin. Figma et Balsamiq donnent accès à leurs maquettes aux agents IA par un serveur MCP, Excalidraw aussi, et des outils comme tldraw (Make Real) ou MockFlow génèrent directement du code à partir d'un wireframe. Mais ce sont des services en ligne, avec un compte et souvent des crédits IA, pensés pour des équipes produit ou design. La description de l'écran reste dans l'outil : il n'y a pas de fichier que l'on garde dans le dépôt, que l'on relit ou que l'on versionne avec le code.

## Positionnement

Face à ces outils, Wirecrafter fait des choix différents :

- **Un fichier texte comme sortie** : l'export est du Markdown lisible, que l'on peut relire, corriger à la main, versionner dans le dépôt et coller dans n'importe quel agent, sans rien installer côté IA.
- **Local, gratuit, sans compte** : aucune dépendance à un service en ligne ni à des crédits IA.
- **Une sémantique d'interface** : chaque élément est un bouton, un champ, un tableau… avec une fonction destinée à l'IA. Ce n'est pas une forme dessinée qu'un modèle de vision doit interpréter.
- **La structure seulement** : pas de haute fidélité ni de design system à préparer avant de dessiner.

## En une phrase

Wirecrafter permet de dessiner des wireframes basse fidélité en quelques minutes et de les exporter en une description Markdown structurée, prête à coller dans le prompt d'un agent IA.

## Pour qui

- **Utilisateur principal** : un développeur qui fait coder ses interfaces par un agent IA (Claude Code ou autre) et veut lui donner une structure d'écran précise.
- **Usage type** : on dessine les écrans d'une application ou d'une fonctionnalité, on renseigne la fonction des éléments importants, on exporte, on colle l'export dans le prompt avec la stack et le style voulus.

## Périmètre

- Des **workspaces** (un par projet) qui regroupent des **écrans** aux formats Desktop, Tablette et Mobile.
- Une palette d'**éléments** basse fidélité (titres, boutons, champs, tableaux, cartes, accordéons…) avec leur **contenu** réel et une **fonction** invisible destinée à l'IA.
- Une imbrication **déduite de la disposition** : rien à grouper à la main.
- Un **export Markdown** d'un écran ou d'un workspace entier, dans l'ordre de lecture, avec l'imbrication, les contenus, les positions et les fonctions.
- Un fonctionnement **local** : les données sont des fichiers JSON et Markdown sur la machine de l'utilisateur.

## Ce que Wirecrafter ne fait pas

- **Pas de style visuel** : ni couleurs, ni typographie, ni ombres. Le style est défini ensuite, par l'utilisateur ou par l'IA.
- **Pas de génération de code** : Wirecrafter décrit l'interface, l'agent IA la code.
- **Pas de maquette haute fidélité ni de prototype cliquable** : ce n'est pas un concurrent de Figma.
- **Pas de cloud, de compte ni de collaboration en temps réel** : tout reste sur la machine.
- **Pas d'appel à une IA depuis l'outil** : l'export est un texte que l'utilisateur colle où il veut.

## Principes produit

Ils servent à arbitrer entre deux solutions.

1. **L'export d'abord.** Une fonctionnalité n'a de valeur que si elle améliore ce que l'IA reçoit. Ce qui n'apparaît pas dans l'export doit avoir une très bonne raison d'exister.
2. **La structure se dessine, elle ne se déclare pas.** On place des éléments ; Wirecrafter en déduit l'imbrication et l'ordre de lecture.
3. **Rapide avant d'être complet.** Un écran doit se dessiner en quelques minutes. Un nouvel élément ou une nouvelle option ne doit pas ralentir l'usage courant.
4. **Aucune configuration.** `npm install`, `npm run dev`, et on dessine.
5. **Les données appartiennent à l'utilisateur.** Formats ouverts et lisibles (JSON, Markdown), fichiers récupérables à la main.

## Critères de réussite

- Un écran simple (connexion, liste, formulaire) se dessine en moins de 5 minutes.
- L'export suffit à l'IA pour reproduire la structure de l'écran sans question ni description complémentaire.
- Un nouvel utilisateur prend l'outil en main sans autre documentation que le README.

## Questions ouvertes

Ces sujets ne sont pas tranchés. Une décision prise sur l'un d'eux fait l'objet d'un ADR dans [`docs/adr/`](adr/README.md).

- Faut-il proposer d'autres formats d'export (JSON structuré, par exemple) en plus du Markdown ?
- Wirecrafter doit-il rester un outil à lancer en local, ou être un jour disponible en ligne ?
- Faut-il pouvoir décrire les liens entre écrans (navigation, parcours) dans l'export ?

## Historique

| Version | Date       | Changements       |
|---------|------------|-------------------|
| 1.0     | 2026-12-03 | Première version. |
