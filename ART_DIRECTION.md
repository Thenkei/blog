# Direction artistique — Carnet de terrain

## Statut du document

Ce document est la référence de direction artistique du blog. Il définit ce qui doit rester stable lorsque de nouveaux articles, diagrammes, thèmes ou composants sont ajoutés.

Les règles visuelles sont des invariants de marque. Les dimensions, composants et chemins de fichiers décrivent l’implémentation actuelle et peuvent évoluer tant que ces invariants sont préservés. Les valeurs citées ici sont celles de `src/styles/tokens.css` et des feuilles de chaque surface ; en cas d’écart, le code fait foi et ce document doit être corrigé.

## Idée directrice

Le blog est **un carnet relié, imprimé sur quatre papiers** : un papier d’écriture clair (`light`), la même page à l’encre sur fond noir (`dark`), une feuille de carte topographique couleur chamois (`mountain`, affiché « Trail ») et une carte du ciel sur papier indigo (`rocket`, affiché « Espace »).

Tout le reste est typographie et filets : une seule famille à empattements pour les titres, le texte et l’interface, une monospace pour le code et les nombres mesurés, une colonne de texte de 648 px avec une vraie marge pour les notes, et les couvertures illustrées montées comme des planches hors-texte, avec leur légende.

Un seul signe relie l’ensemble : **l’anneau numéroté**. Il marque un checkpoint sur la carte Trail, un point de position sur la carte Espace, le numéro d’une section dans la marge de l’article, une entrée du sommaire et un arrêt sur l’instrument de progression de lecture. Un anneau représente toujours quelque chose : une étape qui peut être atteinte et vérifiée.

Le blog relie toujours quatre dimensions du parcours de Morgan (les mathématiques, le trail, la robotique et l’embarqué, le NLP et l’IA). Chaque visuel montre un système : un flux, une contrainte, une frontière, une progression ou une décision. Les deux thèmes illustrés en font le sujet littéral : une montée cartographiée, avec ses checkpoints, et une trajectoire de survol tracée sur une carte du ciel.

## Principes

1. **Des filets plutôt que des boîtes.** Une section s’ouvre sur un filet d’encre, se ferme ou souligne un champ par un filet fort, et ses éléments sont séparés par des filets fins. Aucun cadre arrondi, aucune ombre portée, aucun fond de carte.
2. **Une seule couleur d’accent par thème** (`--spot`), employée avec retenue : soulignement des liens, anneaux, trace, état courant, focus. Une seconde encre (`--second`) existe pour les chaînes de code et les dessins, jamais pour l’interface.
3. **La marge porte les notes.** Labels, dates, faits et légendes vont dans la colonne de marge de 168 px ; le texte garde sa mesure.
4. **Les nombres mesurés sont en monospace**, les nombres écrits sont dans le texte.
5. **Coins carrés partout**, sauf l’anneau et le point (cercles) et deux tolérances de 2 px (le contour de focus, le fond du code en ligne).
6. **Rien ne bouge sauf les deux scènes d’accueil et les instruments de lecture.** Le reste ne change que de couleur, rapidement.
7. **Le sens ne dépend jamais de la couleur seule** : un état est porté par un mot, un soulignement, un anneau cerné d’encre ou une forme.

## Les quatre thèmes

Les thèmes changent le papier, l’encre et l’accent, pas la structure ni la signification des composants partagés. Le thème `rocket` porte toutefois une exception éditoriale assumée : il ouvre un **Carnet de bord** de textes personnels qui n’apparaît dans aucun autre thème.

Les identifiants techniques restent `light`, `dark`, `mountain` et `rocket` ; les noms affichés sont Light, Dark, Trail, Space (Clair, Sombre, Trail, Espace en français). Le thème est posé par `data-theme` sur `<html>`.

| Thème | Papier | Description |
| --- | --- | --- |
| `light` | `color-scheme: light` | Papier d’écriture, encre d’écriture, bleu de stylo-plume |
| `dark` | `color-scheme: dark` | Le même carnet sur papier noir d’encre : un anthracite chaud, volontairement pas bleu, pour que Sombre et Espace ne se confondent pas |
| `mountain` (Trail) | `color-scheme: light` | Papier de carte chamois, encre sépia, rouge de l’itinéraire |
| `rocket` (Espace) | `color-scheme: dark` | Papier de carte indigo, encre blanche, or |

### Palettes

Les quatre palettes partagent un seul vocabulaire.

| Token | Rôle | `light` | `dark` | `mountain` | `rocket` |
| --- | --- | --- | --- | --- | --- |
| `--bg-color` (= `--paper`) | la page | `#faf8f2` | `#191b1f` | `#f0e8d5` | `#14183d` |
| `--paper-2` | teinte de la page : code en ligne, fond d’une image | `#f1ede3` | `#212429` | `#e7ddc6` | `#1b2050` |
| `--ink` | texte, titres, filet d’encre | `#1d1f24` | `#ece8df` | `#2b2219` | `#f0eee8` |
| `--ink-2` | texte secondaire, notes, labels | `#565962` | `#a9a69e` | `#5f5446` | `#aeb1cf` |
| `--ink-3` | dessin uniquement, jamais du texte | `#8a8c92` | `#74736f` | `#8c7f6e` | `#7479a6` |
| `--rule` | filet fin (décoratif) | `#dddbd4` | `#33363b` | `#d6ccb6` | `#2c315c` |
| `--rule-strong` | filet qui borne quelque chose | `#8a8c92` | `#74736f` | `#8c7f6e` | `#7479a6` |
| `--spot` | l’accent unique | `#1f4690` | `#a9c0ea` | `#ae2a1a` | `#d9b15e` |
| `--on-spot` | texte sur un aplat `--spot` | `#faf8f2` | `#191b1f` | `#f7f1e2` | `#14183d` |
| `--second` | seconde encre (code, dessins) | `#7a5b2e` | `#d2b48c` | `#3c6638` | `#b8c4f0` |
| `--plate-edge` | cadre d’une planche | `#c9c6be` | `#4a4d53` | `#bdb199` | `#454a7a` |
| `--plate-mat` | passe-partout d’une planche | `#ffffff` | `#23262b` | `#f8f2e3` | `#1b2050` |

Contrastes mesurés (compte rendu du designer), sur `--paper` puis sur `--paper-2` :

| Encre | `light` | `dark` | `mountain` | `rocket` |
| --- | --- | --- | --- | --- |
| `--ink` | 15,52 / 14,10 | 14,10 / 12,73 | 12,79 / 11,56 | 14,74 / 13,22 |
| `--ink-2` | 6,59 / 5,99 | 7,09 / 6,40 | 6,05 / 5,47 | 8,14 / 7,30 |
| `--spot` | 8,46 / 7,69 | 9,37 / 8,46 | 5,47 / 4,94 | 8,47 / 7,60 |
| `--second` (sur `--paper`) | 5,88 | 8,74 | 5,46 | 9,93 |
| `--ink-3` (sur `--paper`) | 3,17 | 3,63 | 3,20 | 4,10 |

`--on-spot` sur `--spot` : 8,46 / 9,37 / 5,92 / 8,47. `--ink-3` n’atteint pas 4,5:1 : il est réservé aux lignes et aux dessins. `--rule-strong` atteint 3:1 sur `--paper` seulement.

### Encres de la carte Trail

Le thème `mountain` ajoute les encres d’impression de la carte, utilisées par la scène d’accueil et les dessins qui en dérivent :

| Token | Valeur | Usage |
| --- | --- | --- |
| `--map-contour` | `#b58a58` | courbes de niveau intermédiaires |
| `--map-contour-index` | `#9a6b38` | courbes maîtresses |
| `--map-rock` | `#7b7067` | rocher, hachures |
| `--map-water` | `#447ca3` | eau, glacier |
| `--map-water-fill` | `#cadbdd` | surface du lac |
| `--map-ice` | `#f8f7f1` | glace |
| `--map-forest` | `#d3dbb0` | teinte de forêt |
| `--map-shadow` | `#5a6f9c` | bandes d’ombre du lever du soleil |

