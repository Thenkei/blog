# Direction artistique — Atlas

## Statut du document

Ce document est la référence de direction artistique du blog. Il décrit la
variante « Atlas » telle qu’elle est construite, et ce qui doit rester stable
lorsque de nouveaux articles, figures, thèmes ou composants sont ajoutés.

Les règles visuelles sont des invariants. Les valeurs, dimensions, composants
et chemins de fichiers décrivent l’implémentation actuelle : ils peuvent
évoluer tant que ces invariants sont préservés, et ce document doit alors être
mis à jour dans le même changement.

## Idée directrice

Le blog est un **atlas de terrain des systèmes** : une seule publication en
quatre éditions (Clair, Sombre, Trail, Espace), composée dans une seule serif à
taille optique sur un papier chaud, avec des filets au lieu de boîtes et un
seul ornement, l’anneau et le point d’un checkpoint.

Les deux thèmes signature sont dessinés comme des planches de cet atlas :

- **Planche I, Trail** : une lithographie d’un parcours de 100 km qui monte
  vers un col aux premières lueurs ;
- **Planche II, Espace** : une carte céleste avec le survol tracé d’une
  planète à anneaux.

Le même langage de trait (filet, anneau, tiret, hachure, graduation) passe dans
la carte de l’en-tête des thèmes Clair et Sombre, les figures des articles, la
table des matières et l’instrument de progression de lecture : les quatre
thèmes se lisent comme un seul système.

L’accueil est un index éditorial (en-tête, article à la une, trois cartes, un
registre groupé par mois). L’article est une page de revue : un résumé, des
légendes en marge, des figures, tableaux et listings dans un même cadre.

La personnalité vient de la soustraction : un accent par thème, deux familles
de caractères, aucun effet.

## Principes

1. **Le filet avant la boîte.** Les blocs sont séparés par des filets, jamais
   par des cartes levées, des fonds teintés ou des ombres.
2. **Un seul ornement.** L’anneau et le point (le checkpoint) marquent la
   marque du site, la position du lecteur, les intertitres, les sections
   atteintes et les étapes des planches. Il n’y en a pas d’autre.
3. **Un accent par thème.** L’accent porte les liens, le focus, l’état courant
   et le chemin parcouru. Le thème Trail ajoute un signal (`--signal`) réservé
   au fanion du col et au danger.
4. **La typographie fait la hiérarchie.** Taille, graisse, italique et
   capitales espacées distinguent les rôles ; la couleur et les cadres ne
   viennent qu’ensuite.
5. **Angles droits.** Aucun rayon, sauf 2 px pour le code inline et 50 % pour
   les anneaux et les points.
6. **Le défilement ne change que `transform` et `opacity`.** Aucune
   propriété qui demande une mise en page ou une repeinture complète n’est
   animée au défilement.
7. **Le sens ne dépend jamais de la couleur seule.** Un état porte aussi une
   forme (anneau plein ou creux, trait, soulignement) ou un mot.

## Les quatre thèmes

Les thèmes changent l’encre, le papier et l’accent, pas la signification des
composants partagés. Les identifiants techniques restent `light`, `dark`,
`mountain` et `rocket` (`data-theme` sur la racine) ; les noms affichés sont
Clair, Sombre, Trail et Espace (Light, Dark, Trail, Space en anglais).

| Thème | Papier | Accent | Page d’accueil |
| --- | --- | --- | --- |
| `light` — Clair | papier chaud | brun de rouille | en-tête avec carte en courbes de niveau |
| `dark` — Sombre | papier nocturne brun-noir | ambre | même en-tête que Clair |
| `mountain` — Trail | vert profond | or pâle, signal corail | Planche I |
| `rocket` — Espace | bleu nuit | or clair | Planche II, puis le Carnet de bord |

### Palettes

Valeurs de `src/styles/tokens.css`. Les contrastes WCAG sont ceux du compte
rendu du designer, recalculés sur les valeurs de l’arbre : le premier est
mesuré sur `--paper`, le second sur `--paper-2`. Pour les filets, le contraste
est mesuré sur `--paper`. Pour `--mark`, c’est celui de `--ink` posé sur la
marque.

| Token | Clair | Sombre | Trail | Espace |
| --- | --- | --- | --- | --- |
| `--bg-color` (= `--paper`) | `#f5f0e6` | `#171614` | `#0e1e1b` | `#080c15` |
| `--paper-2` | `#ece6d8` | `#201f1c` | `#142925` | `#0e1420` |
| `--ink` | `#1c1a16` — 15,30 / 13,96 | `#ebe5d8` — 14,41 / 13,13 | `#ece6d4` — 13,80 / 12,26 | `#eeece4` — 16,53 / 15,58 |
| `--ink-2` | `#4a453c` — 8,37 / 7,64 | `#bdb6a8` — 8,97 / 8,18 | `#b7c0b2` — 9,18 / 8,15 | `#b6bcc9` — 10,27 / 9,68 |
| `--ink-3` | `#6a6458` — 5,17 / 4,72 | `#958e80` — 5,56 / 5,07 | `#8ea097` — 6,25 / 5,55 | `#8a93a6` — 6,34 / 5,97 |
| `--rule` | `#d2cec5` — 1,38 | `#393733` — 1,52 | `#323e39` — 1,54 | `#2d3036` — 1,48 |
| `--rule-2` | `#b4b0a8` — 1,90 | `#57544f` — 2,40 | `#515a53` — 2,41 | `#4d4f53` — 2,38 |
| `--rule-strong` | `#1c1a16` — 15,30 | `#a8a295` — 7,12 | `#a3ad9f` — 7,40 | `#9da4b3` — 7,82 |
| `--accent` | `#8a3f17` — 6,59 / 6,02 | `#e0a070` — 8,12 / 7,40 | `#e2c58b` — 10,32 / 9,17 | `#ead7a4` — 13,74 / 12,95 |
| `--signal` | = `--accent` | = `--accent` | `#f0a58a` — 8,57 / 7,61 | = `--accent` |
| `--mark` | `#e6d5c5` — 12,15 | `#4a3a2c` — 8,66 | `#3d4a3a` — 7,52 | `#3a3a36` — 9,66 |
| `--visual-danger` | `#a3282d` | `#f08f86` | `var(--signal)` | `#ff9488` |
| `--visual-ok` | `#2b6a4d` | `#93cfa3` | `#a5d6a0` | `#8fd3a8` |

`color-scheme` vaut `light` pour Clair et `dark` pour les trois autres.

Rôles :

- `--ink` : texte, titres, filet fort du thème Clair ;
- `--ink-2` : sous-titres, résumés, cellules de tableau, chaînes du code ;
- `--ink-3` : métadonnées, commentaires du code, tirets de liste, placeholder ;
  au-dessus de 4,5:1 sur les deux papiers dans les quatre thèmes ;
- `--rule` : filet fin entre éléments ; `--rule-2` : filet de séparation plus
  marqué (en-têtes de tableau, tracé de la table des matières) ;
- `--rule-strong` : filet qui ouvre ou ferme un bloc (registre, listing,
  tableau, en-tête d’article) ; dans les thèmes sombres, ce token remplace un
  filet d’encre trop brillant ;
- `--mark` : fond de la sélection de texte.

Tokens dérivés : `--paper` (= `--bg-color`), `--hairline`, `--hairline-2`,
`--hairline-strong` (filets de 1 px dans les trois couleurs de filet),
`--hairline-field` (1 px en `--ink-3`, le soulignement des champs),
`--focus-outline` (2 px plein en `--accent`) et `--focus-ring`.

La couleur de la page apparaît en quatre endroits, qui doivent rester
identiques : `src/styles/tokens.css`, le script et le style inline de
`index.html` avec la balise `theme-color`, `THEME_COLORS` dans le
`ThemeProvider`, et le manifeste de `vite.config.ts` (`#f5f0e6`).

### Contrat du Carnet de bord Espace

Le thème `rocket` porte une exception éditoriale assumée : il ouvre un
**Carnet de bord** de textes personnels qui n’apparaît dans aucun autre thème.

- le frontmatter `visibility: rocket` est distinct de `draft` ;
- les transmissions sont montées conditionnellement en React, jamais seulement
  masquées en CSS ;
