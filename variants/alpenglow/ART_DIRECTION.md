# Direction artistique — Alpenglow

## Statut du document

Ce document est la référence de direction artistique du blog. Il décrit la
variante « Alpenglow » telle qu’elle est construite, et ce qui doit rester
stable lorsque de nouveaux articles, figures, thèmes ou composants sont ajoutés.

Les principes et les règles de composition sont des invariants. Les valeurs,
composants et chemins de fichiers décrivent l’implémentation actuelle : ils
peuvent évoluer tant que les invariants sont préservés. Une valeur citée ici
vient du code (`src/styles/tokens.css` pour les tokens) ; en cas d’écart, le
code fait foi et ce document doit être corrigé.

## Idée directrice

Le blog est traité comme un **tirage de galerie** : chaque thème est un champ
tonal froid et une seule lumière chaude. L’atmosphère vient de couches de ton
superposées, pas d’objets ni d’habillage d’interface.

- **Trail** : une montagne aux premières lueurs. Sept couches tonales sans
  contour, une trace en filet qui accroche la lumière, un coureur minuscule,
  un fanion au col.
- **Espace** : le limbe d’une planète qui entre dans le cadre avec un
  terminateur doux, des anneaux en filet, et un vaisseau qui n’est qu’un point
  de lumière sur une trajectoire en pointillés.
- **Clair** (blanc de brume) et **Sombre** (heure bleue) : la même publication,
  la scène réduite à un horizon bas, pour que le contenu commence au-dessus de
  la ligne de flottaison.

Fraunces Light, composé grand et calme, porte la voix ; Hanken Grotesk fait
tout le reste. Un seul langage de lignes est partagé par les scènes, les rails
de lecture et les figures des articles. Les scènes se fondent dans la couleur
de la page, et chaque page se termine sur un horizon.

## Principes

1. **Le ton avant l’objet.** La profondeur vient de l’étagement des valeurs
   (crêtes, ciel, limbe), jamais d’ombres portées, de flous ou de modes de
   fusion : la lumière est peinte, en dégradés et en opacités. Aucune feuille
   de style n’utilise `filter`, `backdrop-filter` ou `mix-blend-mode` ; les
   seules `box-shadow` sont des filets intérieurs de 1 px.
2. **Une lumière chaude par thème.** `--accent-primary` trace les lignes,
   `--accent-text` porte le texte en couleur d’accent. Le reste est neutre ou
   froid (`--accent-cool`).
3. **Le filet plutôt que la boîte.** Les groupes sont séparés par des filets de
   1 px (`--rule`, `--rule-strong`), pas par des panneaux, des pastilles ou des
   fonds. Un bloc n’a ni bordure ni ombre ; une image a un filet intérieur.
4. **Peu de tailles, de grands écarts.** L’échelle typographique saute de
   126 à 60, 36, 23, 19 et 15/13 px (voir « Typographie »).
5. **La page continue la scène.** Le premier plan des scènes est peint dans
   `--bg-color`, leur pied s’efface dans cette couleur, et le pied de page
   reprend un horizon du thème.
6. **Le sens ne dépend jamais de la couleur seule.** État courant, section
   lue, checkpoint franchi : chacun a une forme (trait, anneau plein, libellé)
   en plus de sa teinte.

## Les quatre thèmes

Le thème est porté par `data-theme` sur `<html>`. Les identifiants techniques
restent `light`, `dark`, `mountain` et `rocket` ; les noms affichés sont
Clair, Sombre, Trail, Espace (Light, Dark, Trail, Space en anglais).

Les thèmes changent l’atmosphère, pas la signification des composants
partagés. Le thème `rocket` porte une exception éditoriale assumée : il ouvre
un **Carnet de bord** de textes personnels qui n’apparaît dans aucun autre
thème.

### Palettes

| Token | `light` (brume) | `dark` (heure bleue) | `mountain` (aube) | `rocket` (indigo) |
| --- | --- | --- | --- | --- |
| `--bg-color` | `#f4f4f1` | `#0e1826` | `#0d2126` | `#0a0b1d` |
| `--surface-1` | `#ecedea` | `#152132` | `#132c32` | `#11132b` |
| `--surface-2` | `#e2e5e3` | `#1c2a3e` | `#1a383f` | `#191b3b` |
| `--text-primary` | `#18222b` | `#e9ecef` | `#eef1ec` | `#eeeef6` |
| `--text-secondary` | `#44515c` | `#b6c0cc` | `#b7c7c5` | `#b9bbd4` |
| `--text-muted` | `#5c6973` | `#8a98a8` | `#8aa3a3` | `#8d90b3` |
| `--accent-primary` | `#b4532a` | `#f0b48c` | `#f5b99a` | `#f2d4a0` |
| `--accent-text` | `#9c4319` | `#f0b48c` | `#f5b99a` | `#f2d4a0` |
| `--accent-cool` | `#2c666e` | `#93bbd9` | `#9ecfc5` | `#adb7f1` |
| `--visual-danger` | `#a12a4a` | `#f28aa6` | `#f591a8` | `#f590a8` |
| `--ridge-1` à `--ridge-4` | `#e3e7e7` `#d7dee0` `#c9d3d7` `#bcc8cd` | `#1f3048` `#1a293f` `#162336` `#121d2e` | `#2c4a53` `#223d45` `#19323a` `#132a31` | `#1c1d48` `#17183c` `#121331` `#0e0f27` |
| `--horizon-light` | accent à 0 | accent à 0,15 | accent à 0,28 | accent à 0,22 |
| `color-scheme` | `light` | `dark` | `dark` | `dark` |

Filets et sélection, dérivés de `--text-primary` :

- `light` : `--divider` à 0,14, `--divider-strong` à 0,32, `--cover-edge` à
  0,1 ; `--selection` = accent à 0,2.
- thèmes sombres : 0,14 / 0,34 / 0,1 ; `--selection` = accent à 0,26.

En Clair seulement, l’accent est dédoublé : `--accent-primary` (`#b4532a`)
sert aux traits et aux filets, `--accent-text` (`#9c4319`) au texte. Dans les
trois autres thèmes les deux valeurs sont égales. `--focus-ring` vaut
`--accent-text` partout. Le masthead Sombre remplace `--horizon-light` par un
mélange à 40 % de l’accent.

`--surface-2` et `--ridge-4` ne sont lus par aucune règle aujourd’hui ; ils
sont gardés pour compléter les échelles.

Tokens dérivés communs (`tokens.css`, section « Lines ») :

| Token | Valeur |
| --- | --- |
| `--rule` | `1px solid var(--divider)` |
| `--rule-strong` | `1px solid var(--divider-strong)` |
| `--rule-field` | `1px solid var(--text-muted)` |
| `--focus-outline` | `2px solid var(--focus-ring)` |
| `--code-ink`, `--code-muted`, `--code-keyword`, `--code-string` | texte principal, texte atténué, `--accent-text`, `--accent-cool` |
| `--on-scene`, `-soft`, `-muted`, `-faint`, `-rule` | `#f6f1e8`, puis la même couleur à 0,86 / 0,82 / 0,62 / 0,34 : les encres posées sur une scène |

### Contrastes

Contrastes WCAG calculés à partir des tokens actuels, sur la page / sur
`--surface-1` / sur `--surface-2`. Là où le compte rendu du designer donne une
valeur pour la même paire, c’est la même. `--visual-danger` a été recoloré
depuis en Clair, Sombre et Trail (le designer proposait `#a8323f`, `#f08a8f`
et `#f39a8c`) : ses chiffres sont ceux des valeurs actuelles.