Sur le papier Trail, les courbes maîtresses font 3,80:1, le rocher 3,95:1, l’eau 3,69:1 et les courbes intermédiaires 2,55:1 : aucune de ces encres ne porte de texte. Tous les noms de lieux et toutes les cotes sont à l’encre `--ink`.

### Encres des diagrammes

Les couleurs des diagrammes proviennent uniquement des tokens suivants :

```css
--visual-line
--visual-ink
--visual-muted
--visual-grid
--visual-surface
--visual-surface-strong
--visual-hot
--visual-danger
--visual-ok
```

`--visual-line` vaut `--spot`, `--visual-ink` vaut `--ink`, `--visual-muted` vaut `--ink-2`, `--visual-surface` le papier et `--visual-surface-strong` le passe-partout ; `--visual-grid` est l’encre à 13 %.

| Token | `light` | `dark` | `mountain` | `rocket` |
| --- | --- | --- | --- | --- |
| `--visual-ok` | `#2f6b4a` | `#9ccba4` | `--second` | `#93d8b1` |
| `--visual-hot` | `--second` | `#e8b45e` | `#7d5a00` | `#f09a78` |
| `--visual-danger` | `#a3282c` | `#e8958c` | `#742c62` | `#f77fc0` |

Chacune de ces encres, comme `--ink-2`, passe 4,5:1 sur `--paper`, `--paper-2` et `--plate-mat` de son thème (minimum 4,67, l’ocre Trail sur `--paper-2`), et elles restent distinctes entre elles (distance CIEDE2000 d’au moins 20, exceptions notées dans `tokens.css`). `--visual-ok` porte la sortie correcte : c’est la seule encre de succès, jamais `--second`, qui vaut `hot` en clair et `ok` en Trail.

Un diagramme ne doit pas introduire sa propre palette en dur, sauf nécessité sémantique validée et déclinée dans les quatre thèmes.

### Invariants entre les thèmes

- même structure pour les pages et articles publics ;
- mêmes diagrammes et mêmes informations ;
- mêmes significations pour checkpoint, succès et danger ;
- contraste AA pour tout texte, y compris le texte posé sur une scène ;
- aucun contenu exclusivement transmis par la couleur.

### Contrat du Carnet de bord Rocket

- le frontmatter `visibility: rocket` est distinct de `draft` ;
- les transmissions sont montées conditionnellement en React, jamais seulement
  masquées en CSS ;
- liste, recherche, tags, topics, recommandations, navigation et routes directes
  appliquent tous le même scope de visibilité ;
- RSS et sitemap restent publics et excluent les transmissions ;
- les pages de transmission émettent `noindex, nofollow, noarchive` ;
- cette exclusivité est un Easter egg d’interface et de SEO, pas une barrière de
  confidentialité sur un site statique.

## Typographie

Deux familles, auto-hébergées (`src/styles/fonts.css`) :

| Police | Rôle | Usage |
| --- | --- | --- |
| `Literata` (variable : graisse 200 à 900, taille optique 7 à 72) | Titres, texte, labels, interface | Tout ce qui s’écrit |
| `IBM Plex Mono` (400, 400 italique, 500) | Instrument | Code, et chaque nombre mesuré : lectures de la carte et de l’instrument de lecture, compteurs des catégories, langue d’un bloc de code |

Raison donnée par le designer : Literata est une fonte de livre dessinée pour la lecture longue à l’écran, avec un vrai axe de taille optique (`font-optical-sizing: auto`) qui dessine un titre de 92 px plus fin et plus serré qu’un texte de 19 px ; une seule famille fait le travail de deux. IBM Plex Mono sert à la fois le code et les annotations de carte, dans le registre d’un instrument de relevé.

`--font-display` vaut `--font-main`. `Literata Fallback` est Georgia, mise à l’échelle des métriques de Literata, affichée pendant le chargement (`font-display: swap`). `index.html` précharge le romain latin. La synthèse de graisse et d’italique est désactivée (`font-synthesis: none`) : une graisse non déclarée n’est jamais simulée. Le sous-ensemble grec italique n’existe que pour les lettres de Bayer de la carte du ciel et n’est chargé que par une page qui en affiche une.

Les fichiers ne contiennent ni chiffres elzéviriens, ni petites capitales : les chiffres sont alignés partout (tabulaires pour les dates, les numéros, les tableaux et les lectures) et les labels sont des capitales espacées. Seules les flèches haut et bas existent dans les fontes : toutes les flèches de l’interface sont des icônes au trait (grille de 16 px, trait de 1,3).

### Échelle

Un rôle par ligne, en desktop ; les tailles changent à 1180 px et à 760 px. Chaque rôle s’emploie par sa déclaration `font: var(--type-…)`, suivie de son `letter-spacing: var(--track-…)` quand il en a un.

| Rôle | Desktop | ≤ 760 px | Usage |
| --- | --- | --- | --- |
| `hero` | 92 px / 0,98, 370, −0,024em (80 px ≤ 1180) | 50 px | titre sur les scènes Trail et Espace |
| `masthead` | 78 px / 0,98, 370, −0,024em (68 px ≤ 1180) | 50 px | titre de la page de titre claire et sombre |
| `h1` | 40 px / 1,14, 450, −0,016em | 32 px | titre d’article, de thème, de page |
| `featured` | 40 px / 1,12, 450, −0,012em | 32 px | titre du dernier article |
| `next` | 32 px / 1,16, 450 | 26 px | titre de l’article recommandé |
| `h2` | 30 px / 1,2, 500, −0,01em | 26 px | section d’article |
| `h3` | 22 px / 1,3, 600 | 21 px | sous-section |
| `entry` | 22 px / 30 px, 500 | 20 px / 1,28 | titre d’une entrée de l’index |
| `numeral` | 27 px / 30 px, 400 | — | jour d’une entrée de l’index |
| `body` | 19 px / 1,62 | 18 px | texte courant |
| `subtitle` | 23 px / 1,4, italique | 20 px | sous-titre d’article |
| `lede` | 22 px / 1,4, italique | 19 px | chapeau |
| `tagline` | 24 px / 1,35, italique (25 px sur les scènes) | 19 px | devise de l’accueil |
| `quote` | 25 px / 1,4, italique | 22 px | citation, encadré |
| `summary` | 17 px / 1,45, italique | 16 px / 1,42 | résumé d’une entrée |
| `note` | 15 px / 1,5, italique | 16 px | note de marge, légende de figure |
| `caption` | 14 px / 1,45, italique | 16 px | légende de planche |
| `ui` | 17 px / 1,5 | — | contrôles |
| `nav` | 16 px | 17 px | navigation |
| `table` | 16,5 px / 1,42 | 17 px | tableaux |
| `toc` / `toc-sub` | 14,5 px / 1,38 ; 13,5 px italique | 17 px ; 16 px | sommaire |
| `label` | 12 px / 1,4, 600, capitales, +0,14em | 16 px, 500, +0,09em | labels |
| `readout` | 12 px / 1,4 mono, +0,02em | 16 px | lectures mesurées |
| `code` | 14 px / 1,66 mono ; en ligne 0,84em | 16 px / 1,6 ; 0,9em | code |
| `ring` | anneau de 22 px, filet de 1,5 px, chiffre 12 px graisse 700 | anneau de 28 px, chiffre 16 px | anneau numéroté |

Le gras du texte est à 650. Sous 360 px, le titre de la page de titre et sa devise suivent la largeur de la fenêtre (`min(50px, 13.6vw)`, `min(19px, 5.6vw)`) pour tenir chacun sur une ligne.

Règles :

- la monospace ne compose jamais de paragraphe ;
- l’italique porte les sous-titres, chapeaux, résumés, légendes et notes de marge ;
- les titres sont équilibrés (`text-wrap: balance`), les paragraphes évitent les lignes d’un seul mot (`text-wrap: pretty`) ;
- utiliser la hiérarchie typographique avant d’ajouter un filet ou une couleur.

## Grille et espacement

Une page de 1120 px (`--page`) entre deux gouttières de 40 px (`--gutter`, 20 px sur téléphone).