- liste, recherche, tags, topics, recommandations, navigation et routes directes
  appliquent tous le même scope de visibilité ;
- RSS et sitemap restent publics et excluent les transmissions ;
- les pages de transmission émettent `noindex, nofollow, noarchive` ;
- cette exclusivité est un Easter egg d’interface et de SEO, pas une barrière de
  confidentialité sur un site statique.

### Couleurs des figures

Les couleurs des diagrammes proviennent uniquement des tokens suivants, dérivés
des tokens de page :

| Token | Valeur |
| --- | --- |
| `--visual-ink` | `--ink` |
| `--visual-muted` | `--ink-3` |
| `--visual-line` | `--ink-2` |
| `--visual-line-secondary` | `--visual-ok` |
| `--visual-grid` | `--rule` |
| `--visual-surface` | `--bg-color` |
| `--visual-surface-strong` | `--paper-2` |
| `--visual-hot` | `--accent` |
| `--visual-danger` | propre à chaque thème (tableau ci-dessus) |
| `--visual-ok` | propre à chaque thème (tableau ci-dessus) |

`--visual-ok` porte la sortie correcte et reste distinct de `--visual-hot`
(checkpoint) dans les quatre thèmes. Les scènes Remotion lisent les tokens
`--scene-*` de `src/styles/article-scenes.css`, eux aussi dérivés des tokens de
page.

Un diagramme ne doit pas introduire sa propre palette en dur, sauf nécessité
sémantique validée et déclinée dans les quatre thèmes.

## Typographie

Deux familles, servies par les paquets `@fontsource-variable/source-serif-4` et
`@fontsource/ibm-plex-mono` et déclarées dans `src/styles/fonts.css` (dix
fichiers `woff2`, `font-display: swap`, sous-ensembles latin et latin-ext) :

| Police | Tokens | Usage |
| --- | --- | --- |
| `Source Serif 4` (variable, axe de taille optique, graisses 200 à 900, romain et italique) | `--font-display`, `--font-main` | Tout le texte : titres, lecture, interface, étiquettes |
| `IBM Plex Mono` (400, 400 italique, 500) | `--font-mono` | Code, mesures : pourcentages de lecture, compteurs, indices des temps d’une figure |

`--font-display` et `--font-main` désignent la même famille : l’axe de taille
optique dessine la coupe de titrage à partir du corps. Les titres utilisent
`--font-display`, le texte et l’interface `--font-main`.
`font-synthesis: none` interdit au navigateur de fabriquer un gras ou un
italique. `index.html` précharge le fichier latin romain de Source Serif 4.

Le compte rendu du designer donne les coûts de ce choix : la police n’a ni
petites capitales ni flèches. Les étiquettes sont donc des capitales espacées,
et les flèches sont des SVG inline (`ArrowIcon`).

### Échelle

Graisses : 300 (`--fw-light`), 400 (`--fw-regular`), 500 (`--fw-medium`),
600 (`--fw-strong`).

| Rôle | Bureau | ≤ 900 px | Usage |
| --- | --- | --- | --- |
| `nameplate` | 104 / 1, 300, −0,022 em | 58 | Nom du site dans l’en-tête d’accueil |
| `h1` | 52 / 1,08, 300 | 35 / 1,12 | Titre d’article et de page |
| `lead` | 48 / 1,07, 300 | 33 / 1,1 | Titre de l’article à la une |
| `h2` | 34 / 1,18, 400 | 27 | Intertitres d’article, titres de section |
| `h3` | 25 / 1,3 | 22 | Sous-intertitres (italique) |
| `title` | 25 / 1,22 | 21 | Titres du registre |
| `abstract` | 25 / 1,42, 300 | 21 / 1,45 | Résumé en tête d’article |
| `subtitle` | 24 / 1,36, 300 | 20 | Sous-titres (italique) |
| `quote` | 26 / 1,36, 300 | 22 | Citations et passages mis en avant |
| `body` | 20 / 32 | 18 / 29 | Texte courant |
| `ui` | 17 / 1,5 | 16 | Navigation, champs, métadonnées |
| `note` | 15,5 / 1,46 | 16 | Légendes, notes |
| `label` | 11,5 / 1,4, 600, +0,15 em | 12,5, +0,13 em | Étiquettes en capitales espacées |
| `code` | 15 / 25 | 14,5 / 23 | Listings |
| `mono-inline` | 0,84 em | 0,89 em | Code dans le texte |
| `scene-label` | 12,5 px | — | Texte posé sur les planches |

Chaque rôle a ses tokens `--fs-*`, `--lh-*`, `--fw-*` et `--ls-*`. Une
nouvelle surface emploie un rôle existant ; elle n’en invente pas.

Règles :

- pas de monospace pour un paragraphe ni pour une étiquette de l’interface : la
  mono mesure, elle ne décore pas (dans les scènes des articles, les mesures et
  verdicts sont en capitales mono) ;
- les étiquettes sont en capitales espacées, en 600, jamais en petites
  capitales simulées ;
- les éléments d’une ligne de métadonnées sont séparés par un point médian
  (`·`) ;
- les guillemets sont « » avec espaces insécables en français et “ ” en
  anglais (`typesetText`).

## Grille et espacement

- Conteneur `--container` : 1200 px, 12 colonnes, gouttière `--gutter` de 32 px
  (20 px à ≤ 900 px), marge latérale `--pad` : `clamp(20px, 8.3333vw, 120px)`.
- Échelle d’espacement `--s1` à `--s9` : 4, 8, 16, 24, 32, 48, 64, 96, 128 px.
  Aucun espacement hors de cette échelle sans raison écrite dans la feuille.
- Article : trois colonnes, un rail (`--rail`, 220 px), la mesure (`--measure`,
  640 px ; 580 px à ≤ 900 px) et une marge (`--margin`, 220 px), séparées par
  `--gap` (60 px). Ces largeurs deviennent fluides à ≤ 1439 px ; à ≤ 1279 px le
  rail passe à 190 px et l’écart à 44 px. Le rail n’existe qu’à partir de
  1041 px.
- En-tête global : `--header-h` vaut 64 px, 56 px à ≤ 900 px, 94 px (deux
  lignes) à ≤ 819 px.

## Langage du trait

- **Filets.** `--rule-w` vaut 1 px. Filet fin (`--hairline`) entre éléments,
  filet fort (`--hairline-strong`) pour ouvrir ou fermer un bloc. Aucune
  bordure de boîte.
- **Anneau et point.** Anneau de `--ring-w` (1,3 px), point plein au centre.
  C’est la marque du site (`BrandMark`, `public/favicon.svg`), la position du
  lecteur et l’ornement des intertitres.
- **Marque de l’élément courant.** `--mark-w` (2 px) ou un filet d’accent de
  1 à 2 px : onglet actif, entrée de navigation courante, thème et langue
  choisis.
- **Étiquettes.** Rôle `label` : capitales espacées en `--ink-3` ou `--ink`.
- **Liens.** Encre `--ink`, soulignement d’accent de 1 px à 0,36 em
  (`--underline-offset`), 2 px au survol.
- **Champs.** Pas de cadre : un soulignement `--hairline-field`. Au focus, le
  soulignement passe à l’accent et s’épaissit (`box-shadow: 0 2px 0` en accent).
- **Focus.** `outline` de 2 px plein en accent, décalé de 3 px, sans rayon,
  sur tout élément focusable (`base.css`). Dans l’en-tête, le contour est
  intérieur (décalage −3 px).
- **Sélection.** Fond `--mark`.
- **Rayons.** `--radius: 0` ; `--radius-code: 2px` pour le code inline ;
  `--radius-round: 50%` pour les anneaux et les points. Le seul autre rayon de
  l’arbre est 1 px, sur la face focusable d’un thème dans le sélecteur.

## Grammaire des figures

### 1. Courbes de niveau

Les courbes de niveau donnent le relief de la carte de l’en-tête Clair/Sombre,
de la Planche I, des pages d’erreur et du fallback des articles sans
couverture. Elles sont fines, non interactives, avec une courbe maîtresse
régulière, et ne concurrencent jamais le texte.

