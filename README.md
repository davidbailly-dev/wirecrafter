# Wirecrafter

Des wireframes basse fidélité, dessinés en quelques minutes et exportés en Markdown pour un agent IA.

<p align="center">
    <img src=".github/screenshot.png" alt="L'éditeur Wirecrafter : palette d'éléments, écrans sur le canevas et inspecteur" width="800">
</p>

## Pourquoi Wirecrafter

Décrire une interface à une IA en texte libre est vite imprécis : où est ce bouton, qu'est-ce qui est dans quelle carte, dans quel ordre lire l'écran ? Wirecrafter te laisse **dessiner** tes écrans, puis génère une description structurée que tu colles dans ton prompt (Claude Code ou autre agent).

Wirecrafter se concentre sur la structure et les contenus. Il ne gère pas le style visuel (couleurs, typographie, ombres) : c'est à toi ou à l'IA de le définir ensuite. Il fonctionne en local, sur ta machine.

## Démarrage rapide

Prérequis : [Node.js](https://nodejs.org/) (version récente) et npm.

```bash
git clone https://github.com/davidbailly-dev/wirecrafter.git
cd wirecrafter
npm install
npm run dev
```

Ouvre ensuite l'adresse affichée dans le terminal. Pour découvrir l'outil, crée un workspace depuis un modèle via le menu des workspaces, en haut à gauche.

## Concepts

- **Workspace** : un projet, enregistré automatiquement. Il regroupe plusieurs écrans.
- **Écran** : une page de ton application, au format Desktop, Tablette ou Mobile.
- **Élément** : un composant posé sur un écran (titre, bouton, champ, tableau, carte…).
- **Contenu** : le texte réellement affiché par l'élément.
- **Fonction** : une note invisible sur la maquette, qui explique à l'IA à quoi sert l'élément (« ouvre le formulaire d'ajout », « filtre la liste »…).

L'imbrication est déduite de la disposition : un élément placé entièrement dans un conteneur, une carte ou un accordéon déplié en devient l'enfant, et des éléments alignés horizontalement forment une ligne. Il n'y a rien à grouper à la main. Un accordéon replié se réduit à son en-tête.

## Utilisation

- **Ajouter un élément** : glisse-le depuis la palette sur un écran, ou clique dessus.
- **Modifier un élément** : sélectionne-le pour l'éditer dans l'inspecteur, ou double-clique pour changer son texte directement. L'inspecteur donne aussi la syntaxe attendue pour chaque élément (par exemple `|` pour séparer les colonnes d'un tableau).
- **Gérer les écrans** : les écrans sont rangés par lignes de quatre, dans l'ordre du workspace. L'emplacement « Nouvel écran », après le dernier, en ajoute un. Chaque écran peut être déplacé (y compris vers une autre ligne), dupliqué, exporté ou supprimé depuis son en-tête. « Ajuster » cadre la ligne la plus large.
- **Aller à un écran** : le bouton « Écrans » de la barre d'outils (ou `Ctrl + K`) liste les écrans du workspace. Tape une partie du nom pour filtrer, sans te soucier des majuscules ni des accents, puis choisis un écran à la souris ou avec `↑` `↓` et `Entrée` : il devient l'écran actif et la vue le cadre.
- **Gérer les workspaces** : le menu en haut à gauche permet d'en créer, d'en ouvrir, de les renommer ou de les supprimer.

### Raccourcis clavier

| Raccourci                  | Action                         |
|----------------------------|--------------------------------|
| `Ctrl + Z` / `Ctrl + Maj + Z` | Annuler / rétablir          |
| `Ctrl + C` / `Ctrl + V`    | Copier / coller                |
| `Ctrl + D`                 | Dupliquer                      |
| `Ctrl + K`                 | Aller à un écran (recherche par nom) |
| `Ctrl + A`                 | Tout sélectionner              |
| `Suppr`                    | Supprimer                      |
| `Flèches` (`+ Maj`)        | Déplacer finement (par pas de grille) |
| `Échap`                    | Désélectionner                 |
| `Ctrl + molette`           | Zoomer                         |
| `Espace + glisser`         | Déplacer la vue                |

Sur macOS, `Cmd` remplace `Ctrl`. La liste complète est rappelée dans l'inspecteur quand rien n'est sélectionné.

## Exporter pour une IA

Tu peux exporter un seul écran (depuis son en-tête) ou tout le workspace (depuis le menu des workspaces). Le fichier Markdown est écrit dans `exports/`, et une fenêtre en affiche un aperçu avec un bouton pour le copier.

L'export décrit chaque écran dans l'ordre de lecture, avec son imbrication, ses contenus, ses positions et la fonction des éléments :

```markdown
## Écran 1 — Connexion (Mobile, 375 × 812)

- Titre « Connexion » — 24,96 327×48
- Champ de saisie, placeholder « Adresse e-mail » — 24,224 327×48
- Bouton « Se connecter » [fonction : envoie le formulaire et ouvre le tableau de bord] — 24,368 327×48
```

Quelques conseils pour un bon résultat :

- Renseigne la **fonction** des éléments dont le rôle n'est pas évident.
- Utilise des contenus réalistes plutôt que des textes génériques.
- Précise dans ton prompt la stack technique et le style visuel attendus.

## Tes données

Tout reste sur ta machine, dans le dossier du projet :

| Dossier               | Contenu                                                       |
|-----------------------|---------------------------------------------------------------|
| `workspaces/`         | Tes workspaces, au format JSON, enregistrés automatiquement   |
| `workspaces/.trash/`  | Les workspaces supprimés, récupérables à la main              |
| `exports/`            | Les exports Markdown                                          |
| `templates/`          | Les modèles proposés à la création d'un workspace             |

Pour ajouter tes propres modèles, dépose un fichier de workspace JSON dans `templates/`.

Pour enregistrer ailleurs, définis ces variables d'environnement avant `npm run dev` :

```bash
WIRECRAFTER_WORKSPACES_DIR=~/wireframes WIRECRAFTER_EXPORTS_DIR=~/wireframes/exports npm run dev
```

## Licence

Distribué sous licence MIT. Voir [LICENSE](LICENSE).