- Accueil et pages d’index : une colonne de marge de 168 px (`--col-margin`), un écart de 48 px (`--col-gap`), la colonne principale (classe `.spread`) ; sous 761 px, une seule colonne.
- Article : la même marge, l’écart, la mesure de texte de 648 px (`--col-text`), un espace d’au moins 32 px, puis l’aside de 200 px (`--col-aside`). Sous 1181 px, l’aside se replie sous l’en-tête de l’article.
- En-tête : 64 px (`--header-h`) ; deux rangées (96 px) sur téléphone ; trois rangées (145 px) sous 360 px, où il n’est plus collant.
- Cible minimale : 44 px (`--control-h`), 48 px sur téléphone.
- Haut et bas de page : 40 px et 96 px (16 px et 64 px sur téléphone).

Échelle d’espacement : `--s1` à `--s10` = 4, 8, 12, 16, 24, 32, 48, 64, 96, 128 px. Points de rupture CSS : 1180 px et 760 px.

## Langage des lignes

- **Filets.** `--line-ink` (1 px d’encre) ouvre une section ou un bloc ; `--line-strong` (1 px `--rule-strong`) ferme un bloc et souligne un champ ; `--line` (1 px `--rule`) sépare les éléments d’une liste ; `--line-plate` cadre une planche.
- **Planches.** Une image est montée sur un passe-partout de 5 px (`--plate-pad`, 3 px pour les vignettes) dans un cadre fin, sur `--plate-mat`.
- **Labels.** Capitales espacées en `--ink-2`, chiffres tabulaires (`.label`). Une note est en italique `--ink-2` (`.note`), une lecture en monospace `--ink-2` (`.readout`).
- **Liens.** Couleur du texte, soulignés de 1 px en `--spot` à 4 px de la ligne de base ; au survol, le lien passe en `--spot`. Un lien d’action (« Lire l’article », « Retour à l’accueil ») est un mot suivi d’une flèche au trait en `--spot`.
- **Champs.** Pas de boîte : le champ est souligné d’un filet fort, son texte est à 17 px (16 px minimum sur téléphone), le texte indicatif en italique `--ink-2`, ses icônes à 16 px.
- **État courant.** Une barre de 1,5 px en `--spot` sous le mot (navigation, thème, langue, catégorie), avec l’encre pleine et, selon le cas, une graisse plus forte.
- **Focus.** Un contour de 2 px en `--spot` à 3 px de l’élément (`--focus-color`, `--focus-width`, `--focus-offset`), coins de 2 px. Une carte d’entrée reçoit le contour de son lien sur toute sa surface (`:has`). La sélection de texte est le `--spot` à 24 %.
- **Anneau.** Un cercle de 22 px cerné de 1,5 px de `--spot`, son numéro en Literata gras. Rempli de `--spot` lorsqu’il est atteint ; l’anneau courant est en plus cerné d’encre, pour se lire sans sa couleur.

## Composants

### En-tête et sélecteur de thème

Une barre collante de 64 px sur le papier, sans boîte ni flou. À gauche, la marque (l’anneau du carnet, trois cercles et un point `--spot`, 24 px) et le nom du blog en Literata ; puis Thèmes et À propos, la page courante soulignée de `--spot`. À droite, séparés par des filets, le sélecteur de thème et le sélecteur de langue. Sur les thèmes clair et sombre, un filet fin ferme l’en-tête ; au-dessus d’une scène Trail ou Espace, ce filet n’est pas dessiné. Sur téléphone, deux rangées : nom et langue, puis navigation et thème.

Le sélecteur d’apparence présente les quatre thèmes sous la forme d’un groupe de boutons radio natifs : Clair, Sombre, Trail, Espace (Light, Dark, Trail, Space en anglais). Le nom du thème courant est écrit en label devant quatre glyphes au trait de 18 px (soleil, lune, sommet avec fanion, planète à anneau) ; tous les noms occupent la même cellule, si bien que le contrôle garde sa largeur. Ce nom est masqué entre 360 et 900 px. Le thème sélectionné est à l’encre et souligné d’une barre `--spot` : l’état est porté par le nom et le soulignement, pas par une teinte seule. Le focus est dessiné par un `outline` sur la face du glyphe ; en contraste forcé, la sélection utilise `Highlight` et le focus `CanvasText`.

Il n’y a ni menu à ouvrir ni popover à fermer. Le groupe est un seul arrêt de tabulation, les flèches passent d’un thème à l’autre et le choix est conservé pendant la navigation. Comme les flèches appliquent le thème, changer de thème ne doit jamais décharger la page : une transmission du thème Espace déjà affichée le reste quand le lecteur passe à un autre thème. Pour la même raison, un clic ou un toucher choisit un thème sans y laisser le focus : la flèche suivante fait défiler la page au lieu de changer de thème. Au clavier, le focus reste sur le groupe, comme pour tout groupe de boutons radio. Pendant un changement de thème, les transitions sont suspendues une image (`data-theme-switching`), pour que la page change de papier d’un coup.

### Sélecteur de langue

EN / FR, en labels ; la langue active est à l’encre, soulignée de la même barre `--spot`. Le sélecteur nomme chaque langue dans sa propre langue (`English`, `Français`). Ce nom est le contenu réel du bouton ; le code (`EN`, `FR`) en est l’abréviation visuelle. La feuille de style affiche le code et masque le nom visuellement (`.lang-name` en `visually-hidden`). Le nom ne doit jamais être masqué par `display: none` : le code est `aria-hidden`, et le bouton n’aurait plus de nom.

Tous les liens sont construits depuis la locale active. Une page française ne doit jamais introduire silencieusement un lien `/en`.

### Accueil clair et sombre : la page de titre

Pas de hero : une page de titre. Elle s’ouvre sur un filet d’encre. Dans la marge, le label « Un carnet de terrain » et la note « N articles depuis {date} ». Dans la colonne principale, le titre (`masthead`), la devise en italique « Ingénierie, course à pied, évolution. » et une ligne de présentation. À droite, un croquis au crayon de l’itinéraire de la carte Trail, monté comme une planche de 328 px (300 px sous 1181 px) et légendé « Le parcours, au crayon. Relevé en Trail, reporté de nuit en Espace. » : courbes en `--ink-3` (`--ink-2` en sombre), trace en `--spot`, anneaux 1 et 2 et un fanion. Le croquis est chargé à part, a un rôle `img` et un nom ; il disparaît sous 1100 px, et la marge disparaît sur téléphone. Le thème sombre est la même page sur papier noir.

### Dernier article

Avant les contrôles de découverte, quelle que soit la recherche, le dernier article public est présenté sous le label « Dernier article ». Dans la marge : la date, la durée de lecture et jusqu’à quatre tags. Dans la colonne principale : le titre (`featured`), le sous-titre en italique, le résumé, le lien « Lire l’article » et la couverture en planche de 440 px (360 px sous 1181 px, 320 px sous 1100 px, avant le texte sous 1020 px), légendée « Planche » suivie du texte alternatif de la couverture. L’index ne le répète pas tant que la liste n’est ni filtrée ni triée par date croissante.

### Index : les entrées et la liste

La liste est une table des matières datée, groupée par mois (`#posts`). Dans la marge, le label « Index » et le compte « N articles, les plus récents d’abord », annoncé à la mise à jour. Le mois est un label collant dans la marge ; chaque mois s’ouvre sur un filet fort, les entrées sont séparées par des filets fins.

Une entrée est une grille : le numéro du jour (`numeral`, chiffres tabulaires), puis le titre, le résumé en italique, une ligne de méta (jusqu’à quatre tags en capitales espacées, la durée de lecture), puis une vignette de 142 px montée en planche (96 px quand la colonne fait moins de 840 px). Sur téléphone, le mois passe au-dessus des lignes, une ligne de date (« date · durée ») précède le titre, la vignette fait 96 px et la ligne de méta disparaît.

Une entrée est un bloc dont le titre est le seul lien. La feuille de style étend ce lien à toute l’entrée : le nom accessible du lien reste le titre visible, et toute la surface reste cliquable. Au survol, le titre passe en `--spot` ; au focus, le contour entoure l’entrée.

Le champ `summary` est affiché dans l’index en italique et reste indexé par la recherche. Une liste vide affiche un message et un lien de remise à zéro.

### Contrôles de découverte