| Encre | `light` | `dark` | `mountain` | `rocket` |
| --- | --- | --- | --- | --- |
| `--text-primary` | 14,63 / 13,72 / 12,71 | 15,04 / 13,67 / 12,21 | 14,60 / 12,85 / 10,96 | 16,87 / 15,80 / 14,43 |
| `--text-secondary` | 7,39 / 6,93 / 6,42 | 9,68 / 8,80 / 7,86 | 9,50 / 8,36 / 7,13 | 10,31 / 9,66 / 8,82 |
| `--text-muted` | 5,12 / 4,80 / 4,45 | 6,06 / 5,51 / 4,92 | 6,22 / 5,47 / 4,67 | 6,28 / 5,88 / 5,37 |
| `--accent-text` | 5,90 / 5,53 / 5,12 | 9,86 / 8,96 / 8,01 | 9,73 / 8,57 / 7,31 | 13,63 / 12,76 / 11,66 |
| `--accent-primary` (traits) | 4,53 / 4,24 / 3,93 | = accent texte | = accent texte | = accent texte |
| `--accent-cool` | 5,89 / 5,53 / 5,12 | 8,79 / 7,99 / 7,14 | 9,65 / 8,50 / 7,25 | 10,03 / 9,39 / 8,58 |
| `--visual-danger` | 6,47 / 6,07 / 5,62 | 7,61 / 6,92 / 6,18 | 7,52 / 6,62 / 5,65 | 8,75 / 8,19 / 7,48 |

`--accent-primary` en Clair ne sert jamais au texte : 4,53:1 sur la page
suffit à un trait (3:1 requis pour un élément graphique).

Sur les scènes, le designer a mesuré le pixel le plus défavorable derrière
chaque ligne de texte, texte masqué, à 1024, 1440, 1920 et 390 px de large :

- **Trail** : titre 7,33:1 (11,10 sur téléphone), accroche 6,84, marque du
  header 12,48, liens de navigation 11,33, nom du thème 9,24, langues 8,56.
- **Espace** : titre et accroche 15,56, lien du signal 11,83, marque 16,97,
  navigation et langues 16,80 ou plus. Avant que les étoiles soient tenues
  hors des zones de texte, une étoile derrière le lien de 15 px donnait 1,30:1
  sur ce pixel.

### Invariants entre les thèmes

- même structure pour les pages et articles publics ;
- mêmes figures et mêmes informations ;
- mêmes significations pour checkpoint, succès et danger ;
- Clair et Sombre ne diffèrent que par leurs tokens ; Trail et Espace ajoutent
  leur scène d’accueil et leur rail de lecture, Espace son pied de page, le
  lien du signal et le Carnet de bord ;
- aucun contenu transmis par la seule couleur.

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

### Couleurs des figures

Les couleurs des diagrammes et des scènes d’article proviennent uniquement des
tokens suivants, définis une fois pour les quatre thèmes :

| Token | Valeur | Rôle |
| --- | --- | --- |
| `--visual-line` | `--accent-primary` | trace principale |
| `--visual-line-secondary` | `--accent-cool` | flux secondaire |
| `--visual-ink` | `--text-primary` | texte et traits neutres |
| `--visual-muted` | `--text-muted` | annotations |
| `--visual-grid` | `--divider` | grilles, filets |
| `--visual-surface` | `--surface-1` | plaque de la figure |
| `--visual-surface-strong` | `--bg-color` | cartes découpées dans la plaque |
| `--visual-hot` | `--accent-text` | checkpoint, frontière, décision humaine |
| `--visual-ok` | `--accent-cool` | sortie correcte |
| `--visual-danger` | valeur propre (tableau ci-dessus) | arrêt, échec, escalade |

Un diagramme n’introduit pas sa propre palette en dur, sauf nécessité
sémantique validée et déclinée dans les quatre thèmes.

## Typographie

Trois familles, auto-hébergées (`src/styles/fonts.css`) :

| Police | Paquet | Rôle |
| --- | --- | --- |
| `Fraunces` (variable, poids et taille optique) | `@fontsource-variable/fraunces` | la voix : titre du site, titres, titres d’entrées, citations, accroches en italique, chiffres de listes ordonnées |
| `Hanken Grotesk` (variable, poids) | `@fontsource-variable/hanken-grotesk` | tout le reste : prose, interface, navigation, métadonnées, labels, légendes |
| `IBM Plex Mono` 400 | `@fontsource/ibm-plex-mono` | le code seulement |

Raisons données par le designer : Instrument Serif n’a qu’une graisse et son
« 11 » se lit « ll » ; Cormorant est trop fragile sous 30 px et a des chiffres
elzéviriens ; Newsreader fait livresque à 120 px. Fraunces 300 avec la taille
optique donne une coupe fine en titre de hero et une coupe plus solide à
22-28 px, depuis un seul fichier, avec de vraies italiques. Hanken Grotesk a
des ouvertures larges et une grande hauteur d’x, lisible à 15 px.

`font-optical-sizing` est automatique ; les axes SOFT et WONK de Fraunces ne
sont pas chargés. `base.css` interdit le gras synthétique
(`font-synthesis: style small-caps`). Seuls les sous-ensembles latin et
latin-ext sont déclarés, latin-ext n’étant téléchargé que si une page en
utilise un caractère. `index.html` précharge les deux fichiers romains latins
de Fraunces et Hanken Grotesk.

### Échelle

Tokens `--step-*` de `tokens.css` ; les tailles sont en px, bureau → téléphone
(≤ 640 px).

| Token | Taille | Interlignage | Graisse | Usage |
| --- | --- | --- | --- | --- |
| `--step-hero` | 126 → 53 | 0,98 | 300 | titre du site dans le hero |
| `--step-h1` | 60 → 34 | 1,06 (1,08) | 300 | titre d’article, titres des petites pages |
| `--step-feature` | 46 → 32 | 1,06 | 300 | titre de l’article « À la une » |
| `--step-h2` | 36 → 28 | 1,14 | 350 | intertitres, titres de section |
| `--step-quote` | 30 → 24 | 1,28 | 300 italique | citation |
| `--step-card` | 28 → 26 | 1,16 | 400 | titres des cartes |
| `--step-lead` | 26 → 20 | 1,3 | 300 italique | sous-titres, chapôs |
| `--step-h3` | 23 | 1,28 | 450 | sous-intertitres |
| `--step-row` | 22 | 1,25 | 400 | titres des lignes d’index, navigation de fin d’article |
| `--step-prose` | 19 → 18 | 1,7 (1,68) | 400 | texte des articles |
| `--step-body` | 17 | 1,6 | 400 | corps du document, texte d’interface courant |
| `--step-ui` | 15 → 16 | 1,6 | 400 / 500 | navigation, métadonnées, tags, légendes |
| `--step-small` | 13 → 16 | 1,6 | 600 (500) | labels en petites capitales |
| `--step-code` | 14 → 16 | 1,7 (1,6) | 400 | code |

L’approche se resserre avec la taille : −0,032 em pour le hero (−0,028 sur
téléphone), −0,026 em pour h1, −0,018 em pour h2, jusqu’à −0,005 em pour le
chapô. Les labels sont en capitales Hanken 600, +0,14 em (+0,1 em sur
téléphone). Les raccourcis `--type-*` composent taille, interlignage, graisse
et famille ; `--type-quote` et `--type-lead` sont en italique.

Règles :

- Fraunces ne sert pas au texte courant ni à l’interface ;
- la monospace ne sert qu’au code, jamais aux labels ni aux métadonnées ;
- les titres équilibrent leurs lignes (`text-wrap: balance`) et la prose évite
  les veuves (`text-wrap: pretty`) ;
- sur téléphone, aucun texte n’est sous 16 px ;
- l’apostrophe typographique est posée par `typeset()` dans les chaînes
  d’interface et les textes d’entrées.

## Grille et espacement

- Page : `--page-max` 75rem, marge `--page-pad` = `clamp(1.25rem, 5vw, 4rem)`.
- Douze colonnes (`--grid-columns`), gouttière `--gutter` de 2rem (1,5rem à
  960 px et moins).