### 2. Traces et flux

Une ligne principale représente le chemin utile à la compréhension : parcours,
requête, signal, décision ou durée.

- une direction principale par diagramme ;
- un début et une fin identifiables ;
- des flèches seulement lorsqu’elles apportent une information de sens ;
- des embranchements réservés aux erreurs, alternatives ou escalades réelles.

Le chemin prévu est un tiret ; le chemin parcouru est un trait plein en accent.

### 3. Nœuds

Les nœuds représentent les états ou acteurs importants. Ils utilisent des
formes simples à angles droits (`rect` sans `rx`).

La couleur d’un nœud a une signification :

- `--visual-line` : étape normale du système ;
- `--visual-ok` : sortie correcte ou objectif atteint ;
- `--visual-hot` : checkpoint, frontière ou décision humaine ;
- `--visual-danger` : arrêt, échec ou escalade.

### 4. Checkpoints

Les checkpoints relient le langage du trail à celui de l’ingénierie. Ils
matérialisent une preuve, un contrôle, un jalon temporel ou un point de
validation. Ils sont dessinés en anneau (creux tant qu’ils ne sont pas
atteints, pleins ensuite).

Un checkpoint ne doit jamais être purement décoratif. Sa présence signifie
qu’une condition peut être vérifiée à cet endroit.

### 5. Frontières

Les cadres en pointillés représentent une limite de responsabilité ou de
privilège : réseau client, runtime borné, fenêtre de course, périmètre
d’exécution.

Une frontière doit être nommée. Elle indique explicitement ce qui est dedans,
dehors ou contrôlé.

## Composants

### En-tête et sélecteur d’apparence

`src/shared/components/GlobalHeader.tsx`, `src/styles/shell.css`.

- Collant, opaque, fermé par un filet fin. Trois dispositions : une ligne de
  64 px au-delà de 900 px, une ligne de 56 px de 820 à 900 px, deux lignes
  (94 px) en dessous de 820 px.
- Marque : `BrandMark` (anneau et point de 30 × 16 posés sur un filet, cœur en
  accent) suivi du nom en 19 px, graisse 500.
- Navigation en 17 px, 32 px entre les entrées (24 px à ≤ 900 px). L’entrée
  courante et le survol de la marque portent un filet d’accent de 1 px.
- De courts séparateurs verticaux de 18 px en `--hairline-2` isolent les
  groupes.

Le sélecteur d’apparence (`ThemeSwitcher.tsx`) présente les quatre thèmes en
ligne, sous la forme d’un groupe de boutons radio natifs : Clair, Sombre,
Trail, Espace. Chaque thème est un glyphe de 20 px (soleil, lune, sommet et
fanion, planète à anneau) dans une cible de 40 × 44 px (44 × 44 avec un
pointeur grossier ou à ≤ 900 px). Le bouton radio natif est posé, transparent,
sur la face ; le nom est visuellement masqué et repris en `title`. Le thème
choisi porte un filet d’accent de 1,5 px sous le glyphe.

Il n’y a ni menu à ouvrir ni popover à fermer. Le groupe est un seul arrêt de
tabulation, les flèches passent d’un thème à l’autre et le choix est conservé
pendant la navigation. Comme les flèches appliquent le thème, changer de thème
ne doit jamais décharger la page : une transmission du thème Espace déjà
affichée le reste quand le lecteur passe à un autre thème. Un clic ou un
toucher choisit un thème sans y laisser le focus : la flèche suivante fait
défiler la page. Au clavier, le focus reste sur le groupe.

Sur l’accueil, `ThemeSwitchPlace` garde la place du lecteur quand le thème
change la hauteur de l’en-tête de page : au niveau de la scène, le lecteur
reste à la scène ; dans le Carnet de bord, il arrive sur la liste qui le
suivait ; plus bas, le bloc au milieu de la fenêtre ne bouge pas.

### Sélecteur de langue

`LanguageSwitcher.tsx` : deux `button.lang-btn` avec `aria-pressed`. Le code
(`EN`, `FR`) est affiché en 12,5 px, 600, espacé de 0,12 em (13 px à
≤ 900 px), avec le même filet d’accent de 1,5 px que le thème choisi. Le nom de
la langue, dans sa propre langue (`English`, `Français`), est le contenu réel
du bouton ; il est visuellement masqué. Il ne doit jamais être masqué par
`display: none` : le code est `aria-hidden`, et le bouton n’aurait plus de nom.

Tous les liens sont construits depuis la locale active. Une page française ne
doit jamais introduire silencieusement un lien `/en`.

### En-tête d’accueil Clair et Sombre

`src/styles/home.css`, `src/features/posts/masthead/`.

- Surtitre (`header.subtitle`) en étiquette, nom du site sur une ligne dans le
  rôle `nameplate` (de 32 à 104 px selon la largeur du conteneur), chapeau de
  18 à 22 px, l’ensemble fermé par un filet fort.
- Au-delà de 900 px, la carte est posée à droite ; en dessous, elle devient un
  bandeau (600:266, 300 px au plus) sous le texte, sans étiquettes ni échelle.
  Une requête de conteneur masque aussi les chiffres et l’échelle quand la
  carte devient trop étroite.
- La carte : 19 niveaux de courbes, une courbe maîtresse toutes les quatre,
  sommets en triangles, le parcours en accent (1,5 px, tiret 7 5, gainé de
  papier), graduations tous les 5 km et plus longues tous les 10 km, anneaux
  des points de contrôle (l’anneau de départ en tirets), mât et fanion du col
  en `--signal`, étiquettes CP 1, CP 2 et « Le col » avec leur kilométrage sur
  un halo de papier, barre d’échelle.
- La carte est une image (`role="img"`, `hero.mapLabel`). Sa géométrie est
  générée par `scripts/generate-masthead-map.mjs` (graine 190426) dans
  `mastheadMapGeometry.ts`.

### Contrôles de découverte

`section.post-controls#posts` dans `PostListPage.tsx`.

- Chaque ligne fait 64 px et se ferme par un filet fin. Onglets et champs
  tiennent sur une ligne à partir de 1272 px en anglais et 1340 px en
  français.
- Les catégories Ingénierie, Data, IA, Trail et Parcours sont des onglets en
  `--ink-2` ; l’onglet actif passe en `--ink` avec un filet d’accent de 2 px
  posé sur le filet. Le nombre d’articles de chaque onglet est en mono 11 px,
  surélevé (12,5 px sur téléphone).
- Recherche, tag et tri sont des champs soulignés de 16 px de corps (38 px de
  haut, 44 px à ≤ 900 px), avec une loupe de 17 px et des chevrons de 14 px.
- À ≤ 900 px, les onglets deviennent une bande qui défile horizontalement ; tag
  et tri sont repliés derrière le bouton « Filtres », qui affiche en mono et en
  accent le nombre de réglages appliqués (masqué à zéro). Le panneau s’ouvre de
  lui-même quand l’URL contient déjà un réglage.
- Une ligne de résultat donne le nombre d’articles et, dès qu’un filtre est
  actif, « Réinitialiser les filtres ». L’état vide est un texte italique au
  corps du sous-titre suivi du même bouton.

Les catégories filtrent la liste publique, se combinent à la recherche et au
tri, et sont conservées dans l’URL lors d’un changement de langue. Changer de
catégorie réinitialise le tag précis, et le filtre par tag ne propose que les
tags de la catégorie choisie. Les variantes EN/FR des tags sont regroupées dans
le filtre détaillé sans modifier les tags des articles. La table d’alias vit
dans `src/features/posts/content/discovery.ts` ; un test échoue si un article
traduit introduit un tag qui n’y figure pas, ou si un article public ne tombe
dans aucune catégorie.

### Entrées et liste

`PostListPage.tsx`, `PostEntry.tsx`, `src/styles/home.css`. La liste
(`.post-list`) est le conteneur `post-entries` : la forme d’une entrée dépend
de la largeur de la liste, pas de la fenêtre.

Ordre de la page : la scène ou l’en-tête du thème, le Carnet de bord (Espace
seulement), la barre de découverte, puis la liste.