Ils appartiennent à l’index et sont placés sous sa note de marge.

Les catégories Ingénierie, Data, IA, Trail et Parcours sont des mots de 18 px suivis d’un compteur en monospace ; la catégorie courante est à l’encre, en graisse 500, soulignée de `--spot`. Elles restent visibles sur desktop et mobile. Elles filtrent la liste publique, se combinent à la recherche et au tri, et sont conservées dans l’URL lors d’un changement de langue. Changer de catégorie réinitialise le tag précis, et le filtre par tag ne propose que les tags de la catégorie choisie. Les variantes EN/FR des tags sont regroupées dans le filtre détaillé sans modifier les tags des articles : chaque sujet apparaît une fois, dans la langue du lecteur. La table d’alias vit dans `src/features/posts/content/discovery.ts` ; un test échoue si un article traduit introduit un tag qui n’y figure pas, ou si un article public ne tombe dans aucune catégorie.

Sous les catégories, une rangée de champs soulignés : la recherche (« Titre, résumé ou tag »), le filtre par tag, le tri. Pas de pastilles, pas de boîtes. Dès qu’un filtre est actif, un lien remet la recherche, la catégorie et le tag à zéro ; il se place sous le compte, dans la marge.

Sur mobile, la recherche reste visible en permanence ; tag et tri sont placés dans un panneau repliable, ouvert par le bouton « Filtres » posé à côté du champ de recherche. Le bouton affiche le nombre de réglages appliqués, et le panneau s’ouvre de lui-même quand l’URL en contient déjà un ; sous 390 px, le bouton n’est plus qu’une icône. Les champs font au moins 16 px de corps (en dessous, iOS zoome la page à la prise de focus) et chaque contrôle offre une cible d’au moins 44 px.

### Carnet de bord (Espace)

Directement sous la carte du ciel, dans le thème Espace seulement. Dans la marge, « Carnet de bord » et la note « Canal personnel. Visible uniquement ici. » ; un chapeau en italique, puis les transmissions en planches : trois colonnes lorsque la colonne principale fait au moins 840 px, des lignes en dessous, empilées sous 440 px. Chaque transmission porte son anneau et « N° 001 · date · durée » (« Log 001 » en anglais) : ce sont les mêmes numéros que les points de position de la carte et que sa légende.

### Header d’article

Trois colonnes. Dans la marge : « Retour à l’accueil » avec sa flèche, la position (« Article 6 sur 58 », ou l’anneau et le numéro de transmission pour un article Espace), la date et la durée de lecture, puis les tags, un par ligne. Dans la colonne de texte : le titre (`h1`, équilibré), le sous-titre en italique, puis la couverture en planche de la largeur de la mesure. La légende de la planche est posée au pied de la marge ; elle est `aria-hidden`, car le texte alternatif de l’image porte déjà la même phrase.

Mobile : titre, métadonnées puis couverture. Le visuel ne doit jamais passer avant le titre.

### Prose

Literata 19 px / 1,62 sur une mesure de 648 px ; 24 px entre les paragraphes, 32 px autour des blocs, 64 px au-dessus d’un `h2`, 48 px au-dessus d’un `h3`.

- Chaque `h2` porte son numéro dans un anneau suspendu dans la marge (compteur CSS) ; sur téléphone, l’anneau précède le titre sur sa ligne.
- Le bouton « Copier le lien » d’une section apparaît au survol du titre ou au focus quand le pointeur est fin, et reste visible sur écran tactile ; sa cible fait 44 px.
- Listes numérotées : numéros en `--spot`, tabulaires, graisse 600. Listes à puces : un tiret demi-cadratin en `--ink-2`.
- Citation et encadré : un filet `--spot` de 2 px à gauche, en `quote`.
- Code en ligne : monospace sur `--paper-2`, coins de 2 px, coupable n’importe où.

### Code

Un bloc de code est posé sur la page, entre un filet d’encre en haut et un filet fort en bas. Une rangée de tête de 36 px nomme le langage en monospace et porte le bouton « Copier le code » en label ; le code est dessous, sous un filet fin, et défile horizontalement. Coloration : mots-clés en `--spot` et graisse 500, types et littéraux en `--spot`, chaînes et nombres en `--second`, commentaires en italique `--ink-2`, ponctuation et méta en `--ink-2`, noms de fonction en graisse 500. Aucune feuille de thème highlight.js n’est importée.

### Tableaux

Têtes de colonne en labels entre deux filets d’encre, filets fins entre les lignes, un filet d’encre sous la dernière. Une en-tête de ligne est en graisse 600, une cellule alignée à droite ne se coupe pas. Au-dessus de 760 px, un tableau de six colonnes ou plus prend la largeur de la marge, comme une figure large ; un tableau plus étroit la prend aussi quand ses mots ne tiennent pas dans la colonne de texte (sa largeur minimale la dépasse, mesurée par `ArticleTable`), au lieu d’être coupé. Le conteneur ne devient un groupe nommé et focusable que s’il déborde.

### Sommaire et carte de route

Le sommaire et la progression de lecture forment une seule carte dans l’aside : la tête « Lecture » et le pourcentage au-dessus d’un filet d’encre, l’instrument du thème le cas échéant, puis le sommaire. La carte est collante sous l’en-tête ; au-dessus de 1180 px, le sommaire défile seul s’il est plus haut que la fenêtre.

Le sommaire enfile les sections sur un rail en `--rule-strong` : un anneau numéroté par section, un point de 5 px par sous-section. Le rail passe en `--spot` derrière le lecteur, les arrêts atteints sont remplis de `--spot`, l’arrêt courant est cerné d’encre. Sous 1181 px, il devient une rangée « Sommaire » sous la planche, avec le nombre de sections, qui ouvre la liste ; le bouton garde le nom « Sommaire » (« Table of Contents » en anglais). La liste se ferme avec Échap et par un clic à l’extérieur.

### Figures et leurs cadres

Une figure s’ouvre sur un filet d’encre et se ferme sur un filet fort, à 16 px de ce qu’elle montre. La légende suit le filet de fermeture : une note en italique précédée de son numéro, « FIG. 3 », compté en CSS. Dans un article, au-dessus de 760 px, chaque figure déborde sur la marge (`.article-wide`) : son numéro est suspendu dans la colonne de marge et les mots de la légende gardent la mesure du texte. Sur téléphone, le numéro précède la légende.

- Les dessins (diagrammes, scènes animées) sont posés sur la page entre les deux filets, coins carrés.
- Les images (film, jeu, couverture) sont montées en planches : passe-partout dans un cadre fin.
- Film : 16:9 sur `--paper-2`, sa description sur sa propre ligne ; il ne démarre jamais seul.
- Jeu : un bouton de lecture en anneau `--spot` de 56 px ; le cadre du jeu n’est créé qu’au clic, puis reçoit le focus.
- Scène animée : sous le dessin, les commandes Lire / Pause / Revoir, étape précédente et suivante, le compteur « n / total » et le plein écran lorsque le navigateur le permet.

### Fin d’article

Un filet d’encre, le label « Classé dans » et les tags en italique, chacun sur une cible de 44 px. Puis la navigation « Article précédent » / « Article suivant » sous un filet fin ; l’article recommandé (« À lire ensuite ») sous un filet d’encre, avec sa couverture en planche de 300 px, son titre (`next`) et son sous-titre en italique ; enfin les articles liés, en lignes d’index avec vignettes de 142 px.

### Pied de page

Un colophon sous un filet d’encre : le label « Colophon », la ligne de présentation (omise sur la page À propos), une note avec le copyright et « Composé en Literata et IBM Plex Mono. », puis les liens GitHub, LinkedIn et Flux RSS. Les liens passent sous le texte à 900 px, une seule colonne à 760 px.

### Petites pages

- **Thèmes et page d’un thème** : un filet d’encre ouvre chaque bloc, la marge porte les labels, des filets fins séparent les lignes. Un thème est une ligne : son nom (lien étendu à la ligne), sa description en italique, le nombre d’articles à droite. Une page de thème liste ses articles avec les lignes de l’index de l’accueil ; « Tous les thèmes » est un lien d’action.
- **À propos** : la grille de l’article ; chaque section s’ouvre sur un filet d’encre avec son nom dans la marge ; dans l’aside, une petite carte « Me retrouver » avec un lien par ligne ; les projets en trois colonnes.
- **Page introuvable et erreur de chargement** : les cinq pistes de l’article, label et adresse dans la marge, titre, texte, puis des liens d’action.