- Mesure du texte `--measure` 39rem ; blocs larges `--measure-wide` 49,3rem.
- Espacements `--space-1` à `--space-11` : 0,25 / 0,5 / 0,75 / 1 / 1,5 / 2 /
  3 / 4 / 6 / 8 / 10rem. Sur téléphone, `--space-9` à `--space-11` passent à
  4,5 / 5,5 / 6,5rem.
- Article à partir de 1180 px : marge gauche sur les colonnes 1-2, texte sur
  3-10, colonnes 11-12 libres (elles portent le rail de lecture en Trail et
  Espace).
- Header : `--header-height` 4,75rem (6,25rem sous 768 px, 9rem sous 360 px).
  `--header-pinned` vaut cette hauteur, ou 0 quand la fenêtre fait 520 px de
  haut ou moins ; `--scroll-offset` = `--header-pinned` + 24 px.

## Langage de lignes

Un seul vocabulaire de traits sert l’interface, les scènes, les rails de
lecture et les figures :

- **trace chaude** : la partie parcourue, en `--accent-primary` (ou la lumière
  de la scène), qui s’arrête toujours au voyageur ;
- **fantôme en pointillés** : ce qui reste à parcourir ou ce qui n’arrive pas ;
- **anneaux ouverts** : les checkpoints, pleins une fois franchis ;
- **frontière en tirets** : une limite de responsabilité, nommée en petites
  capitales.

Dans l’interface :

- **Filets** : `--rule` (1 px, `--divider`) entre les rangées, `--rule-strong`
  au-dessus d’un groupe (tête de tableau, navigation de fin d’article, code).
  Aucune boîte autour d’un groupe.
- **Labels** : Hanken 600 en capitales espacées (`--type-label`), en
  `--text-secondary` ou `--text-muted`.
- **Liens** : sans décoration par défaut. Dans le contenu, un lien sans classe
  est en `--accent-text`, souligné d’un filet de 1 px à 0,2 em, porté à 2 px
  au survol. Les liens d’interface (`.shell-link`) ont un soulignement en
  `--divider-strong` qui passe à l’accent et une flèche qui avance de 4 px au
  survol.
- **Champs** : un seul trait inférieur (`--rule-field`, 1 px
  `--text-muted`), sans fond ni cadre ; les listes déroulantes ont un chevron
  dessiné.
- **Marque de l’état courant** : un trait de 14 × 1,5 px en
  `--accent-primary` (page courante, thème, langue), une encre plus forte
  (catégorie, section du sommaire), jamais un fond.
- **Focus** : contour de 2 px en `--focus-ring`, décalé de 3 px, rayon 2 px.
  Les entrées dessinent le focus autour de toute l’entrée ; les contrôles du
  header autour de leur texte ou de leur glyphe.
- **Rayons** : `--radius` 3 px pour les images et plaques, `--radius-small`
  2 px pour le code en ligne et le focus. Les seuls cercles sont les anneaux,
  le bouton de retour au sommaire et le bouton de lecture des animations.

## Composants

### Header et sélecteur d’apparence

Le header est collant (`position: sticky`), de hauteur fixe par point de
rupture, sans fond vitré ni flou. Sur la couleur de la page, un filet
apparaît dès que la page a défilé (`data-scrolled`).

Sur l’accueil Trail et Espace, le header flotte sur le ciel tant que la scène
est au repos : pas de fond, pas de filet, encres `--on-scene`. Dès que l’image
remonte sous lui (`data-scene-passed`), il redevient la barre pleine de la
couleur de la page.

Desktop : marque à gauche (Fraunces 400, 21 px), puis trois groupes à droite
séparés par des filets verticaux de 1 rem : Thèmes et À propos (Hanken 500,
15 px), le sélecteur d’apparence, EN / FR. Sur l’accueil, la marque reste
discrète (opacité 0) tant que le titre du hero n’est pas passé sous le header,
ou tant que la scène est au repos ; elle reste dans l’ordre de tabulation et
apparaît quand elle reçoit le focus.

Le sélecteur d’apparence présente les quatre thèmes en ligne, sous la forme
d’un groupe de boutons radio natifs : quatre glyphes au trait (soleil, lune,
sommet, planète à anneau ; grille de 20 px, trait de 1,3), avec le nom du
thème courant à côté. Chaque option fait 2,25 × 2,75 rem et le bouton radio
invisible couvre toute l’option. Le thème courant porte le trait de 14 ×
1,5 px sous son glyphe. Le nom est masqué entre 768 et 960 px et sous 390 px.
Il n’y a ni menu à ouvrir ni popover à fermer : le groupe est un seul arrêt de
tabulation, les flèches passent d’un thème à l’autre et le choix est conservé
pendant la navigation.

Comme les flèches appliquent le thème, changer de thème ne doit jamais
décharger la page : une transmission du thème Espace déjà affichée le reste
quand le lecteur passe à un autre thème. Un clic ou un toucher choisit un thème
sans y laisser le focus : la flèche suivante fait défiler la page au lieu de
changer de thème. Au clavier, le focus reste sur le groupe, comme pour tout
groupe de boutons radio. Pendant un changement de thème, les transitions du
header sont coupées (`data-theme-swap`).

Points de rupture :

- 960 px et moins : espaces réduits, nom du thème masqué ;
- sous 768 px : deux rangées (marque et navigation ; glyphes et langues),
  chaque cible fait 44 × 44 px ;
- sous 360 px : trois rangées ;
- 520 px de haut ou moins : le header n’est plus collant.

### Sélecteur de langue

Les codes EN et FR séparés par une barre oblique, deux boutons avec
`aria-pressed`, la langue courante marquée par le trait d’état. Chaque bouton
nomme sa langue dans sa propre langue (`English`, `Français`) : ce nom est le
contenu réel du bouton, masqué visuellement (`.lang-name`) ; le code,
`aria-hidden`, en est l’abréviation visuelle. Le nom ne doit jamais être
masqué par `display: none`, sinon le bouton n’aurait plus de nom.

Tous les liens sont construits depuis la locale active. Une page française ne
doit jamais introduire silencieusement un lien `/en`.

### Accueil : masthead, entrées et liste

**Masthead Clair et Sombre** (`.simple-theme-hero`) : le titre du site sur huit
colonnes en `--step-hero` (une version plus petite pour un titre de plus de
14 caractères, le titre français), l’accroche en italique, et sur les colonnes
9-12 le résumé de l’auteur et le compte « 58 articles depuis … ». Dessous, un
horizon de trois crêtes (`HorizonRidges`, `--ridge-1` à `--ridge-3`) sous une
bande de lumière `--horizon-light`. Clair et Sombre ne diffèrent que par
leurs tokens.

**Ordre de la page** : masthead ou scène, Carnet de bord (Espace seulement),
article « À la une », contrôles de découverte, six cartes, puis l’index.

**À la une** (`.lead-story`) : toujours le dernier article public, fixé
au-dessus des contrôles : filtrer ou trier ne le déplace pas. Couverture 16:9
sur huit colonnes, texte sur quatre : label « À la une », titre Fraunces 300
en `--step-feature` (plus petit au-delà de 52 caractères), sous-titre
italique, résumé, tags, et sur un filet aligné sur le bas de la couverture la
date, le temps de lecture et « Lire l’article ».

**Une entrée** est un bloc dont le titre est le seul lien. Le lien est étendu
à toute l’entrée par un pseudo-élément ; son nom accessible reste le titre
visible, et le focus est dessiné autour de l’entrée. Au survol, le
soulignement du titre s’étend et la couverture s’agrandit à 1,018 sur
`--motion-zoom`.