- **À la une.** Sans filtre et avec le tri par date décroissante, le dernier
  article public est présenté une seule fois : couverture et texte côte à côte
  (7/5) à partir de 866,68 px de liste. Étiquette « À la une · N° N · thème »,
  titre dans le rôle `lead`, sous-titre italique 23 px en 300, résumé 18 px en
  `--ink-2`, date et durée, quatre tags au plus, « Lire l’article » et sa
  flèche.
- **Trois cartes.** Les trois articles suivants : couverture 16:9, date et
  thème en étiquette, titre de 26 px, sous-titre, durée et trois tags au plus.
- **Registre.** Le reste, ouvert par un filet fort, groupé par mois
  (`role="group"`). L’étiquette du mois reste collée dans les colonnes 1–2 sous
  l’en-tête. Chaque ligne : jour (colonne de 76 px), titre dans le rôle
  `title`, sous-titre, thème, durée et trois tags au plus, couverture de
  168 px. Filets fins entre les lignes, filet fort entre les mois.
- **Fin de liste.** « N articles » et « Tous les thèmes → ».
- Une liste filtrée ou triée par date croissante est un registre dès sa
  première entrée.
- Sous 750,02 px de liste, une entrée prend la forme compacte : couverture de
  112 px à droite (96 px sous 340 px).

Une entrée est un bloc dont le titre est le seul lien. La feuille de style
étend ce lien à toute l’entrée : le nom accessible du lien reste le titre
visible, et toute la surface reste cliquable. Le focus dessine un cadre de
2 px en accent autour de l’entrée (`:has()`). Les effets de survol n’existent
que sous `(hover: hover)`.

Les couvertures sont des planches : 16:9 sur `--paper-2`, angles droits, un
bord d’encre de 1 px à 14 % d’opacité pour qu’une image pâle garde son bord
sur le papier. Dans la liste, le champ `summary` n’est affiché que dans
l’article à la une ; il reste indexé par la recherche pour toutes les entrées.

Le numéro « N° N » est le rang de publication (`rankPostsByPublication`).
C’est une convention que le propriétaire du blog n’a pas encore validée.

### Carnet de bord (Espace)

`RocketLogbook.tsx`. Une bande sur `--paper-2` entre la scène et la barre de
découverte : étiquette « Canal personnel · Espace », titre de 44 px en 300
(36 px à ≤ 900 px), introduction, note précédée de l’anneau et du point
(« Visible uniquement dans le thème Espace. »), puis les transmissions
numérotées sur trois chiffres (`formatTransmissionNumber`, « 001 ») avec une
couverture 3:2 au-delà de 900 px. À partir de 1041 px, l’en-tête occupe les
colonnes 1–3 et les transmissions les colonnes 4–12.

### En-tête d’article

`src/shared/components/PostHeader.tsx`, `src/styles/article.css`.

- Fil d’Ariane avec une flèche retournée ; les éléments facultatifs sont masqués
  à ≤ 900 px.
- Page de titre sur 12 colonnes : texte dans les colonnes 1–7, couverture 3:2
  dans les colonnes 8–12, fermée par un filet fort.
- Étiquette : le thème en encre, puis « N° N ». Dans le thème Espace, une
  transmission porte l’étiquette du Carnet et son badge.
- Titre `h1`, sous-titre italique de 24 px, métadonnées dans le rôle `ui`,
  tags en italique `--ink-3` séparés par des virgules (cibles de 44 px à
  ≤ 900 px ou avec un pointeur grossier).
- À ≤ 1040 px, la couverture passe sous le titre, sur la mesure. Le visuel ne
  passe jamais avant le titre.

### Corps de l’article

`.post-body` est une grille rail | mesure | marge. Le rail (`.post-rail`) est
collant sous l’en-tête et porte l’instrument de lecture puis la table des
matières.

**Résumé.** Le champ `summary` ouvre le texte dans le rôle `abstract`, suivi
d’un filet fin.

**Prose.**

- Texte en 20/32, paragraphes séparés de 24 px.
- `h2` à 72 px du bloc précédent (52 px après le résumé), avec l’anneau et le
  point suspendus 36 px à gauche ; `h3` en italique, à 48 px.
- Listes numérotées : chiffres en accent, 600, 17 px, suspendus. Listes à puces :
  tirets de 12 × 1 px en `--ink-3`.
- Citations et `.highlight` dans le rôle `quote`, avec un filet d’accent de
  1 px suspendu 36 px à gauche.
- Code inline sur `--paper-2`, rayon de 2 px.
- Figures, listings et tableaux séparés du texte par 40 px (32 px à ≤ 900 px).
- À ≤ 900 px : l’anneau des intertitres et le filet suspendu disparaissent, la
  citation prend une bordure gauche, la césure est active.

Un bouton de copie du lien (44 px) suit chaque intertitre ; sur les appareils
qui ont un survol, il n’apparaît qu’au survol ou au focus.

**Code.**

- Un listing est ouvert par un filet fort. Sa tête de 44 px affiche le langage
  en étiquette et le bouton de copie à droite ; des filets fins le ferment.
- Le `code` défile horizontalement ; un masque de 32 px signale ce qui dépasse
  (`data-more`). Le focus clavier est dessiné autour du `pre`.
- Les listings longs passent en largeur étendue (`article-wide`).
- Coloration typographique, identique dans les quatre thèmes : mots-clés,
  littéraux et noms en accent et en 500 ; nombres en accent ; titres en 500 ;
  chaînes, ponctuation et opérateurs en `--ink-2` ; commentaires en `--ink-3`
  italique. Pas de numéros de ligne.

**Tableaux.**

- Un tableau de trois colonnes ou plus est enveloppé dans
  `.article-table-scroll`, ouvert par un filet fort et défilant
  horizontalement.
- En-têtes en étiquettes sur `--hairline-2` ; cellules en `--ink-2` sur filets
  fins ; première colonne en `--ink`, 600.
- Largeur minimale de 34 rem à partir de trois colonnes, 44 rem à partir de
  cinq. Le bord qui dépasse est masqué en fondu (`data-more`, posé par
  `enhanceTables.ts`).
- À ≤ 600 px, la première colonne reste collée pendant le défilement. Dès
  que des colonnes sont passées dessous, c’est elle qui porte le fondu du bord
  de début (32 px de la couleur de page, à droite de chaque cellule, sans son
  filet) : les filets de l’en-tête et des lignes restent continus, et le
  masque ne fond plus que le bord de fin.
- La largeur étendue (`.article-wide`) couvre la mesure, l’écart et la marge
  (920 px à 1440 px).

**Table des matières.** `TableOfContents.tsx`.

- Une route verticale sur `--rule-2`. Chaque section est un anneau de 12 px en
  `--ink-3` ; les sections passées sont pleines en accent ; la section courante
  porte l’anneau et le point, et son titre passe en `--ink`.
- Les `h3` ne sont listés que dans le rail. Un masque en fondu (`data-more`)
  signale que la liste continue.
- À ≤ 1040 px, la table devient une ligne « Sommaire » de 52 px qui s’ouvre au
  clic ou au clavier, jamais au survol. Échap et un clic en dehors la
  referment.
- En contraste forcé, l’entrée courante est soulignée.

### Figures et cadres

`src/styles/figures.css`.

- Chaque figure est numérotée par un compteur CSS : la légende commence par
  « Fig. N » en étiquette, puis le titre en italique, puis la légende au corps
  `note` en `--ink-2`, sur la mesure, 14 px sous l’image.
- Le cadre d’une scène sur mesure est une planche : filet fort au-dessus, filet
  fin en dessous. Le lecteur se pilote par un anneau de 32 px (cible de 44 px)
  pour lecture, pause et relecture, et une ligne de temps de 2 px en accent qui
  croît par `scaleX`, avec ses graduations. Les temps de la scène (`ol`) ont des
  indices en mono et en accent.
- Diagrammes (`.post-system-visual-inline`) : ratio 15/8 entre un filet fort et
  un filet fin, rectangles sans rayon.