## Scène Trail : Planche I

Une carte topographique de jour, sur une feuille de 1360 × 780 unités (200 unités par kilomètre) dans un cadre gradué tous les 42 px. La carte est calculée à partir d’un relief conçu, par `scripts/generate-mountain-scene.mjs`, et sa géométrie est versionnée ; l’application n’exécute jamais le générateur.

Ce qui est dessiné :

- courbes de niveau tous les 20 m, courbes maîtresses cotées ; trois sols (terre en sépia, rocher gris avec hachures, glacier en courbes bleues), une teinte de forêt, un lac avec sa cote, des torrents, un refuge, les coordonnées du quadrillage ;
- des toponymes de systèmes : Localhost 1391, Cache Hut 1705, Data Lake, Release Pass 2617, Monolith 3077, The Bastion 3033, Legacy Glacier, et, posés sur des courbes, Dependency Forest, Backbone Ridge, Production, Staging Basin et Event Stream ;
- trois bandes d’ombre portée du lever du soleil (06:10, 06:50, 07:40) et celle de 08:40 ;
- l’itinéraire, seul rouge de la feuille : 7,7 km et 1233 m de dénivelé positif, ses lacets, ses graduations kilométriques, le départ, les checkpoints 1 Cache Hut et 2 Data Lake en anneaux, le fanion de Release Pass ;
- le coureur, un anneau et un point, relié par un trait à sa lecture « heure · km · altitude ».

Un cartouche de titre, sur le papier et cerné d’un double filet, porte le label, le titre, la devise et l’invitation « Faites défiler pour partir » sous un filet d’encre. Sous la planche, le label « Planche I » suivi de la légende « La montée : de Localhost à Release Pass… ». La légende de la carte tient deux cellules : le profil altimétrique réel (avec la ligne parcourue, le coureur, les anneaux et le fanion) et la liste des checkpoints avec leur kilomètre et leur altitude, une échelle et « Équidistance : 20 m ».

Le défilement : la planche est collante sous l’en-tête, dans une coque dont la course vaut `clamp(1000px, 160svh, 1700px)`. Au repos, elle montre toute la feuille ; la caméra se rapproche du coureur, le suit de Localhost au col en gardant la route à 40 % de la hauteur, puis recule à l’arrivée pour montrer de nouveau toute la route. La partie parcourue de la trace s’allume par morceaux et s’arrête toujours aux pieds du coureur ; les checkpoints s’allument quand il les passe ; l’horloge va de 05:40 au départ à 08:12 au col, et chaque bande d’ombre se lève quand l’heure la dépasse. Le cartouche reste entier jusqu’à ce que son double filet atteigne l’en-tête, puis disparaît par un court fondu : il n’est jamais coupé ni laissé à moitié. La carte, chargée à part, apparaît par un fondu lent si elle arrive après la planche.

Le poster (mouvement réduit) : une image fixe, le coureur au kilomètre 5,5 à 07:29, la trace parcourue jusque-là, sans course de défilement, sans invitation, planche non collante.

Formats compacts (largeur ≤ 900 px, ou rapport largeur/hauteur ≤ 6/5, ou hauteur ≤ 520 px) : un recadrage de la même feuille, où le coureur va du kilomètre 5,5 au col ; la course vaut `clamp(760px, 120svh, 1100px)`. Le titre passe au-dessus de la planche, le profil est épinglé dessous et la liste des checkpoints suit la scène. La lecture du coureur disparaît à 760 px de large ou moins et à 520 px de haut ou moins.

## Scène Espace : Carte II

Une carte du ciel sur papier indigo, à l’encre blanche et or, autour du Taureau et d’Orion à l’époque J2000, en projection stéréographique. Les étoiles viennent du catalogue de d3-celestial (licence BSD 3-Clause, voir `THIRD_PARTY_NOTICES.md`), projetées par `scripts/generate-space-scene.mjs` ; la géométrie est versionnée.

Ce qui est dessiné :

- la Voie lactée en bandes plus claires, le quadrillage ascension droite / déclinaison avec ses coordonnées, l’équateur, l’écliptique avec ses graduations en degrés et son nom ;
- les figures des constellations, les étoiles en points dont la taille suit la magnitude, les noms d’étoiles en italique (Aldébaran, Bételgeuse, Pléiades, Saïph en français) et les lettres de Bayer en grec ;
- une planète à anneaux gravée sur l’écliptique : bandes de latitude, face nocturne hachurée, anneaux dessinés devant et derrière le globe ;
- la trajectoire, une hyperbole en or : épaisse où elle est parcourue, fine où elle est tracée, une graduation par heure, la périapside marquée « Périapside · 1.60 R » ;
- les points de position des transmissions du Carnet de bord, en anneaux numérotés (un point sans transmission n’est pas dessiné) ;
- le vaisseau, avec sa lecture : horloge de vol et distance à la planète en rayons.

Le cartouche de titre porte, en plus, le lien « Signal détecté // N transmissions personnelles » vers le Carnet de bord ; un focus dans le cartouche ramène la page à lui. La légende « Plan de vol » donne le survol, l’échelle des magnitudes de 0 à 5, la clé parcourue / tracée, et liste les transmissions sous leurs numéros. Sous la carte, le label « Carte II » suivi de la légende « Le survol : le Taureau et Orion à l’époque J2000… ».

Le défilement : même coque et même course que Trail. La caméra se rapproche du vaisseau, le suit de T+00:00 à la périapside en gardant la planète dans le cadre, et recule à l’arrivée ; les morceaux de trajectoire et les points de position s’allument au passage ; la lecture du vaisseau passe derrière lui avant le troisième point, puis cède la place à la marque de périapside à l’arrivée. La carte est préchargée pour un lecteur du thème Espace qui arrive sur l’accueil.

Le poster (mouvement réduit) : la trajectoire parcourue, les points allumés, le vaisseau à la périapside.

Formats compacts (largeur ≤ 900 px, ou rapport largeur/hauteur ≤ 4/5) : le vaisseau part 0,6 h avant le troisième point et traverse un cadre fixe, de près, sans lecture. Le titre passe au-dessus, la légende de la carte suit la scène.

Les deux scènes sont des modules chargés à part : un lecteur des thèmes clair et sombre ne les télécharge pas. Tant que le module n’est pas arrivé, la scène pose sa coque et son titre sans planche.

## Progression de lecture

La progression mesure le texte de l’article seul, du premier au dernier paragraphe.

| Largeur | `light`, `dark` | `mountain` (Trail) | `rocket` (Espace) |
| --- | --- | --- | --- |
| > 1180 px | carte de route : « Lecture » et pourcentage ; ligne sous l’en-tête | carte de route avec l’instrument Trail ; pas de ligne | carte de route avec l’instrument Espace ; pas de ligne |
| ≤ 1180 px (ou hauteur ≤ 520 px) | ligne sous l’en-tête | ligne sous l’en-tête | ligne sous l’en-tête |

La ligne fait 2 px de `--spot`, pend sous l’en-tête collant, a la largeur de la page et avance avec la lecture. Là où la carte de route est repliée, la ligne est la barre de progression accessible ; ailleurs c’est la tête de la carte, et la ligne n’en est qu’une image.

- **Instrument Trail** (200 × 84) : le profil altimétrique réel de l’itinéraire de la Planche I, sur une ligne de sol qui porte les sections de l’article en anneaux numérotés. Le coureur monte le profil à mesure de la lecture (distance linéaire avec la lecture) et passe sur chaque anneau quand sa section commence ; la ligne parcourue le suit en `--spot` ; la lecture donne l’heure, la distance et l’altitude de la planche à ce point.
- **Instrument Espace** (200 × 110) : la trajectoire de la Carte II en miniature, de T+00:00 à la périapside sous la planète, au-dessus d’une ligne de base qui porte les sections. Le vaisseau (le dessin de la scène) parcourt la trajectoire à vitesse régulière avec la lecture ; la lecture donne l’horloge de vol et la distance à la planète en rayons.