**Cartes** : six articles sur deux colonnes (gouttière de 4,5rem), couverture
16:10 au rayon de 3 px avec filet intérieur `--cover-edge`, date et temps de
lecture, titre Fraunces 28 px, sous-titre, tags. Les tags sont des mots
séparés par des points médians, trois au plus, puis « +n » (« n tags
supplémentaires » pour les lecteurs d’écran). Le résumé reste indexé par la
recherche sans être affiché dans la carte.

**Index** : tous les articles suivants, sous « Plus anciens » (« Plus
récents » quand le tri est croissant) avec l’intervalle affiché (« 8–58 sur
58 »). Une rangée par article sur un filet : date (colonnes 1-2), titre
Fraunces 22 px et sous-titre (3-9), thème (10-11), temps de lecture (12). Des
requêtes de conteneur ne gardent que la date et le titre sous 54rem, puis
posent la date au-dessus du titre sous 36rem. Il n’y a pas de pagination.

**Carnet de bord** (Espace seulement) : à gauche, sur quatre colonnes, le
label « Canal personnel », « Carnet de bord » en titre h1, une phrase, une
trajectoire pointillée en accent et la note « Visible uniquement dans le thème
Espace » avec le glyphe à anneau ; à droite, les transmissions numérotées en
Fraunces (001, 002…), couvertures 3:2, séparées par des filets. La colonne de
gauche n’est pas collante. Sous 1180 px, elle passe au-dessus et la
trajectoire disparaît.

### Contrôles de découverte

Une section qui occupe au moins la hauteur de la fenêtre sous le header
(`id="posts"`), ouverte par « Derniers articles » et le compte des résultats
(`role="status"`), avec « Réinitialiser les filtres » dès qu’un filtre est
actif.

La rangée de contrôles est posée entre deux filets :

- catégories (Tous les articles, Ingénierie, Data, IA, Trail, Parcours) en
  boutons texte avec `aria-pressed` ; la courante est en `--text-primary`
  avec un trait de 1 px ;
- recherche (« Titre, résumé ou tag »), Tag et Tri en champs soulignés, aux
  emplacements fixes ;
- la rangée passe sur deux lignes quand son conteneur fait moins de 71,24rem.

Sur téléphone, les catégories défilent sur une seule ligne avec un fondu et un
chevron au bord tant qu’il en reste à droite ; la recherche et le bouton
« Filtres » partagent une ligne ; Tag et Tri s’ouvrent dessous, et le bouton
affiche en accent le nombre de réglages appliqués. Le panneau s’ouvre de
lui-même quand l’URL en contient déjà un. Les champs font 16 px et chaque
contrôle offre une cible d’au moins 44 px.

Les catégories filtrent la liste publique, se combinent à la recherche et au
tri, et sont conservées dans l’URL lors d’un changement de langue. Changer de
catégorie réinitialise le tag précis, et le filtre par tag ne propose que les
tags de la catégorie choisie. Les variantes EN/FR des tags sont regroupées sans
modifier les tags des articles : chaque sujet apparaît une fois, dans la
langue du lecteur. La table d’alias vit dans
`src/features/posts/content/discovery.ts` ; un test échoue si un article
traduit introduit un tag qui n’y figure pas, ou si un article public ne tombe
dans aucune catégorie.

### Header d’article

À partir de 1180 px :

- marge (colonnes 1-2) : lien de retour, badge de transmission en Espace,
  date et temps de lecture empilés, tags en liste verticale (liens vers la
  liste filtrée, ou texte quand aucun article public ne porte ce tag) ;
- titre (colonnes 3-10) en `--step-h1`, plus petit au-delà de 64 caractères,
  puis le sous-titre en italique ;
- couverture 3:2 sur les mêmes huit colonnes, rayon de 3 px, filet intérieur
  `--cover-edge`, fond `--surface-1` pendant le chargement.

Entre 641 et 1179 px, une seule colonne : la marge devient une ligne au-dessus
du titre (retour, badge, faits séparés par un point médian, tags). Sur
téléphone, la couverture va jusqu’aux bords de la fenêtre. Le visuel ne passe
jamais avant le titre.

### Prose

Hanken Grotesk 19 px / 1,7 en `--text-primary` sur la couleur de la page,
mesure de 39rem, `hanging-punctuation`. Seul le texte courant est limité à la
mesure ; les autres blocs prennent la colonne. `.post-width-full` occupe les
colonnes 3-12 en Clair et Sombre à partir de 1180 px.

- h2 : Fraunces 350, 36 px, précédé de `--space-9` ; h3 : 23 px, avec un
  numéro d’étape (`.post-step-number`) en accent ;
- puces : un court trait atténué ; listes ordonnées : chiffres Fraunces en
  `--accent-text` ;
- citation et `.highlight` : Fraunces italique en `--type-quote` derrière un
  filet d’accent de 1 px, 21 em au plus ;
- code en ligne : 0,86 em sur `--surface-1`, filet intérieur `--divider`,
  rayon de 2 px, sans retour à la ligne sur desktop ; sur téléphone,
  `max(1rem, 0.9em)` et coupure autorisée ;
- espacements : 1,5rem entre blocs, `--space-7` autour des figures,
  `--space-6` autour du code et des tableaux ;
- pas de césure automatique sur téléphone.

### Code

Une plaque `--surface-1`, filet fort au-dessus et filet fin au-dessous, sans
boîte ni ombre. La rangée de tête porte le nom du langage (tiré de
`data-code-language`) et un bouton Copier de 44 px. IBM Plex Mono 14 px / 1,7
(16 px sur téléphone, où la plaque va jusqu’aux bords de la fenêtre).

Quatre encres seulement, données par les tokens `--code-*` : l’encre du
texte, l’atténué en italique pour les commentaires, l’accent chaud pour les
mots-clés, l’accent froid pour les chaînes et les nombres. Aucun thème de
highlight.js n’est importé.

Une ligne trop longue défile dans le `code` ; un fondu marque le bord droit
quand le bloc défile, et le focus est dessiné sur le `pre`. Un bloc qui
déborde devient un groupe nommé et focalisable ; un bloc qui tient n’ajoute
aucun arrêt de tabulation.

### Tableaux

Ni grille ni boîte : têtes de colonnes en labels sur un filet fort, filets
fins entre les rangées, première colonne en Fraunces 19 px comme titre de
rangée, cellules alignées à droite sans retour à la ligne.

Le tableau est enveloppé dans un groupe nommé, focalisable, qui défile
latéralement. Un fondu avec un chevron (`.article-table-edge`) n’apparaît que
s’il reste du tableau à droite (`@container scroll-state(scrollable: right)`).
Sur téléphone, les colonnes ont une largeur minimale (8,5rem, 10rem pour la
première) et le tableau défile : il ne se transforme pas en fiches empilées.

### Sommaire

À partir de 1180 px : une liste collante dans la marge gauche, sous le label
« Sommaire », avec un filet à gauche ; elle défile d’elle-même si elle est plus
haute que la fenêtre, avec des fondus. La section en cours de lecture reçoit
`aria-current="location"`, l’encre `--text-primary` et une marque d’accent de
1,5 px.

Sous 1180 px : un bouton de divulgation entre la couverture et le texte.
Échap ferme la liste et rend le focus au bouton ; un clic ailleurs la ferme.
Une fois la liste remontée hors de la fenêtre, un bouton rond de 48 px en bas
à droite, bordé de `--rule-field`, ramène au sommaire ; il apparaît quand le
lecteur remonte dans le texte.

### Figures et leurs cadres

Une figure est une **plaque** et une **légende**. La plaque est le fond du
dessin (`--visual-surface`) avec le rayon de 3 px, sans bordure ni ombre. La
légende est posée dessous, dans la mesure du texte, en `--type-ui` atténué ;
elle commence par « Fig. N », numéroté par un compteur CSS remis à zéro à
chaque article et suspendu dans une colonne de 4,25rem. Sur téléphone, la
plaque va jusqu’aux bords de la fenêtre ; la légende reste dans la colonne.