- Films (`.article-video`) : 16:9 sur `--paper-2`.
- Jeux : scène de `min(72vh, 640px)` et un bouton de lancement.
- À ≤ 650 px, une planche compacte déborde jusqu’au bord de l’écran.
- À l’impression, les copies statiques remplacent les lecteurs.
- Le seul filtre de l’arbre est `grayscale(1)` sur les images du storyboard
  (`.native-scene-image`).

### Fin d’article

`PostEnd.tsx`, `.post-end`.

- Un article recommandé : couverture 16:9 jamais plus large que la mesure,
  titre de 36 px (28 px à ≤ 900 px), mention « Sélectionné à partir de tags
  communs »,
  quatre tags au plus.
- Les articles liés forment un groupe de registre, avec « N articles ».
- Une navigation `nav.post-nav` vers l’article précédent et suivant, empilée
  sur téléphone.
- Les en-têtes de ces blocs occupent les colonnes 1–2 (1–3 sous 1180 px).

### Pied de page

`SiteFooter.tsx`, `src/styles/shell.css`. Ouvert par un filet fin.

- Bloc « à propos » : la marque, `about.summary`, un lien vers la page À
  propos.
- Les thèmes du blog sur deux colonnes ; « Ailleurs » : GitHub, LinkedIn, flux
  RSS.
- Colophon : copyright et une ligne en italique qui nomme les deux polices et
  les quatre thèmes.
- À partir de 1280 px, colonnes 1–5, 7–10 et 11–12 ; en dessous, le bloc « à
  propos » passe au-dessus.

### Petites pages

- **404 et erreur de chargement** (`.notice-page`) : texte à gauche, figure
  `OffCourseFigure` dans les colonnes 8–12, dessinée avec des courbes de
  niveau, le parcours en tirets d’accent, des anneaux et le fanion
  `--signal` ; variante « perdu » pour la 404, « cassé » pour l’erreur.
- **À propos** (`src/styles/about.css`) : une page de titre puis un registre,
  étiquette dans le rail. Dans le thème Espace, une ligne supplémentaire mène
  au Carnet de bord (`#rocket-logbook`).
- **Thèmes** (`src/styles/topics.css`) : un bloc de titre fermé par un filet
  fort, les thèmes en lignes ; la page d’un thème liste ses articles année par
  année en lignes de registre.

## Planche I — Trail

`src/shared/components/parallax/MountainScene.tsx`,
`useMultiplaneCamera.ts`, `src/styles/scene-trail.css`.

**Ce qui est dessiné.** Une lithographie en trois plans dans un repère de
1920 × 1080 ancré en bas à droite :

- le ciel : étoiles, quelques étoiles en croix, l’aube imprimée en 16 bandes
  aplaties, le soleil derrière le col ;
- les crêtes lointaines : hachures, arête, alpenglow ;
- le plan proche : collines, courbes de niveau avec courbes maîtresses, trois
  rangs de sapins, le parcours et le premier plan.

Le parcours est un filet en tirets or pâle gainé de sombre, gradué tous les
10 km, avec CP 1 au km 30, CP 2 au km 62 et le col au km 100, marqué d’un mât et
d’un fanion couleur d’alpenglow. Les étiquettes sont composées dans le
caractère de la page, à taille constante ; celles qui n’ont pas la place sont
omises (`data-fit`). En bas de la scène, la légende de la planche donne
l’étiquette « Planche I », la phrase « Le parcours : 100 km, deux points de
contrôle, un col. » et l’invitation « Faites défiler pour le parcourir. ».

**Comment elle bouge.** La coquille fait la hauteur de la scène plus
`--mtn-run` (`clamp(560px, 100svh, 1080px)`, `clamp(520px, 90svh, 900px)` en
format compact) ; la scène reste collée sous l’en-tête. Les plans ne bougent
pas, comme une estampe. Le défilement agit sur des dessins séparés posés
au-dessus :

- les étoiles pâlissent et l’aube se lève (opacité) ;
- le soleil monte (transform) ;
- le coureur avance sur sa propre couche (`svg.mountain-runner-layer`,
  transform) ;
- le parcours s’allume en 100 tronçons d’un kilomètre (opacité), et s’arrête
  toujours aux pieds du coureur ;
- les points de contrôle et le fanion s’allument quand le coureur les a passés ;
- le faisceau de la frontale du coureur pâlit avec le jour (opacité).

Là où le navigateur connaît `ScrollTimeline`, la course est confiée à des
animations liées au défilement (`planRunKeyframes`, `startRunAnimations`) ;
ailleurs, un script par `requestAnimationFrame` produit les mêmes valeurs.

**Poster.** En mouvement réduit, la planche montre une seule image : la lumière
à 72 % du défilement (`POSTER_PROGRESS`), le coureur à 85 % du parcours
(`POSTER_COURSE`), après le second point de contrôle, dans la dernière montée
vers le col. L’invitation à défiler est masquée.

**Téléphones.** À 900 px de large ou moins, ou dans une fenêtre plus haute que
large au-delà du rapport 4/5, on regarde la partie droite
de la même scène sous un ciel plus haut (`viewBox` compact), sans dessin séparé
à maintenir.

**Texte sur la planche.** Le surtitre, le nom et le chapeau sont alignés sur la
colonne de la page et laissent libres les 600 unités de droite de la scène.
Contrastes mesurés par le designer sur la maquette, au pixel le plus défavorable
à 1440 px : surtitre 9,58, nom 13,00, chapeau 9,35, légende 6,70 ; le minimum
mesuré est 5,96, à 1024 × 768.

**Génération.** `scripts/generate-mountain-scene.mjs`, portage du générateur de
la maquette (son flux aléatoire pour les éléments de la maquette, des flux
propres pour le reste), écrit `mountainSceneGeometry.ts` et `mountainCourse.ts`.
Le résultat est versionné ; l’application n’exécute jamais le script.

## Planche II — Espace

`src/shared/components/parallax/SpaceScene.tsx`, `useRocketCamera.ts`,
`src/styles/scene-space.css`.

**Ce qui est dessiné.** Une carte céleste en trois plans dans un repère de
1920 × 1080 :

- la carte : une graticule en projection conique, des étoiles en cinq
  magnitudes, trois astérismes, les graduations d’ascension droite et de
  déclinaison, une légende « Magnitudes » ;
- la planète : des bandes de ton à plat, la face nocturne hachurée, un système
  d’anneaux et deux lunes sur des orbites pointillées ;
- la trajectoire : la course tracée avec ses graduations de temps, trois
  waypoints (les trois transmissions du Carnet, TX 001 à TX 003) et le
  « Passage au plus près ».

Le vaisseau vole sur sa propre couche (`svg.rocket-ship-layer`). Des zones
calmes de ciel recouvrent les étoiles derrière le texte de la page, la légende
et les étiquettes de la trajectoire ; la graticule passe par-dessus. Les étoiles sont un
tirage aléatoire à graine, pas un catalogue réel.

**Comment elle bouge.** La coquille ajoute `--space-run`
(`clamp(600px, 110svh, 1100px)`, `clamp(520px, 100svh, 900px)` en format
compact). La carte et la planète ne bougent jamais. La caméra cadre la scène
pour chaque fenêtre avant la première peinture (`data-framing`, `data-plate`,
`data-subject`), place les étiquettes, la légende et les zones calmes derrière
le texte, puis, au défilement, déplace le vaisseau (transform) et allume la
trajectoire en 80 tronçons et les waypoints (opacité). La légende donne
l’étiquette « Planche II », la phrase « Survol : trois transmissions en
chemin. » et l’invitation « Faites défiler pour le suivre. ».

**Poster.** En mouvement réduit, le vaisseau est posé à 42 % du chemin entre le
passage au plus près et le dernier waypoint (`POSTER_SHARE`).

**Téléphones.** Le cadrage compact garde le sujet, du dernier waypoint à la
course sous la planète ; la légende rend sa place quand la planète devient trop
petite.

**Texte sur la planche.** Le texte laisse libres les 770 unités de droite de la
scène. Contrastes mesurés par le designer sur la maquette : médianes surtitre
10,38, nom 16,64, chapeau 11,97 ; le 99ᵉ centile ne descend jamais sous 9,69.

**Génération.** `scripts/generate-space-scene.mjs` écrit
`spaceSceneGeometry.ts` et `spaceCourse.ts`.

