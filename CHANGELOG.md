# Journal des modifications

Toutes les modifications notables de Wirecrafter sont consignées dans ce fichier.

Le format s'inspire de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) et le projet suit le [versionnage sémantique](https://semver.org/lang/fr/).

## [Non publié]

## [0.2.0] - 2026-12-03

### Ajouté

- Élément **Accordéon** : une section repliable avec un en-tête (titre, valeur optionnelle alignée à droite, chevron) et un état déplié ou replié, modifiable dans l'inspecteur. Les éléments posés dans une section dépliée forment son contenu ; repliée, elle se réduit à son en-tête, puis retrouve sa hauteur à l'ouverture.
- Lignes **« libellé | valeur »** dans les listes : la valeur s'affiche alignée à droite et la liste perd ses puces (ex. : `Courses | 120,00 €`).
- **Navigation rapide entre les écrans** : le bouton « Écrans » de la barre d'outils, ou `Ctrl + K`, ouvre la liste des écrans avec une recherche par nom (sans tenir compte des majuscules ni des accents). Choisir un écran le rend actif et cadre la vue dessus.

### Modifié

- Les écrans sont rangés **par lignes de quatre** au lieu d'une seule ligne : avec beaucoup d'écrans, il n'est plus nécessaire de défiler loin vers la droite. Un écran peut être glissé vers une autre ligne, et « Ajuster » cadre la ligne la plus large.

### Corrigé

- **Raccourcis clavier derrière la fenêtre d'export** : quand elle est ouverte, `Suppr`, `Ctrl + Z`, les flèches ou `Espace` n'agissent plus sur le canevas resté derrière (ils pouvaient effacer ou déplacer des éléments sans qu'on le voie).

## [0.1.0] - 2026-12-02

Première version publique.

[Non publié]: https://github.com/davidbailly-dev/wirecrafter/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/davidbailly-dev/wirecrafter/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/davidbailly-dev/wirecrafter/releases/tag/v0.1.0