Le même cadre s’applique aux diagrammes, aux posters des scènes, aux
animations, aux scènes natives et aux jeux :

- **animations** : les contrôles de Remotion sont désactivés ; un seul bouton,
  un anneau ouvert de 28 px dans une cible de 44 × 44 px, est posé sous la
  plaque sur la première ligne de la légende, aligné à droite. Il met en pause,
  relance, et rejoue depuis le début une fois l’animation finie ;
- **films** : la plaque et le filet `--cover-edge` ; l’image garde son rendu ;
- **jeux** : une carte de titre 16:9 avec un anneau de 4rem et un glyphe de
  lecture, jusqu’au clic du lecteur ;
- **diagrammes** : labels en Hanken Grotesk, traits fins, sans filtre ni
  flou.

### Fin d’article

- un trait d’accent (`.trail-line`) ouvre la navigation précédent / suivant :
  label et titre Fraunces en `--step-row`, sous un filet fort ;
- « D’après les tags communs », puis « À lire ensuite » en h2 sur un filet
  fort : une recommandation principale (couverture sur les colonnes 1-6,
  titre, résumé et « Lire l’article » sur 8-12) ;
- trois articles liés côte à côte ; avec un ou deux, des rangées (couverture
  sur 1-3, texte sur 4-12). Sur téléphone, des rangées compactes avec une
  vignette carrée de 6,5rem.

### Pied de page

Un filet, puis trois groupes sur la grille : la marque en Fraunces 350 28 px
et l’accroche en italique (colonnes 1-5), cinq liens (Thèmes, À propos, flux
RSS ; GitHub, LinkedIn ; colonnes 7-9), le colophon (10-12) : « Composé en
Fraunces et Hanken Grotesk. » Le nom dans le pied de page n’est pas un lien.
Sur tablette le colophon passe dessous ; sur téléphone tout est sur une
colonne, avec des liens de 44 × 44 px.

Chaque page se termine sur un horizon : les crêtes de `HorizonRidges`
retournées en Clair, Sombre et Trail, le limbe de la planète en Espace (un arc
avec une ligne d’accent dégradée et des anneaux en `--text-secondary`).

### Petites pages

À propos, l’index des thèmes, une page de thème, la page 404 et l’erreur de
chargement partagent la tête de page du shell (`.shell-page-head`) : le label
dans les colonnes 1-2, le titre en `--type-h1` et un chapô en italique
Fraunces à partir de la colonne 3 ; sous 1180 px, tout s’empile sur
`--measure-wide`. À propos range ses sections en rangées sur un filet (titre
dans la marge, texte sur huit colonnes). Une page de thème reprend les formes
de l’accueil (deux cartes, puis l’index). La page 404 et l’erreur de
chargement dessinent une trace : la partie parcourue en accent, un anneau
ouvert, le reste en pointillés atténués (`.shell-trace`).

## Scène Trail

Ce qui est dessiné (`MountainScene.tsx`, géométrie générée par
`scripts/generate-mountain-scene.mjs`) : une scène de 1920 × 1080 ancrée en
bas à droite, en trois plans qui partagent le même repère.

- **ciel** : un dégradé vertical de `#081820` à une bande rose `#cd9c91`
  au-dessus de l’horizon, une lueur d’aube radiale, des étoiles en trois
  magnitudes, un soleil qui se lève derrière le col ;
- **plan lointain** : les chaînes lointaines et le massif à deux sommets ; la
  lumière d’aube sur ses faces est un petit SVG à part dont seule l’opacité
  change ;
- **plan proche** : la pente, le premier plan peint dans la couleur de la page,
  la trace (filet de 2 unités ; la partie parcourue en pas de 3 unités
  `#fff3dc`), deux checkpoints en anneaux ouverts `#f6d8bb`, le mât et le
  fanion du col, le coureur en deux poses de foulée.

Les crêtes sont générées avec un aléa à graine (mulberry32) et un déplacement
du point médian ; un lissage de Chaikin adoucit les chaînes lointaines. Le
plan des étoiles commence sous le header, et le générateur ne garde que les
étoiles éloignées du texte du hero, pour chaque cadrage. Le pied de la scène s’efface dans la couleur de la page.

Ce que fait le défilement (`useMultiplaneCamera.ts`) : la scène est dans une
coque de `100svh` + `--trail-scroll` (`clamp(600px, 100svh, 1000px)` ;
`clamp(480px, 85svh, 760px)` à 640 px de large et moins ;
`clamp(420px, 140svh, 600px)` à 500 px de haut et moins), avec une scène
collante à `top: 0` sur `100svh`.

- le ciel ne bouge pas ; le plan lointain monte de 27 unités, le plan proche
  de 54 : la profondeur tient à cette différence, par translation seule ;
- le coureur part de 7,5 % de la trace et s’arrête 18 unités sous le fanion ;
  il rapetisse d’environ 28 % en approchant du col, se penche avec la pente
  (35 % de la pente, 14° au plus) et change de foulée toutes les 24 unités ;
- l’aube suit le défilement : les étoiles s’éteignent, la lumière monte sur les
  sommets, le soleil s’élève de 160 unités en dérivant de 28 vers la gauche ;
- la partie éclairée de la trace s’arrête toujours aux pieds du coureur ; les
  checkpoints se remplissent quand il les a passés.

Le titre est posé dans le ciel dégagé, aligné sur la grille, sur une seule
ligne, en encre `--on-scene` ; l’accroche en `--on-scene-soft`.

Cadrages (`mountainFraming.ts`) : large ; portrait quand le rapport
largeur/hauteur est de 5/4 ou moins (on regarde la partie droite de la même
scène sous un ciel plus haut) ; bas quand la fenêtre fait 500 px de haut ou
moins. En portrait, la scène descend dans son cadre si le sommet risque de
toucher le texte. Le coureur est dessiné plus grand en portrait et en bas
cadrage pour garder sa taille à l’écran.

**Poster** (mouvement réduit) : la coque fait `100svh`, la scène n’est plus
collante ; le coureur est entre les deux checkpoints, les dernières étoiles,
les sommets dans la lumière d’aube, le soleil encore à demi caché.

## Scène Espace

Ce qui est dessiné (`SpaceScene.tsx`, géométrie générée par
`scripts/generate-space-scene.mjs`) : le même cadre de 1920 × 1080, en trois
plans.

- **étoiles** : un champ à graine fixe (4242) en trois magnitudes, les plus
  brillantes avec des aigrettes ; le plan des étoiles commence sous le header,
  et aucune étoile n’est dessinée autour des lignes du hero : ces zones sont
  mesurées à la mise en page (`computeStarClearings`), jamais pendant le
  défilement ;
- **planète** : rayon 1000, centrée sous le cadre (1620, 1500), si bien que
  seul son limbe entre par le bas à droite ; terminateur doux, bandes
  découpées au disque par le générateur, anneaux en filet inclinés de 20° ;
  une petite lune sur une orbite en pointillés ;
- **vol** : une trajectoire en pointillés qui part du bas à gauche et passe
  au-dessus de la planète jusqu’à l’orbite de la lune, deux checkpoints en
  anneaux, un sillage découpé en pièces, et le vaisseau : une fléchette de
  lumière avec une lueur chaude à l’arrière (`SpaceShipMark`).

Le plan du vol se déplace avec celui de la planète : la trajectoire ne peut pas
se décoller de la planète, quel que soit le format.

Ce que fait le défilement (`useRocketCamera.ts`) : même coque et même scène
collante que Trail.

- les étoiles ne bougent pas ; la planète et le vol descendent ensemble de
  40 unités sur tout le défilement ;