### Chargement des planches

Les deux planches sont des modules à part, chargés seulement pour leur thème
(`loadMountainScene.ts`, `loadSpaceScene.ts`) ; la caméra fait partie du même
module. Sur la page d’accueil, `src/main.tsx` lance dès le démarrage le
téléchargement de la planche ou de la carte du thème posé sur `<html>`
(`preloadHeroScene`, `preloadSpaceScene`, `preloadMastheadMap`). Une planche qui arrive après l’affichage de la
scène apparaît en fondu, en un seul bloc. Les planches sont décoratives et
cachées aux technologies d’assistance.

Les encres des planches sont des valeurs littérales qui appartiennent à la
planche, pas à la page ; une planche ne lit un token que pour une couleur de la
page qu’elle reprend (son papier, ses encres, le signal).

## Progression de lecture

`src/features/reading/`, `src/styles/reading.css`, `reading-trail.css`,
`reading-space.css`.

À partir de 1041 px, l’instrument est en tête du rail, au-dessus de la table
des matières : un dessin de 220 unités de large, puis une ligne de lecture
avec le pourcentage en mono 13 px et les minutes restantes en italique
14,5 px. Chaque section de l’article est un anneau sur le parcours, creux tant
qu’elle n’est pas atteinte, plein ensuite.

- **Clair et Sombre** : une ligne entre deux graduations ; le chemin lu croît
  en accent (`scaleX`) ; le lecteur est l’anneau et le point du site.
  « N min restantes », puis « Lecture terminée ».
- **Trail** : le profil d’altitude du parcours, terrain hachuré, niveaux en
  pointillés, graduations tous les 25 km, mât et fanion du col en `--signal`,
  et le coureur (`TrailRunnerFigure`). « N min jusqu’au col », puis « Au col ».
- **Espace** : un arc de lancement vers une lune ; étoiles, orbites
  pointillées, limbe hachuré, aire de lancement, lune et son ombre, vaisseau
  (`SpaceShipShape`) avec un panache. La position du vaisseau est strictement
  linéaire avec la lecture ; les phases sont l’allumage, la poussée,
  l’approche et l’orbite (`data-flight-phase`). « N min jusqu’à la lune »,
  puis « En orbite ».

Les dessins Trail et Espace cèdent la place à la ligne dans une fenêtre de
moins de 641 px de haut.

À ≤ 1040 px, dans les quatre thèmes, la progression est une ligne de 2 px en
accent fixée sous l’en-tête (`scaleX`).

L’instrument est un `role="progressbar"` nommé « Progression de la lecture »,
avec une valeur textuelle. La lecture commence quand le haut du texte atteint
20 % de la hauteur de la fenêtre et finit à 80 % (`READING_END_LINE`). Au
défilement, seules des transformations et des opacités changent. Il est géré en
contraste forcé et masqué à l’impression.

## Mouvement

Le mouvement explique une progression ou une profondeur. Il ne retarde jamais
l’accès au contenu.

- Durées : `--motion-fast` 0,2 s, `--motion-base` 0,28 s, `--motion-slow`
  0,55 s, avec trois courbes (`--motion-ease-standard`, `-enter`, `-emphasis`).
- Les pages entrent par un fondu d’opacité, une fois (`.view-transition`).
- Les planches ne bougent qu’avec le défilement, et seulement par `transform`
  et `opacity`.
- Le lecteur d’une figure animée n’est chargé que lorsque la figure approche
  de la fenêtre (`useMotionGate`) ; il offre pause, lecture et relecture.

### Mouvement réduit

Sous `prefers-reduced-motion: reduce` :

- les animations et transitions CSS sont arrêtées (`base.css`) ;
- les planches montrent leur poster et masquent l’invitation à défiler ;
- l’instrument de lecture suit toujours la lecture, mais le coureur garde une
  seule foulée et le panache une seule longueur ;
- les figures animées montrent leur état statique complet, qui porte la même
  information.

## Accessibilité et localisation

### Accessibilité

Règles dont dépend le dessin :

- focus visible partout : contour de 2 px en accent, décalé de 3 px, sans
  rayon ; une cible au focus n’est jamais cachée par l’en-tête collant
  (`scroll-margin`) ;
- dans l’index, Tab et Maj+Tab amènent tout le bloc dans la fenêtre (entrée,
  ligne de thème, barre de découverte), pas seulement le contrôle
  (`useRevealOnTab`) ; `j` et `k` passent d’une entrée à l’autre ;
- l’état courant (onglet, thème, langue, entrée de la table des matières,
  section atteinte) a toujours une marque de forme ; en contraste forcé, les
  marques passent en `Highlight` ;
- cibles de 44 px au moins sur téléphone et avec un pointeur grossier ; champs
  de 16 px de corps (en dessous, iOS agrandit la page au focus) ;
- `--ink-3`, la couleur la plus claire du texte, reste au-dessus de 4,5:1 sur
  les deux papiers de chaque thème ;
- la couverture raster `header` possède un texte alternatif localisé ; dans
  une entrée, la couverture répète le titre, qui est le lien : elle est
  décorative (`alt=""`) ;
- les SVG `card` et `header` de fallback sont décoratifs (`aria-hidden`) ;
- les planches sont décoratives ; la carte de l’en-tête Clair/Sombre est une
  image nommée ;
- une branche ou un état ne doit pas être identifiable uniquement par sa
  couleur ;
- une scène animée ne prend jamais le focus du lecteur, ni quand elle démarre
  ni quand elle s’arrête ;
- les labels essentiels doivent rester lisibles à 390 px de large, et aucune
  page ne doit déborder horizontalement à 320 px.

### Localisation

Le texte d’un diagramme n’est pas dupliqué dans les fichiers MDX. `PostVisual`
contient les versions française et anglaise de ses titres, descriptions,
légendes et labels ; les textes des planches et de l’instrument sont dans
`src/i18n/locales/`.

`ArticleDiagram` déduit automatiquement la locale active. Les versions FR et EN
d’un même article doivent insérer le diagramme au même emplacement sémantique.

## Le système visuel éditorial

Le système est organisé en deux couches complémentaires :

- `src/shared/components/PostEditorialArt.tsx` fournit les couvertures
  éditoriales raster liées à chaque article ;
- `src/shared/components/PostVisual.tsx` fournit les SVG techniques, le
  fallback topographique et leurs textes localisés.

Une couverture peut suggérer une situation, une tension ou une trajectoire. Un
diagramme doit expliquer une relation de système. La couverture ne remplace
jamais le diagramme.

### Médias dans l’article

`src/shared/components/ArticleMedia.tsx` ajoute une troisième couche, réservée
au corps des articles : des figures qui montrent un changement dans le temps,
une pression, une répétition ou un passage de relais. Elles servent notamment à
illustrer le polling contre le SSE, les tempêtes de reconnexion, la pression
mémoire Redis, la backpressure, le debounce, la réconciliation CI, la revue de
code assistée par IA, la boucle Product OS, le cycle de vie d’un document et le
coût des changements de casquette.

`ArticleMedia` et `ArticleDiagram` passent tous deux par `InlineMotionFigure` :
la scène sur mesure qui porte le même identifiant si elle existe, sinon le
storyboard générique. Ces figures ne sont pas utilisées dans les entrées ni dans
les en-têtes. Les deux compositions de type meme sont originales, sans image,
personnage, logo ou texte repris d’une franchise ou d’un meme existant.

Contrat d’un média d’article :

- une idée temporelle ou une rupture de rythme doit être visible en quelques
  secondes ;
- la figure possède un titre, une description et une légende localisés ;
- l’état statique conserve l’information lorsque le mouvement est réduit ;
- aucune information indispensable ne dépend uniquement de l’animation ou de la
  couleur ;
- la version française et la version anglaise utilisent le même `mediaId` au
  même emplacement sémantique.

Exemple :

```mdx
<ArticleMedia mediaId="backpressure-propagation" />
```

### Scènes d’explication sur mesure