Les instruments ne sont téléchargés que par un lecteur Trail ou Espace sur grand écran. Leurs arrêts sont les mêmes anneaux que le sommaire : ouverts devant le lecteur, remplis une fois atteints, l’arrêt courant cerné d’encre. À l’impression, la ligne et la carte de route sont masquées.

## Mouvement et mouvement réduit

Le mouvement doit expliquer une progression. Il ne doit pas retarder l’accès au contenu.

- Durées : `--motion-fast` 0,15 s (changements de couleur au survol et au focus), `--motion-base` 0,28 s (passage d’une page à l’autre, en opacité), `--motion-slow` 0,55 s (arrivée tardive d’une carte) ; courbe `--motion-ease-standard`.
- Seuls bougent les deux scènes d’accueil et les instruments de lecture. Une caméra lit le défilement par un seul écouteur passif et une image d’animation, et n’écrit que des transformations et des opacités ; aucune mesure de mise en page n’a lieu pendant le défilement.
- Aucun filtre SVG, aucun `backdrop-filter`, aucun flou CSS ni mode de fusion sur une couche animée ou de grande taille.
- Les scènes Remotion des articles se lancent une fois arrivées près de la fenêtre, jouent une fois, et gardent leurs commandes.
- `prefers-reduced-motion: reduce` : aucune animation et des transitions quasi nulles, partout. Chaque scène d’accueil montre son poster ; chaque scène d’article montre son image fixe ; un instrument de lecture pose le coureur ou le vaisseau au début de la section en cours et passe d’arrêt en arrêt. Rien n’est perdu.

## Accessibilité et localisation

### Accessibilité

- tout texte atteint 4,5:1 (3:1 pour le grand texte et les bordures de contrôle), texte posé sur une scène compris ;
- le focus est un `outline` de 2 px en `--spot`, visible sur les quatre thèmes et en contraste forcé ; aucun piège au clavier ;
- chaque contrôle offre au moins 44 × 44 px (liens dans la prose exceptés), les champs font au moins 16 px sur téléphone ; pas de débordement horizontal à partir de 320 px ;
- un état n’est jamais porté par la couleur seule : nom et soulignement du thème courant, anneau cerné d’encre pour la section courante, mot ou glyphe dans les figures ;
- la couverture raster du header possède un texte alternatif localisé ; dans une entrée de l’index, la couverture répète le titre, qui est le lien de l’entrée : elle est décorative (`alt=""`) ;
- les SVG techniques `card` et `header` de fallback sont décoratifs et utilisent `aria-hidden="true"` ;
- la version `inline` possède un `title`, un `desc` et une légende ;
- les deux scènes d’accueil sont décoratives, à l’exception de leurs mots : le titre, le signal, la légende et la légende de la carte ;
- une scène animée ne prend jamais le focus du lecteur, ni quand elle démarre ni quand elle s’arrête ;
- un bloc de code ou un tableau qui déborde devient un groupe nommé et focusable ; s’il tient, il n’ajoute pas d’arrêt de tabulation ;
- les labels essentiels restent lisibles à `390px` de large ;
- les filtres, entrées, changements de langue et de thème restent utilisables au clavier.

### Localisation

Le texte d’un diagramme n’est pas dupliqué dans les fichiers MDX. `PostVisual` contient les versions française et anglaise de ses titres, descriptions, légendes et labels.

`ArticleDiagram` déduit automatiquement la locale active. Les versions FR et EN d’un même article doivent insérer le diagramme au même emplacement sémantique.

Les mots des scènes d’accueil sont traduits : légendes, labels, noms d’étoiles qui ont une forme française, format de l’heure. Les toponymes de la carte Trail restent en anglais dans les deux langues.

## Grammaire des diagrammes

### 1. Traces et flux

Une ligne principale représente le chemin utile à la compréhension : parcours, requête, signal, décision ou durée. Elle est en `--visual-line`.

Règles :

- une direction principale par diagramme ;
- un début et une fin identifiables ;
- des flèches seulement lorsqu’elles apportent une information de sens ;
- des embranchements réservés aux erreurs, alternatives ou escalades réelles.

### 2. Nœuds

Les nœuds représentent les états ou acteurs importants. Ce sont des rectangles à coins carrés : la feuille de style met à zéro le rayon de tout rectangle d’un diagramme ou d’une scène.

La couleur d’un nœud a une signification :

- couleur principale (`--visual-line`) : étape normale du système ;
- `ok` : sortie correcte ou objectif atteint ;
- `hot` : checkpoint, frontière ou décision humaine ;
- `danger` : arrêt, échec ou escalade.

### 3. Checkpoints

Les checkpoints relient le langage du trail à celui de l’ingénierie. Ils matérialisent une preuve, un contrôle, un jalon temporel ou un point de validation.

Un checkpoint ne doit jamais être purement décoratif. Sa présence signifie qu’une condition peut être vérifiée à cet endroit.

### 4. Frontières

Les cadres en pointillés représentent une limite de responsabilité ou de privilège : réseau client, runtime borné, fenêtre de course, périmètre d’exécution.

Une frontière doit être nommée. Elle indique explicitement ce qui est dedans, dehors ou contrôlé.

## Le système visuel éditorial

Le système est organisé en deux couches complémentaires :

- `src/shared/components/PostEditorialArt.tsx` fournit les couvertures
  éditoriales raster liées à chaque article ;
- `src/shared/components/PostVisual.tsx` fournit les SVG techniques et leurs
  figures accessibles dans le raisonnement de l'article.

Une couverture peut suggérer une situation, une tension ou une trajectoire. Un
diagramme doit expliquer une relation de système. La couverture ne remplace
jamais le diagramme.

### Médias dans l'article

`src/shared/components/ArticleMedia.tsx` ajoute une troisième couche, réservée
au corps des articles : des figures SVG animées qui montrent un changement dans
le temps, une pression, une répétition ou un passage de relais. Elles servent
notamment à illustrer le polling contre le SSE, les tempêtes de reconnexion, la
pression mémoire Redis, la backpressure, le debounce, la réconciliation CI, la
revue de code assistée par IA, la boucle Product OS et le cycle de vie d'un
document.

Ces figures ne sont pas utilisées dans l’index ni dans les headers. Elles restent
dans le même langage de tokens que les diagrammes techniques, mais leur rôle est
narratif : donner à une section dense un mouvement ou une pause contrôlée. Les
deux compositions de type meme sont originales, sans image, personnage, logo ou
texte repris d'une franchise ou d'un meme existant.

Contrat d'un média d'article :

- une idée temporelle ou une rupture de rythme doit être visible en quelques secondes ;
- la figure possède un `title`, un `desc` et une légende localisés ;
- l'état statique conserve l'information lorsque le mouvement est réduit ;
- aucune information indispensable ne dépend uniquement de l'animation ou de la couleur ;
- la version française et la version anglaise utilisent le même `mediaId` au même emplacement sémantique.

Exemple :

```mdx
<ArticleMedia mediaId="backpressure-propagation" />
```

### Scènes d'explication sur mesure

Une scène sur mesure (`src/features/posts/motion/bespoke/scenes/<id>.tsx`) est
une courte séquence Remotion de 8 à 20 secondes qui rend visible **un mécanisme
précis d'un article** : le bug, l'échange de protocole, la file qui se vide, la
frontière de décision. Lorsqu'un fichier porte l'identifiant d'une figure
existante (`visualId`, `mediaId`, `assetId`), il remplace automatiquement le
storyboard générique en trois étapes. `<MotionScene id="…" />` place une scène
supplémentaire à un endroit précis de l'article.

Contrat d'une scène :

- elle montre ce que les paragraphes voisins expliquent, avec les données, le
  code, les chiffres et le vocabulaire de l'article ; rien n'est inventé ;
- le mouvement a un sens : une donnée, un temps, une pression ou une
  responsabilité se déplace ; la forme préférée est l'avant/après ou le rejeu
  de la même entrée sous une règle modifiée ;