- le vaisseau part de 20 % de la trajectoire en cadrage large (là où elle
  entre dans l’image sur les cadres étroits ou bas) et la parcourt sans jamais
  reculer ; chaque pièce du sillage et chaque checkpoint s’allument une fois
  dépassés ;
- à partir de 84 % du vol, l’orbite de la lune s’allume.

Le titre et l’accroche sont posés dans le ciel ; sous eux, un lien texte en
`--accent-text` annonce le Carnet de bord (« Signal détecté // 3
transmissions personnelles »). Sur téléphone il passe sur deux lignes, coupé
après « // », l’anneau suspendu dans la marge.

Cadrages (`spaceFraming.ts`) : large ; portrait à 5/4 ou moins ; bas à
600 px de haut ou moins. La planète et le vol descendent quand il le faut pour
que l’orbite reste sous le header, que le limbe et la trajectoire passent sous
le texte et jamais contre lui. Le vaisseau est dessiné à l’échelle 1,15 en
cadrage large, 1,44 en portrait, 1,8 en bas cadrage.

**Poster** (mouvement réduit) : la coque fait `100svh` ; le vaisseau est à
55 % de la trajectoire, son sillage derrière lui, la trajectoire pointillée
devant, la lune au bout.

Les deux scènes : aucun `filter`, masque ou découpe ; seuls des transforms et
des opacités changent au défilement, et rien n’est écrit sur la scène pendant
le défilement. Les deux scènes sont décoratives (`aria-hidden`) ; le lien du
signal est leur seul contrôle. En contraste forcé, les plans sont masqués et
la coque fait un écran.

## Progression de lecture

Un seul calcul pour les trois dispositifs (`ReadingProgressBar.tsx`) : la
lecture commence quand le haut de l’article est à 20 % de la fenêtre.

**Clair et Sombre**, et toute fenêtre de moins de 1180 px de large ou de
600 px de haut : une ligne de 2 px en `--accent-primary`, fixée sous le header
(`--header-pinned`), qui se remplit par `scaleX` (`role="progressbar"`).

**Trail, « l’ascension »** : dans les colonnes 11-12, une miniature de
156 × 452 de la scène d’accueil (relief exagéré) : les chaînes, le massif
dans sa lumière d’aube, une route en pointillés qui devient trace derrière le
coureur, le fanion au sommet. Le coureur (`TrailRunnerFigure`) monte avec la
lecture, se retourne quand le lecteur remonte, et garde une seule pose en
mouvement réduit.

**Espace, « le vol »** : la trajectoire tournée pour gravir le rail avec une
inclinaison de 10°, une planète miniature à anneaux en bas, les étoiles de la
scène tenues à l’écart de la trajectoire, le sillage allumé derrière le
vaisseau, qui avance linéairement avec la lecture. Au départ il attend sur
l’aire de lancement ; à la fin, l’orbite pointillée de la lune laisse place à
l’orbite éclairée.

Les deux rails portent un anneau par section h2, placé à sa position de
défilement : ouvert devant, plein une fois passé, plein et cerclé pour la
section en cours. Sous le dessin, la valeur en `--step-small` ; le texte
accessible est dans `aria-valuetext` (« 58 % de l’ascension », « 58 % du
vol »). Les rails ne sont jamais rendus quand
`(max-width: 900px), (max-height: 520px)` correspond. En contraste forcé, la
ligne passe en `Highlight` et les rails gardent leurs encres.

## Mouvement

Le mouvement explique une progression ou une profondeur. Il ne retarde jamais
l’accès au contenu.

- durées : `--motion-fast` 0,18 s, `--motion-base` 0,32 s, `--motion-zoom`
  0,9 s ; courbe `cubic-bezier(0.22, 1, 0.36, 1)` ;
- changement de page : un fondu d’opacité (`viewSwap`) ; changement de thème :
  un fondu des couleurs de la page ;
- les scènes apparaissent en 0,6 s, puis ne bougent qu’avec le défilement ;
  un défilement produit au plus une image par `requestAnimationFrame` ;
- quand le thème change alors que le lecteur est encore sur le hero, le
  nouveau hero repart de son début ;
- au survol, une couverture s’agrandit de 1,8 % et la flèche des liens avance ;
- les diagrammes peuvent boucler une animation courte, jamais indispensable.

Mouvement réduit (`prefers-reduced-motion: reduce`) : animations coupées et
transitions ramenées à 0,01 ms (`base.css`), les scènes deviennent leur
poster sur un écran, les diagrammes leur image fixe, le zoom des couvertures
disparaît, le coureur du rail garde une pose, les animations d’article
affichent leur poster avec la narration.

## Accessibilité et localisation

### Règles dont dépend le dessin

- chaque contrôle offre une cible de 44 px, tags et bouton Copier compris ;
- un lien d’évitement est le premier arrêt de tabulation ;
- l’état courant a toujours une forme en plus d’une teinte : trait sous la
  page, le thème et la langue, `aria-current`, anneau plein ou cerclé ;
- le focus est un contour en `--focus-ring` ; en contraste forcé les marques
  passent en `Highlight`, le header en `Canvas` et ses filets en `CanvasText` ;
- la navigation côté client met le focus sur le `h1` de la nouvelle page, ou
  sur l’ancre visée, sans faire défiler ;
- l’accent texte est séparé de l’accent des traits en Clair ;
- les étoiles ne passent jamais derrière le texte ni sous le header ;
- les titres des entrées et les intertitres ne coupent pas un composé à trait
  d’union, ne commencent pas une ligne par un signe double français et ne
  laissent pas un mot d’une lettre en fin de ligne (`splitUnbreakableRuns`,
  `.text-together`) ;
- la couverture raster `header` possède un texte alternatif localisé ; dans
  une entrée de liste, la couverture répète le titre, qui est le lien : elle
  est décorative (`alt=""`) ;
- les SVG techniques `card` et `header` de fallback sont décoratifs et
  utilisent `aria-hidden="true"` ;
- la version `inline` possède un `title`, un `desc` et une légende ;
- une branche ou un état ne doit pas être identifiable uniquement par sa
  couleur ;
- une scène animée ne prend jamais le focus du lecteur, ni quand elle démarre
  ni quand elle s’arrête ;
- les labels essentiels restent lisibles à `390px` de large ;
- les menus, filtres, entrées et changements de langue restent utilisables au
  clavier.

### Localisation

Le texte d’un diagramme n’est pas dupliqué dans les fichiers MDX. `PostVisual`
contient les versions française et anglaise de ses titres, descriptions,
légendes et labels.

`ArticleDiagram` déduit automatiquement la locale active. Les versions FR et EN
d’un même article doivent insérer le diagramme au même emplacement sémantique.

## Ce qui ne doit pas revenir

Cette direction a retiré les éléments suivants ; ils ne doivent pas être
réintroduits :

- le header vitré avec flou d’arrière-plan (`backdrop-filter`) ;
- les ombres portées, et toute lumière obtenue par `filter`, flou ou mode de
  fusion, dans l’interface comme dans les scènes et les figures ;
- Space Grotesk et Manrope ; la monospace pour les labels, tags et
  métadonnées ;
- le thème de coloration highlight.js et l’éditeur sombre : le code prend ses
  quatre couleurs dans les tokens du thème ;
- la grille topographique de fond du hero ;
- dans la scène Espace : la nébuleuse, les astéroïdes, la poussée, l’onde de
  poussière au décollage et l’orbite continue ; les anciens fichiers SVG et
  PNG de la fusée et de la planète ;
- dans la scène Trail : la lampe frontale du coureur et l’indicateur de
  défilement ;
- les pastilles, onglets remplis et fonds colorés dans les contrôles de
  découverte ;