Une scène sur mesure (`src/features/posts/motion/bespoke/scenes/<id>.tsx`) est
une courte séquence Remotion de 8 à 20 secondes qui rend visible **un mécanisme
précis d’un article** : le bug, l’échange de protocole, la file qui se vide, la
frontière de décision. Lorsqu’un fichier porte l’identifiant d’une figure
existante (`visualId`, `mediaId`, `assetId`), il remplace automatiquement le
storyboard générique. `<MotionScene id="…" />` place une scène supplémentaire à
un endroit précis de l’article.

Contrat d’une scène :

- elle montre ce que les paragraphes voisins expliquent, avec les données, le
  code, les chiffres et le vocabulaire de l’article ; rien n’est inventé ;
- le mouvement a un sens : une donnée, un temps, une pression ou une
  responsabilité se déplace ; la forme préférée est l’avant/après ou le rejeu
  de la même entrée sous une règle modifiée ;
- deux canevas conçus séparément : large `960 × 420` et compact `540 × 520` ;
- une narration en 3 à 6 temps (`beats`) décrit ce qui est à l’écran ; elle
  sert aussi d’alternative textuelle dans le poster statique ;
- le poster (`posterFrame`) est le même dessin figé : mouvement réduit,
  impression, chargement ;
- couleurs uniquement par tokens `--scene-*`, sens toujours doublé d’un mot ou
  d’un glyphe ;
- tous les mots à l’écran sont localisés, sauf code et identifiants.

Langage visuel des scènes : celui de l’atlas. Le papier de la page est le fond
de la scène ; les acteurs sont des planches à angles droits bordées de filets,
sans ombre ni carte levée ; les structures sont des filets de 1 à 1,5 px ; les
mesures et verdicts sont composés en capitales mono de 11 px ; le code est un
listing sur le papier, avec la coloration typographique du site. À chaque
instant, un seul élément porte l’accent à pleine intensité : la couleur est un
événement, pas une décoration. Le mouvement montre les objets qui voyagent
plutôt que des flèches qui apparaissent.

Chaque thème donne son encre et son papier à la même scène, sans en changer le
sens. Une scène peut ajouter une touche décorative propre à un thème
(`scene-only-<thème>`), jamais une information.

Le guide d’écriture et la boîte à outils sont décrits dans
`src/features/posts/motion/bespoke/README.md`. La page de développement
`/blog/scene-lab.html?id=<id>` affiche chaque temps d’une scène par thème et
par canevas.

### Artwork de couverture

Les couvertures sont utilisées dans les entrées de la liste, le Carnet de bord
Espace, la fin d’article et l’en-tête de l’article. Elles doivent respecter les
invariants suivants :

- une idée focale immédiatement identifiable et reliée au sujet de l’article ;
- une composition lisible à 112 px de large (entrée compacte) comme en 16:9
  dans la liste et en 3:2 dans l’en-tête d’article et le Carnet ;
- une finition éditoriale cohérente, sans accumulation d’objets ou de symboles
  génériques ;
- une influence manga, cartoon, pixel art, sport ou pop culture seulement si
  l’image reste originale ; aucun personnage, logo, slogan ou élément de
  franchise reconnaissable ne doit être copié ;
- aucun texte lisible généré dans l’image : le titre et le sous-titre restent
  dans l’interface ;
- un texte alternatif anglais et français décrivant le sujet visuel, sans
  prétendre décrire un diagramme technique qui n’est pas présent.

Les sources sont optimisées en AVIF, WebP et JPEG (960 et 1600 px de large)
sous `src/assets/images/posts/editorial/`. Le composant utilise `<picture>` et
des `sizes` propres à chaque emplacement (`ARTWORK_SIZES`) ; le chargement est
différé dans les entrées et prioritaire dans l’en-tête. Une couverture préparée
pour un article en brouillon reste invisible tant que le frontmatter ne le rend
pas public.

Les couvertures et les films ne sont pas recolorés par thème : ils sont
seulement cadrés (planche, bord d’encre, fond `--paper-2`).

### Choix du langage visuel

| Contexte | Composant | Langage attendu |
| --- | --- | --- |
| Entrée de liste ou en-tête d’article | `PostEditorialArt` | Image éditoriale, une idée forte, cadrage mémorable |
| Architecture, protocole, workflow, sécurité ou fiabilité dans l’article | `ArticleDiagram` | Figure animée ou storyboard, relations explicites, checkpoints et frontières |
| Évolution dans le temps, pression, répétition ou pause narrative | `ArticleMedia` | Mouvement court, légende et état statique complet |
| Article sans couverture mappée | `PostVisual` | Fallback topographique ou visuel système existant |

Tous les visuels techniques de `PostVisual` utilisent un `viewBox` commun de
`900 × 480`. Cela permet de réutiliser la même géométrie dans plusieurs
contextes sans maintenir plusieurs illustrations.

### Variante `card`

Objectif : identifier rapidement l’article dans une liste.

- planche 16:9 dans l’article à la une, les trois cartes et la fin d’article ;
  168 px de large dans le registre ; 112 px (96 px sous 340 px) dans une entrée
  compacte ;
- la couverture éditoriale utilise un cadrage `cover` et un point focal stable ;
- lorsqu’aucune couverture n’est mappée, `PostVisual` fournit le fallback
  système, cadré en `slice` ;
- les SVG de fallback sont décoratifs avec `aria-hidden="true"` ;
- aucun texte indispensable ne doit être présent uniquement dans cette version.

### Variante `header`

Objectif : équilibrer le titre de l’article et donner immédiatement sa
structure conceptuelle.

- planche 3:2 à droite du titre (colonnes 8–12) au-delà de 1040 px ;
- sous le titre, sur la mesure, en dessous ;
- couverture éditoriale ou géométrie technique complète selon le mapping ;
- le visuel reste secondaire au titre, aux métadonnées et au résumé ;
- pour un SVG décoratif, `aria-hidden="true"` est correct car le titre et
  l’article portent déjà le sens.

### Variante `inline`

Objectif : être une figure éditoriale autonome dans le raisonnement de
l’article.

- ratio `15 / 8`, entre un filet fort et un filet fin ;
- rendu dans un élément `figure` avec `figcaption` ;
- SVG exposé comme image accessible (`role="img"`, `title`, `desc`) ;
- insertion au moment exact où l’article introduit le système représenté.

Cette variante reste définie dans `PostVisual` et stylée dans `figures.css` ;
dans le corps d’un article, `<ArticleDiagram>` rend aujourd’hui la figure
animée décrite plus haut.

La hiérarchie est donc : **reconnaître sur la couverture, situer dans
l’en-tête, comprendre dans la figure et le texte de l’article**.

## Diagrammes pilotes

### Boucle IA bornée

Identifiant : `bounded-ai-loop`

Lecture principale :

```text
Intention → Exécution IA → Preuve → Gate humain → Action
                              └→ Contrôle échoué → STOP / ESCALADE
```

La frontière en pointillés représente un runtime borné à moindre privilège.
L’action est placée après la validation humaine. La branche d’échec sort
explicitement de la trajectoire normale.

Ce schéma encode une position éditoriale : l’IA accélère la proposition et la
preuve, mais ne supprime pas la responsabilité humaine.

### Canal SSE sortant

Identifiant : `sse-outbound-channel`

Lecture principale :

```text
Réseau client → HTTPS sortant → Pare-feu → Control plane
Agent client  ← Flux SSE + événements ←──────────────┘
Déconnexion → Backoff + jitter → Reconnexion
```

Le pare-feu est une frontière physique et opérationnelle. La connexion est
initiée par le client. Le heartbeat matérialise la santé du canal ; le chemin
inférieur décrit le comportement de récupération.

### Profil d’endurance trail

Identifiant : `trail-endurance-profile`

Le profil de terrain occupe la partie supérieure. L’échelle temporelle met
ensuite en regard :

- la limite d’environ quatre heures de GPS de la montre généraliste décrite
  dans l’article ;
- la fenêtre cible de treize à quinze heures ;
- la couverture complète de cette fenêtre par l’outil sport.

Le schéma ne compare pas des listes de fonctionnalités. Il montre l’écart entre
une contrainte opérationnelle et la capacité nécessaire pour atteindre
l’objectif.

## Fallback topographique

Un article sans couverture éditoriale mappée, ou sans `visualId` exploitable,
reçoit automatiquement un motif topographique calculé à partir de son slug.