- deux canevas conçus séparément : large `960 × 420` et compact `540 × 520` ;
- une narration en 3 à 6 temps (`beats`) décrit ce qui est à l'écran ; elle
  sert aussi d'alternative textuelle dans le poster statique ;
- le poster (`posterFrame`) est le même dessin figé : mouvement réduit,
  impression, chargement ;
- couleurs uniquement par tokens (`--visual-*`, `--scene-*`), sens toujours
  doublé d'un mot ou d'un glyphe ;
- tous les mots à l'écran sont localisés, sauf code et identifiants.

Langage visuel des scènes : celui des pages du carnet. Les acteurs sont des
cartes sur le passe-partout (`--scene-card`), dans un cadre fin, leur ton porté
par le bord et un filet de 2 px en tête ; les structures sont des filets de 1 à
1,5 px ; les verdicts et mesures sont des puces ; le code est un bloc de code de
la page (`CodeBlock` : filet d'encre en haut, filet fort en bas, titre dans la
tête, les quatre couleurs de coloration de l'article). Encres à plat et coins
carrés : ni dégradé, ni halo lumineux, ni ombre ; un aplat est une teinte
(`tint()`), un halo est un disque de papier. À chaque instant, un seul élément
porte la couleur à pleine intensité : la couleur est un événement, pas une
décoration. Le mouvement montre les objets qui voyagent (paquet avec traîne,
carte qui rejoint sa destination, lien qui transporte un flux) plutôt que des
flèches qui apparaissent.

Chaque thème donne son papier à la même scène, sans en changer le sens : le
fond (`Backdrop`) dessine le papier, avec des courbes de niveau fixes en
`mountain` et une carte d'étoiles en `rocket`. Une scène peut ajouter une
touche décorative propre aux thèmes `light`, `mountain` ou `rocket`
(`scene-only-<thème>`), jamais une information.

Le guide d'écriture et la boîte à outils sont décrits dans
`src/features/posts/motion/bespoke/README.md`. La page de développement
`/blog/scene-lab.html?id=<id>` affiche chaque temps d'une scène par thème et
par canevas.

### Artwork de couverture

Les couvertures sont utilisées dans le dernier article, les vignettes de
l’index, le Carnet de bord Rocket, l’article recommandé et le header de
l'article. Elles sont montées en planches (passe-partout et cadre fin) sur les
quatre papiers. Elles doivent respecter les invariants suivants :

- une idée focale immédiatement identifiable et reliée au sujet de l'article ;
- une composition lisible à la taille d'une vignette, avec un cadrage robuste sur
  desktop et mobile ;
- une finition éditoriale cohérente, sans accumulation d'objets ou de symboles
  génériques ;
- une influence manga, cartoon, pixel art, sport ou pop culture seulement si
  l'image reste originale ; aucun personnage, logo, slogan ou élément de
  franchise reconnaissable ne doit être copié ;
- aucun texte lisible généré dans l'image : le titre et le sous-titre restent
  dans l'interface ;
- un texte alternatif anglais et français décrivant le sujet visuel, sans
  prétendre décrire un diagramme technique qui n'est pas présent ; ce texte
  sert aussi de légende aux planches du dernier article et du header.

Les sources sont optimisées en AVIF, WebP et JPEG sous
`src/assets/images/posts/editorial/`. Le composant utilise `<picture>` pour
servir la variante adaptée à la largeur rendue de chaque placement, le
chargement est différé dans les listes et prioritaire dans le header. Une
couverture préparée pour un article en brouillon reste invisible tant que le
frontmatter ne le rend pas public.

### Choix du langage visuel

| Contexte | Composant | Langage attendu |
| --- | --- | --- |
| Entrée de l’index, dernier article ou header d'article | `PostEditorialArt` | Image éditoriale montée en planche, une idée forte, cadrage mémorable |
| Architecture, protocole, workflow, sécurité ou fiabilité dans l'article | `ArticleDiagram` / `PostVisual` | SVG technique, relations explicites, checkpoints et frontières |
| Évolution dans le temps, pression, répétition ou pause narrative | `ArticleMedia` | SVG animé, mouvement court, légende et fallback statique |
| Article sans couverture mappée | `PostVisual` | Fallback topographique ou visuel système existant |

Tous les visuels techniques utilisent un `viewBox` commun de `900 × 480`. Cela
permet de réutiliser la même géométrie dans trois contextes sans maintenir trois
illustrations différentes.

### Variante `card`

Objectif : identifier rapidement l’article dans une liste.

- vignette de 142 px de large dans l’index (96 px sur téléphone), planche de
  440 px pour le dernier article, 300 px pour l’article recommandé ;
- la couverture éditoriale utilise un cadrage `cover` et un point focal stable ;
- lorsqu'aucune couverture n'est mappée, `PostVisual` fournit le fallback
  système ;
- les SVG de fallback sont décoratifs avec `aria-hidden="true"` ;
- aucun texte indispensable ne doit être présent uniquement dans cette version.

### Variante `header`

Objectif : ouvrir l’article par une image, sous son titre.

- planche de la largeur de la mesure, sous le titre et le sous-titre, dans la
  colonne de texte, sur desktop comme sur mobile ;
- couverture éditoriale ou géométrie technique complète selon le mapping ;
- le visuel reste secondaire au titre, aux métadonnées et au résumé ;
- pour un SVG décoratif, `aria-hidden="true"` est correct car le titre et
  l'article portent déjà le sens.

### Variante `inline`

Objectif : être une figure éditoriale autonome dans le raisonnement de l’article.

- ratio actuel `15 / 8` ;
- rendu dans un élément `figure` avec `figcaption` ;
- SVG exposé comme image accessible ;
- `title`, `desc` et légende localisés ;
- insertion au moment exact où l’article introduit le système représenté.

La hiérarchie est donc : **reconnaître sur la couverture, situer dans le
header, comprendre dans la figure technique et le texte de l'article**.

## Diagrammes pilotes

### Boucle IA bornée

Identifiant : `bounded-ai-loop`

Lecture principale :

```text
Intention → Exécution IA → Preuve → Gate humain → Action
                              └→ Contrôle échoué → STOP / ESCALADE
```

La frontière en pointillés représente un runtime borné à moindre privilège. L’action est placée après la validation humaine. La branche d’échec sort explicitement de la trajectoire normale.

Ce schéma encode une position éditoriale : l’IA accélère la proposition et la preuve, mais ne supprime pas la responsabilité humaine.

### Canal SSE sortant

Identifiant : `sse-outbound-channel`

Lecture principale :

```text
Réseau client → HTTPS sortant → Pare-feu → Control plane
Agent client  ← Flux SSE + événements ←──────────────┘
Déconnexion → Backoff + jitter → Reconnexion
```

Le pare-feu est une frontière physique et opérationnelle. La connexion est initiée par le client. Le heartbeat matérialise la santé du canal ; le chemin inférieur décrit le comportement de récupération.

### Profil d’endurance trail

Identifiant : `trail-endurance-profile`

Le profil de terrain occupe la partie supérieure. L’échelle temporelle met ensuite en regard :

- la limite d’environ quatre heures de GPS de la montre généraliste décrite dans l’article ;
- la fenêtre cible de treize à quinze heures ;
- la couverture complète de cette fenêtre par l’outil sport.

Le schéma ne compare pas des listes de fonctionnalités. Il montre l’écart entre une contrainte opérationnelle et la capacité nécessaire pour atteindre l’objectif.

## Fallback topographique

Un article sans couverture éditoriale mappée, ou sans `visualId` exploitable,
reçoit automatiquement un motif topographique calculé à partir de son slug.

Propriétés :

- déterministe : un même slug produit toujours le même motif ;
- distinctif : deux slugs différents produisent des parcours différents ;
- sans ressource raster ;
- cohérent avec les tokens du thème actif ;
- décoratif dans l’index et les headers.

Le fallback garantit la cohérence de la liste complète sans imposer la création
immédiate d'une couverture raster ou d'un diagramme dédié pour chaque article.
Il ne remplace pas une figure `inline` lorsque le raisonnement de l'article
nécessite une représentation technique précise.

## Ajouter un visuel à un article

### Utiliser un diagramme existant

Ajouter l’identifiant au frontmatter :

```yaml
visualId: "bounded-ai-loop"
```

Puis insérer la figure dans les versions française et anglaise :

```mdx
<ArticleDiagram visualId="bounded-ai-loop" />
```

Le même visuel sera automatiquement utilisé dans l’index et le header lorsque l’article n’a pas de couverture éditoriale.

### Conserver le fallback

Ne pas ajouter `visualId`. Le motif topographique du slug sera utilisé automatiquement. Il ne faut pas déclarer un identifiant générique artificiel.

### Créer un nouveau diagramme

1. Ajouter l’identifiant dans `postVisualIds`.
2. Ajouter les textes FR et EN dans `VISUAL_COPY`.
3. Construire le SVG dans le `viewBox` commun `900 × 480`.
4. Prévoir une version compacte via la prop `compact`.
5. Utiliser uniquement les tokens `--visual-*`.
6. Vérifier les variantes `card`, `header` et `inline`.
7. Ajouter les tests de schéma, localisation et accessibilité.
8. Vérifier visuellement les quatre thèmes à `1440 × 900` et `390 × 844`.

## Critères de qualité d’un nouveau diagramme

Un diagramme peut être ajouté si toutes les réponses suivantes sont positives :

- Représente-t-il une idée centrale de l’article ?
- Peut-on identifier son flux principal en moins de trois secondes ?
- Les contraintes et frontières importantes sont-elles explicites ?
- Chaque couleur a-t-elle une fonction stable ?
- La version compacte reste-t-elle reconnaissable ?
- La légende ajoute-t-elle du sens sans répéter le titre ?
- Le diagramme est-il compréhensible en français et en anglais ?
- Reste-t-il lisible dans les quatre thèmes et sur mobile ?
- Son état accessible transmet-il la même information que son état visuel ?

Si le diagramme ne fait qu’illustrer le sujet sans structurer une idée, le fallback topographique est préférable.

## À faire et à éviter

### À faire

- montrer des relations, des limites et des preuves ;
- conserver une direction de lecture nette ;
- réutiliser l’anneau numéroté pour tout ce qui est une étape atteignable ;
- mettre les notes, dates et labels dans la marge ;
- privilégier les SVG natifs, versionnables et accessibles ;
- utiliser les thèmes comme quatre papiers d’un même carnet ;
- réduire le détail dans les vignettes plutôt que réduire arbitrairement tout le SVG.

### À éviter

- ajouter une illustration sans relation avec le raisonnement ;
- utiliser des photos génériques de code, de montagne ou de robotique ;
- multiplier les palettes et styles de traits par article ;
- surcharger un diagramme avec tout le contenu de l’article ;
- utiliser une animation pour compenser une hiérarchie peu claire ;
- encoder succès, danger ou progression uniquement par couleur ;
- créer des textes de diagramme différents entre le header et la figure inline.

## Ce qui ne doit pas revenir

Cette direction a retiré les éléments suivants ; ils ne doivent pas être réintroduits :

- les familles Space Grotesk et Manrope, et toute troisième famille ;
- les noms de tokens de la direction précédente (`--text-primary`, `--accent-*`, `--surface-*`, `--card-*`, `--shadow-*`, `--content-width`…), `--visual-line-secondary` et la classe `scene-only-dark` ;
- la feuille `highlight.js/styles/github-dark.css` et tout éditeur sombre pour le code ;
- les ombres portées, les halos lumineux, les dégradés de couleur, le texte en dégradé, les panneaux vitrés et le flou d’arrière-plan ;
- les cartes arrondies et cernées, les pastilles et les boutons en pilule ;
- plusieurs couleurs d’accent dans un même thème ;
- la vallée alpine vue de côté et le parallax en couches de la scène Trail ;
- la scène de lancement de la fusée (champ d’étoiles et nébuleuse, astéroïdes, traînée et marqueur d’arrivée, fichiers `rocket_camera_*.svg`) ;
- les anciennes progressions de lecture : la montagne en lacets dans la marge, la fusée qui décolle avec poussière et orbite autour de la lune.

## Cartographie de l’implémentation

| Responsabilité | Fichier principal |
| --- | --- |
| Polices | `src/styles/fonts.css`, `index.html` (préchargement) |
| Tokens des quatre thèmes | `src/styles/tokens.css` ; couleurs du premier rendu dans `index.html` et `THEME_COLORS` de `src/app/providers/ThemeProvider.tsx` |
| Réinitialisation, liens, focus, labels, anneau | `src/styles/base.css` |
| En-tête, sélecteurs, pied de page, pages d’erreur | `src/styles/shell.css`, `src/shared/components/GlobalHeader.tsx`, `ThemeSwitcher.tsx`, `LanguageSwitcher.tsx`, `SiteFooter.tsx` |
| Accueil : page de titre, dernier article, index, découverte, Carnet de bord | `src/styles/home.css`, `src/features/posts/PostListPage.tsx`, `PostIndexList.tsx`, `MastheadSketch.tsx`, `RocketLogbook.tsx` |
| Pages secondaires (thèmes, à propos) | `src/styles/topics.css`, `src/styles/about.css` |
| Article : header, prose, code, tableaux, sommaire, fin | `src/styles/article.css`, `src/shared/components/PostHeader.tsx`, `src/features/reading/TableOfContents.tsx`, `src/features/posts/PostEnd.tsx` |
| Diagrammes, fallback et localisation | `src/shared/components/PostVisual.tsx` |
| Couvertures | `src/shared/components/PostEditorialArt.tsx` |
| Figures et leurs cadres | `src/styles/figures.css`, `src/features/posts/motion/SceneControls.tsx` |
| Scènes Remotion sur mesure | `src/features/posts/motion/bespoke/`, `src/styles/article-scenes.css` |
| Identifiants et types | `src/features/posts/content/types.ts` |
| Validation frontmatter | `src/features/posts/content/schema.ts` |
| Hero des quatre thèmes | `src/shared/components/ParallaxHero.tsx`, `src/shared/components/parallax/SceneStages.tsx`, `src/styles/home.css` |
| Scène Trail (planche, carte, trajet, caméra) | `src/styles/scene-trail.css`, `src/shared/components/parallax/TrailHero.tsx`, `TrailPlate.tsx`, `MountainScene.tsx`, `trailJourney.ts`, `trailLayout.ts`, `useMultiplaneCamera.ts` |
| Géométrie Trail | `scripts/generate-mountain-scene.mjs`, `scripts/trail-map/` → `mountainSceneGeometry.ts`, `trailRoute.ts` |
| Scène Espace (carte, trajectoire, vaisseau, caméra) | `src/styles/scene-space.css`, `src/shared/components/parallax/SpaceHero.tsx`, `SpacePlate.tsx`, `SpaceChart.tsx`, `spaceJourney.ts`, `useRocketCamera.ts`, `src/shared/components/rocket/RocketShipArtwork.tsx` |
| Géométrie Espace | `scripts/generate-space-scene.mjs`, `scripts/space-chart/` → `spaceChartGeometry.ts`, `spaceCourse.ts` ; licence des données dans `THIRD_PARTY_NOTICES.md` |
| Défilement des scènes, cartouche de titre | `src/shared/components/parallax/useCinematicScroll.ts`, `stageCopy.ts` |
| Chargement des scènes | `src/shared/components/parallax/loadSceneHeroes.ts`, `loadMountainScene.ts`, `loadSpaceScene.ts`, `src/app/preloadHeroScene.ts`, `src/app/preloadSpaceScene.ts` |
| Progression de lecture | `src/styles/reading.css`, `reading-trail.css`, `reading-space.css`, `src/features/reading/ReadingProgressBar.tsx`, `TrailReadingDevice.tsx`, `SpaceReadingDevice.tsx`, `DeviceStops.tsx` |
| Adaptation mobile | dans la feuille de chaque surface |

## Invariant final

Toute évolution doit renforcer cette lecture : le blog observe des systèmes complexes, rend leurs contraintes visibles et trace un chemin praticable à travers eux.

La DA est réussie lorsque, avant même de lire le titre, une page semble appartenir au même carnet : un papier, une encre, un seul accent, des filets à la place des boîtes, des notes dans la marge et des anneaux numérotés pour chaque étape.