- la grille de cartes sans fin et la pagination : six cartes, puis l’index ;
- le widget flottant de progression et sa pastille de pourcentage ;
- le menu ou popover du sélecteur d’apparence ;
- les panneaux et cadres autour des groupes : un filet suffit ;
- un second nom de site visible en même temps que le titre du hero.

## Le système visuel éditorial

Le système est organisé en deux couches complémentaires :

- `src/shared/components/PostEditorialArt.tsx` fournit les couvertures
  éditoriales raster liées à chaque article ;
- `src/shared/components/PostVisual.tsx` fournit les SVG techniques et leurs
  figures accessibles dans le raisonnement de l’article.

Une couverture peut suggérer une situation, une tension ou une trajectoire. Un
diagramme doit expliquer une relation de système. La couverture ne remplace
jamais le diagramme.

### Grammaire des diagrammes

Une ligne principale représente le chemin utile à la compréhension :
parcours, requête, signal, décision ou durée.

- une direction principale par diagramme ;
- un début et une fin identifiables ;
- des flèches seulement lorsqu’elles apportent une information de sens ;
- des embranchements réservés aux erreurs, alternatives ou escalades réelles.

Les nœuds représentent les états ou acteurs importants, en formes simples. La
couleur d’un nœud a une signification :

- `--visual-line` : étape normale du système ;
- `--visual-ok` : sortie correcte ou objectif atteint ;
- `--visual-hot` : checkpoint, frontière ou décision humaine ;
- `--visual-danger` : arrêt, échec ou escalade.

Un checkpoint matérialise une preuve, un contrôle, un jalon temporel ou un
point de validation ; il n’est jamais décoratif. Une frontière en tirets
représente une limite de responsabilité ou de privilège (réseau client,
runtime borné, fenêtre de course, périmètre d’exécution) ; elle est nommée.

### Médias dans l’article

`src/shared/components/ArticleMedia.tsx` ajoute une troisième couche, réservée
au corps des articles : des figures SVG animées qui montrent un changement dans
le temps, une pression, une répétition ou un passage de relais. Elles servent
notamment à illustrer le polling contre le SSE, les tempêtes de reconnexion, la
pression mémoire Redis, la backpressure, le debounce, la réconciliation CI, la
revue de code assistée par IA, la boucle Product OS et le cycle de vie d’un
document.

Ces figures ne sont pas utilisées dans les entrées de liste ni les headers.
Elles utilisent les mêmes tokens que les diagrammes techniques, mais leur rôle
est narratif : donner à une section dense un mouvement ou une pause contrôlée.
Les deux compositions de type meme sont originales, sans image, personnage,
logo ou texte repris d’une franchise ou d’un meme existant.

Contrat d’un média d’article :

- une idée temporelle ou une rupture de rythme doit être visible en quelques secondes ;
- la figure possède un `title`, un `desc` et une légende localisés ;
- l’état statique conserve l’information lorsque le mouvement est réduit ;
- aucune information indispensable ne dépend uniquement de l’animation ou de la couleur ;
- la version française et la version anglaise utilisent le même `mediaId` au même emplacement sémantique.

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
storyboard générique en trois étapes. `<MotionScene id="…" />` place une scène
supplémentaire à un endroit précis de l’article.

Contrat d’une scène :

- elle montre ce que les paragraphes voisins expliquent, avec les données, le
  code, les chiffres et le vocabulaire de l’article ; rien n’est inventé ;
- le mouvement a un sens : une donnée, un temps, une pression ou une
  responsabilité se déplace ; la forme préférée est l’avant/après ou le rejeu
  de la même entrée sous une règle modifiée ;
- deux canevas conçus séparément : large `960 × 420` et compact `540 × 520`,
  chacun suivi de sa bande de narration (composition de `960 × 540` et de
  `540 × 720`) ;
- une narration en 3 à 6 temps (`beats`) décrit ce qui est à l’écran ; elle
  sert aussi d’alternative textuelle dans le poster statique ;
- le poster (`posterFrame`) est le même dessin figé : mouvement réduit,
  impression, chargement ;
- couleurs uniquement par tokens, sens toujours doublé d’un mot ou d’un glyphe ;
- tous les mots à l’écran sont localisés, sauf code et identifiants.

Langage visuel des scènes : la plaque est plate (`--scene-plate`, la surface
des figures) ; les acteurs sont des cartes découpées dans la couleur de la
page (`--scene-card`), bordées d’un filet, au rayon de 3 ; les structures sont
des filets fins ; les verdicts et mesures sont de petites étiquettes
encadrées (`Tag`), pas des pastilles ; le code reprend les
quatre encres `--scene-code-*`. Aucune ombre portée ; `.scene-glow` n’a
plus d’effet. Le kicker est en
petites capitales après une trace chaude ; la bande de narration est une suite
de filets que la trace chaude remplit. À chaque instant, un seul élément porte
la couleur à pleine intensité : la couleur est un événement, pas une
décoration. Le mouvement montre les objets qui voyagent (paquet avec traîne,
carte qui rejoint sa destination, lien qui transporte un flux) plutôt que des
flèches qui apparaissent.

Les quatre thèmes ne changent la scène que par leurs tokens. Une scène peut
ajouter une touche décorative propre à un thème (`scene-only-<thème>`), jamais
une information.

Le guide d’écriture et la boîte à outils sont décrits dans
`src/features/posts/motion/bespoke/README.md`. La page de développement
`/blog/scene-lab.html?id=<id>` affiche chaque temps d’une scène par thème et
par canevas.

### Artwork de couverture

Les couvertures sont utilisées dans l’article « À la une », les cartes de la
liste, le Carnet de bord Rocket, le header de l’article et les recommandations
de fin d’article. Elles doivent respecter les invariants suivants :

- une idée focale immédiatement identifiable et reliée au sujet de l’article ;
- une composition lisible à la taille d’une carte, avec un cadrage robuste dans
  tous les cadres (16:9, 16:10, 3:2, vignette carré) ;
- une finition éditoriale cohérente, sans accumulation d’objets ou de symboles
  génériques ;
- une influence manga, cartoon, pixel art, sport ou pop culture seulement si
  l’image reste originale ; aucun personnage, logo, slogan ou élément de
  franchise reconnaissable ne doit être copié ;
- aucun texte lisible généré dans l’image : le titre et le sous-titre restent
  dans l’interface ;
- un texte alternatif anglais et français décrivant le sujet visuel, sans
  prétendre décrire un diagramme technique qui n’est pas présent.

Les sources sont optimisées en AVIF, WebP et JPEG sous
`src/assets/images/posts/editorial/`. Le composant utilise `<picture>` avec des
`sizes` qui suivent la grille de chaque emplacement ; le chargement est
différé, sauf pour le header d’article et l’article « À la une » en Clair et
Sombre, qui sont le plus grand rendu de leur page. Une couverture préparée
pour un article en brouillon reste invisible tant que le frontmatter ne le
rend pas public.

Le cadre appartient à l’emplacement, pas à l’image : `figures.css` ne donne à
l’artwork ni bordure, ni rayon, ni ombre ; `home.css` et `article.css` posent
le rapport, le rayon de 3 px, le fond `--surface-1` et le filet intérieur
`--cover-edge`. L’image remplit le cadre en `object-fit: cover`.

### Choix du langage visuel

| Contexte | Composant | Langage attendu |
| --- | --- | --- |
| Entrée de liste ou header d’article | `PostEditorialArt` | Image éditoriale, une idée forte, cadrage mémorable |
| Architecture, protocole, workflow, sécurité ou fiabilité dans l’article | `ArticleDiagram` / `PostVisual` | SVG technique, relations explicites, checkpoints et frontières |
| Évolution dans le temps, pression, répétition ou pause narrative | `ArticleMedia` | SVG animé, mouvement court, légende et fallback statique |
| Article sans couverture mappée | `PostVisual` | Fallback topographique ou visuel système existant |