Propriétés :

- déterministe : un même slug produit toujours le même motif ;
- distinctif : deux slugs différents produisent des parcours différents ;
- sans ressource raster ;
- cohérent avec les tokens du thème actif ;
- décoratif dans les entrées et les en-têtes.

Le fallback garantit la cohérence de la liste complète sans imposer la création
immédiate d’une couverture raster ou d’un diagramme dédié pour chaque article.
Il ne remplace pas une figure lorsque le raisonnement de l’article nécessite une
représentation technique précise.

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

Sans couverture éditoriale mappée, le même visuel sera utilisé dans l’entrée et
l’en-tête.

### Conserver le fallback

Ne pas ajouter `visualId`. Le motif topographique du slug sera utilisé
automatiquement. Il ne faut pas déclarer un identifiant générique artificiel.

### Créer un nouveau diagramme

1. Ajouter l’identifiant dans `postVisualIds`.
2. Ajouter les textes FR et EN dans `VISUAL_COPY`.
3. Construire le SVG dans le `viewBox` commun `900 × 480`, à angles droits.
4. Prévoir une version compacte via la prop `compact`.
5. Utiliser uniquement les tokens `--visual-*`.
6. Vérifier les variantes `card`, `header` et la figure de l’article.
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

Si le diagramme ne fait qu’illustrer le sujet sans structurer une idée, le
fallback topographique est préférable.

## À faire et à éviter

### À faire

- montrer des relations, des limites et des preuves ;
- conserver une direction de lecture nette ;
- répéter les primitives de l’atlas : filet, anneau, tiret, hachure,
  graduation ;
- séparer par des filets et de l’espace, pas par des boîtes ;
- privilégier les SVG natifs, versionnables et accessibles ;
- utiliser les thèmes comme quatre éditions d’une même publication ;
- réduire le détail dans les entrées plutôt que réduire arbitrairement tout le
  SVG.

### À éviter

- ajouter une illustration sans relation avec le raisonnement ;
- utiliser des photos génériques de code, de montagne ou de robotique ;
- multiplier les palettes et styles de traits par article ;
- surcharger un diagramme avec tout le contenu de l’article ;
- utiliser une animation pour compenser une hiérarchie peu claire ;
- encoder succès, danger ou progression uniquement par couleur ;
- créer des textes de diagramme différents entre l’en-tête et la figure de
  l’article.

## Ce qui ne doit jamais revenir

Cette direction a retiré les éléments suivants ; aucun ne doit réapparaître :

- les polices Space Grotesk et Manrope, et toute troisième famille ;
- le texte en dégradé (`background-clip: text`), les lueurs, les ombres de
  texte et les halos ;
- le verre dépoli (`backdrop-filter`), le flou et les modes de fusion
  (`mix-blend-mode`), en particulier sur des couches qui bougent au défilement ;
- les cartes levées, les ombres portées et les coins arrondis ; les pilules ;
- plusieurs accents par thème (le trio cyan, violet, corail de l’ancien thème
  Espace) ;
- un thème de coloration syntaxique importé (l’ancien `github-dark`) et le
  panneau d’éditeur sombre des listings ;
- la grille topographique commune derrière les en-têtes ;
- l’ancienne scène Montagne (vallée alpine, nuages) et l’ancienne scène
  Rocket : plan d’astéroïdes, SVG `rocket_camera_*`, PNG `rocket_layer*` ;
- la pastille « Lecture N % », les dessins fixés dans la marge pour la
  progression, la ligne de 3 px sous l’en-tête ;
- l’onde de poussière au décollage et l’orbite continue de la fusée de
  progression ;
- les alias de tokens de l’ancien design ;
- les noms « Jour » et « Nuit » pour les thèmes : les thèmes s’appellent
  Clair, Sombre, Trail et Espace ;
- l’ouverture de la table des matières au survol.

## Écarts connus

- Le numéro « N° N » des articles n’est pas encore validé par le propriétaire du
  blog.
- En français, sous 359 px de large, les cibles du sélecteur de thème
  descendent à 33 à 39 px.
- Sur un article, changer de langue montre une colonne vide le temps que
  l’autre texte se charge.
- Les films sont cadrés mais pas recolorés par thème.
- Remotion écrit une note de licence dans la console ; la décision appartient
  au propriétaire.

## Cartographie de l’implémentation

| Responsabilité | Fichiers |
| --- | --- |
| Tokens des quatre thèmes, échelle, grille, trait, mouvement | `src/styles/tokens.css` |
| Polices | `src/styles/fonts.css` (paquets `@fontsource`), préchargement dans `index.html` |
| Couleur de page hors CSS | `index.html`, `src/app/providers/ThemeProvider.tsx` (`THEME_COLORS`), `vite.config.ts` |
| Base : liens, focus, sélection, étiquettes, mouvement réduit | `src/styles/base.css` |
| En-tête, sélecteurs, pied de page | `src/shared/components/GlobalHeader.tsx`, `BrandMark.tsx`, `ThemeSwitcher.tsx`, `LanguageSwitcher.tsx`, `SiteFooter.tsx`, `src/styles/shell.css` |
| Accueil : en-tête, découverte, entrées, Carnet | `src/features/posts/PostListPage.tsx`, `PostEntry.tsx`, `RocketLogbook.tsx`, `ThemeSwitchPlace.tsx`, `hooks/useRevealOnTab.ts`, `src/styles/home.css` |
| Carte de l’en-tête Clair/Sombre | `src/features/posts/masthead/`, `scripts/generate-masthead-map.mjs` |
| Planches et caméras | `src/shared/components/ParallaxHero.tsx`, `src/shared/components/parallax/`, `src/shared/components/rocket/RocketShipArtwork.tsx`, `src/styles/scene-trail.css`, `src/styles/scene-space.css` |
| Générateurs des planches | `scripts/generate-mountain-scene.mjs`, `scripts/generate-space-scene.mjs` |
| Pages secondaires | `src/features/posts/TopicPage.tsx`, `src/features/about/AboutPage.tsx`, `src/features/not-found/NotFoundPage.tsx`, `src/shared/components/OffCourseFigure.tsx`, `src/styles/topics.css`, `src/styles/about.css` |
| Article : en-tête, corps, code, tableaux, fin | `src/shared/components/PostHeader.tsx`, `src/features/posts/PostPage.tsx`, `PostEnd.tsx`, `src/features/reading/enhanceCodeBlocks.ts`, `enhanceTables.ts`, `CopyLinkButtons.tsx`, `src/styles/article.css` |
| Table des matières | `src/features/reading/TableOfContents.tsx`, `readingSections.ts` |
| Progression de lecture | `src/features/reading/ReadingProgressBar.tsx`, `ReadingCourse.tsx`, `readingCourseGeometry.ts`, `readingProgressState.ts`, `src/styles/reading.css`, `reading-trail.css`, `reading-space.css` |
| Couvertures | `src/shared/components/PostEditorialArt.tsx`, `src/assets/images/posts/editorial/` |
| Diagrammes, fallback et localisation | `src/shared/components/PostVisual.tsx`, `ArticleMedia.tsx` |
| Cadres des figures | `src/styles/figures.css`, `src/styles/article-scenes.css` |
| Scènes Remotion sur mesure | `src/features/posts/motion/bespoke/` |
| Identifiants et validation du frontmatter | `src/features/posts/content/types.ts`, `schema.ts` |
| Typographie des textes (guillemets, espaces) | `src/features/posts/typesetText.ts` |

Ordre des feuilles, importées par `src/main.tsx` : fonts, tokens, base, shell,
home, topics, about, article, figures, article-scenes, reading, reading-trail,
reading-space, scene-trail, scene-space. L’adaptation mobile vit dans la feuille
de chaque surface.

## Invariant final

Toute évolution doit renforcer cette lecture : le blog observe des systèmes
complexes, rend leurs contraintes visibles et trace un chemin praticable à
travers eux.

La direction est réussie lorsque, avant même de lire le titre, une page semble
appartenir au même atlas : papier, filets, un seul accent, l’anneau et le point
aux endroits où quelque chose peut être vérifié.