Tous les visuels techniques utilisent un `viewBox` commun de `900 × 480`. Cela
permet de réutiliser la même géométrie dans trois contextes sans maintenir trois
illustrations différentes.

### Variante `card`

Objectif : identifier rapidement l’article dans une liste.

- le cadre est celui de l’emplacement : 16:10 dans les cartes, 16:9 pour
  « À la une », 3:2 dans le Carnet de bord ; la hauteur propre de la variante
  (`176px`) ne s’applique qu’hors de ces cadres ;
- la couverture éditoriale utilise un cadrage `cover` et un point focal stable ;
- lorsqu’aucune couverture n’est mappée, `PostVisual` fournit le fallback
  système ;
- les SVG de fallback sont décoratifs avec `aria-hidden="true"` ;
- aucun texte indispensable ne doit être présent uniquement dans cette version.

### Variante `header`

Objectif : accompagner le titre de l’article sans le concurrencer.

- couverture 3:2 sous le titre, sur les mêmes huit colonnes, à partir de
  1180 px ; sous le titre aussi sur tablette et téléphone, jusqu’aux bords de
  la fenêtre sur téléphone ;
- couverture éditoriale ou géométrie technique complète selon le mapping ;
- le visuel reste secondaire au titre, aux métadonnées et au sous-titre ;
- pour un SVG décoratif, `aria-hidden="true"` est correct car le titre et
  l’article portent déjà le sens.

### Variante `inline`

Objectif : être une figure éditoriale autonome dans le raisonnement de l’article.

- ratio actuel `15 / 8` ;
- rendu dans un élément `figure` avec `figcaption`, dans le cadre commun
  (plaque et légende numérotée) ;
- SVG exposé comme image accessible ;
- `title`, `desc` et légende localisés ;
- insertion au moment exact où l’article introduit le système représenté.

La hiérarchie est donc : **reconnaître sur la couverture, situer dans le
header, comprendre dans la figure technique et le texte de l’article**.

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
reçoit automatiquement un motif topographique calculé à partir de son slug :
courbes de niveau, chemin et points de contrôle. C’est le seul endroit où les
courbes de niveau subsistent.

Propriétés :

- déterministe : un même slug produit toujours le même motif ;
- distinctif : deux slugs différents produisent des parcours différents ;
- sans ressource raster ;
- cohérent avec les tokens du thème actif ;
- décoratif dans les entrées de liste et les headers.

Le fallback garantit la cohérence de la liste complète sans imposer la création
immédiate d’une couverture raster ou d’un diagramme dédié pour chaque article.
Il ne remplace pas une figure `inline` lorsque le raisonnement de l’article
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

Sans couverture éditoriale mappée, le même visuel est utilisé dans l’entrée de
liste et le header.

### Conserver le fallback

Ne pas ajouter `visualId`. La carte topographique du slug sera utilisée automatiquement. Il ne faut pas déclarer un identifiant générique artificiel.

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
- reprendre le langage de lignes : trace chaude, fantôme en pointillés,
  anneaux, frontière nommée ;
- privilégier les SVG natifs, versionnables et accessibles ;
- laisser les thèmes changer le ton par leurs tokens, pas la structure ;
- réduire le détail dans les cartes plutôt que réduire arbitrairement tout le SVG.

### À éviter

- ajouter une illustration sans relation avec le raisonnement ;
- utiliser des photos génériques de code, de montagne ou de robotique ;
- multiplier les palettes et styles de traits par article ;
- surcharger un diagramme avec tout le contenu de l’article ;
- utiliser une animation pour compenser une hiérarchie peu claire ;
- encoder succès, danger ou progression uniquement par couleur ;
- créer des textes de diagramme différents entre le header et la figure inline ;
- ajouter une boîte, une ombre ou un fond là où un filet suffit.

## Cartographie de l’implémentation

| Partie | Fichiers |
| --- | --- |
| Polices | `src/styles/fonts.css`, préchargements dans `index.html` |
| Tokens des quatre thèmes | `src/styles/tokens.css` |
| Couleur de fond avant le premier rendu | script en ligne de `index.html`, `THEME_COLORS` dans `src/app/providers/ThemeProvider.tsx` |
| Reset, liens, focus, primitives | `src/styles/base.css` |
| Header, thème, langue, pied de page, petites pages, 404 | `src/styles/shell.css`, `src/shared/components/GlobalHeader.tsx`, `ThemeSwitcher.tsx`, `LanguageSwitcher.tsx`, `SiteFooter.tsx`, `ShellPage.tsx`, `src/features/not-found/NotFoundPage.tsx` |
| Masthead, entrées, découverte, index, Carnet de bord | `src/styles/home.css`, `src/features/posts/PostListPage.tsx`, `PostEntries.tsx`, `homeEntries.ts`, `HorizonRidges.tsx`, `RocketLogbook.tsx` |
| Thèmes, à propos | `src/styles/topics.css`, `src/styles/about.css`, `src/features/posts/TopicPage.tsx` |
| Article : header, prose, code, tableaux, sommaire, fin | `src/styles/article.css`, `src/shared/components/PostHeader.tsx`, `src/features/posts/PostPage.tsx`, `src/app/mdxComponents.tsx`, `src/features/reading/TableOfContents.tsx`, `enhanceCodeBlocks.ts`, `CopyLinkButtons.tsx` |
| Figures et cadres, couvertures, diagrammes | `src/styles/figures.css`, `src/shared/components/PostVisual.tsx`, `EditorialPostVisual.tsx`, `PostEditorialArt.tsx`, `ArticleMedia.tsx`, `ArticleVideo.tsx`, `ArticleGame.tsx` |
| Bouton de lecture des animations | `src/features/posts/motion/MotionPlayerToggle.tsx` |
| Scènes Remotion sur mesure | `src/styles/article-scenes.css`, `src/features/posts/motion/bespoke/` |
| Progression de lecture | `src/styles/reading.css`, `reading-trail.css`, `reading-space.css`, `src/features/reading/ReadingProgressBar.tsx`, `MountainReadingProgress.tsx`, `RocketReadingProgress.tsx`, `readingRail.tsx`, `readingProgressState.ts` |
| Hero et choix de la scène | `src/shared/components/ParallaxHero.tsx` |
| Scène Trail | `src/styles/scene-trail.css`, `src/shared/components/parallax/MountainHeroScene.tsx`, `MountainScene.tsx`, `TrailRunnerFigure.tsx`, `mountainFraming.ts`, `useMultiplaneCamera.ts`, `mountainSceneGeometry.ts` (généré par `scripts/generate-mountain-scene.mjs`) |
| Scène Espace | `src/styles/scene-space.css`, `src/shared/components/parallax/SpaceHeroScene.tsx`, `SpaceScene.tsx`, `spaceFraming.ts`, `useRocketCamera.ts`, `spaceSceneGeometry.ts` et `spaceCourse.ts` (générés par `scripts/generate-space-scene.mjs`), `src/shared/components/rocket/RocketShipArtwork.tsx` |
| Défilement commun aux scènes | `src/shared/components/parallax/useCinematicScroll.ts` |
| Identifiants, types, frontmatter | `src/features/posts/content/types.ts`, `src/features/posts/content/schema.ts` |
| Catégories et alias de tags | `src/features/posts/content/discovery.ts` |
| Adaptation mobile | dans la feuille de chaque surface |

## Invariant final

Toute évolution doit garder cette lecture : un champ tonal, une lumière
chaude, des filets, et une trace qui va quelque part. Le blog observe des
systèmes complexes, rend leurs contraintes visibles et trace un chemin
praticable à travers eux.

La DA est réussie lorsque, avant même de lire le titre, une page semble
appartenir au même tirage : les mêmes deux familles, les mêmes filets, la même
trace chaude, et un horizon en bas de page.
