# Direction artistique — Instrument

## Statut du document

Ce document est la référence de direction artistique du blog. Il définit ce qui doit rester stable lorsque de nouveaux articles, diagrammes, thèmes ou composants sont ajoutés.

Les règles visuelles sont des invariants de marque. Les dimensions, composants et chemins de fichiers décrivent l’implémentation actuelle et peuvent évoluer tant que ces invariants sont préservés. Les valeurs citées sont celles de `src/styles/tokens.css` et des feuilles de chaque surface ; en cas d’écart, le code fait foi et ce document doit être corrigé.

## Idée directrice

Le blog est traité comme un **instrument de précision**. Une seule famille grotesque, Inter, utilisée très grande et très petite sur une grille stricte de 12 colonnes ; des filets fins à la place des cartes ; et, dans chaque thème, une seule couleur de signal, réservée à ce qui est actif : le thème choisi, l’onglet sélectionné, la trace, la position du lecteur.

Clair et Sombre sont les deux états neutres d’une même feuille. Trail et Espace gardent leur histoire, mais la racontent sous forme de planches : la montée est un dessin de courbes de niveau tracé avec une seule trace pointillée, deux checkpoints et un fanion sur le col, au-dessus de son profil altimétrique ; l’espace est un survol de Saturne aux proportions réelles des anneaux, avec graduations horaires, marque de manœuvre et profil de vitesse. Les nombres d’une planche sont tirés de la géométrie dessinée. Le même langage de trait dessine les figures des articles, et un seul instrument de lecture suit l’article sous trois cadrans.

Les sujets du blog (mathématiques, trail, robotique et embarqué, NLP et IA) ne sont pas des décorations indépendantes. Chaque visuel doit montrer un système : un flux, une contrainte, une frontière, une progression ou une décision.

## Principes

1. **La hiérarchie vient de la typographie.** Une famille de texte, des écarts de taille marqués ; pas de cadre, d’ombre ou de fond pour séparer ce que la taille, la graisse et un filet suffisent à séparer.
2. **Une couleur de signal par thème, et seulement pour ce qui est actif.** Tout le reste est encre, gris et filets. La couleur n’est jamais le seul porteur d’un état : elle s’accompagne d’une graisse, d’un trait, d’un remplissage ou d’un mot.
3. **La monospace signifie « mesuré ».** Dates, durées, tags, comptes, numéros de section, annotations de planche et code sont en Geist Mono ; aucun paragraphe ne l’est.
4. **Des filets, pas des boîtes.** Un filet d’encre ouvre un bloc, un filet fin sépare les lignes. Aucun rayon (hors points et anneaux), aucune ombre, aucun dégradé, aucun flou.
5. **Les scènes sont des informations.** Les planches Trail et Espace et les figures d’article montrent des grandeurs lisibles ; ce qui bouge avec le défilement est une position, un temps ou une lumière, jamais un ornement.
6. **Le texte d’abord.** Un article se lit à 604 px de mesure ; les exhibits (code, tableaux, figures) s’élargissent, la prose non.

## Les quatre thèmes

Les thèmes changent l’atmosphère, pas la signification des composants partagés. Le thème `rocket` porte toutefois une exception éditoriale assumée : il ouvre un **Carnet de bord** de textes personnels qui n’apparaît dans aucun autre thème.

| Thème | Nom affiché (EN / FR) | `color-scheme` | Signal | Ce qui change |
| --- | --- | --- | --- | --- |
| `light` | Light / Clair | `light` | bleu `#1F35D6` | feuille claire, masthead typographique |
| `dark` | Dark / Sombre | `dark` | bleu clair `#9DA8FF` | la même feuille inversée |
| `mountain` | Trail / Trail | `dark` | orange balise `#FF7A3D` | fond épicéa, Planche 01 en ouverture, bande de lecture altimétrique |
| `rocket` | Space / Espace | `dark` | cyan `#8FE3F2` | fond nuit, Planche 02 en ouverture, Carnet de bord, bande de lecture d’ascension |

### Palettes

Chaque thème définit les mêmes treize couleurs. Les trois encres de tracé (`--plot-*`) sont l’encre du thème à opacité réduite.

| Token | `light` | `dark` | `mountain` | `rocket` | Rôle |
| --- | --- | --- | --- | --- | --- |
| `--bg-color` | `#F6F5F1` | `#101112` | `#0F1A17` | `#070A12` | page, en-tête, bandes, couvercles opaques |
| `--ink` | `#111110` | `#F2F1EC` | `#F1EDE2` | `#EEF2F8` | titres, valeurs, état courant |
| `--body` | `#1B1B1A` | `#DEDDD7` | `#DDD9CD` | `#D6DCE8` | texte courant |
| `--muted` | `#5A5955` | `#A09F99` | `#9DA79E` | `#95A0B5` | sous-titres, labels, légendes, commentaires de code |
| `--rule` | `#D2D1CC` | `#2E2F30` | `#2B3632` | `#232937` | filet fin entre lignes |
| `--rule-strong` | `#111110` | `#F2F1EC` | `#F1EDE2` | `#EEF2F8` | filet d’encre qui ouvre un bloc |
| `--tone` | `#ECEAE4` | `#191A1C` | `#17251F` | `#0F1420` | aplat du code, du code inline, des couvertures en chargement |
| `--plate-tone` | `#E4E1D8` | `#222325` | `#33291D` | `#161D2D` | aplat des planches (aube, face éclairée de la planète) |
| `--signal` | `#1F35D6` | `#9DA8FF` | `#FF7A3D` | `#8FE3F2` | ce qui est actif |
| `--on-signal` | `#FFFFFF` | `#101112` | `#0F1A17` | `#070A12` | texte posé sur le signal (sélection) |
| `--plot-1` | encre à 0,20 | encre à 0,20 | encre à 0,19 | encre à 0,19 | courbes de niveau, grilles |
| `--plot-2` | encre à 0,42 | encre à 0,42 | encre à 0,40 | encre à 0,40 | courbes maîtresses, traits secondaires |
| `--plot-3` | encre à 0,72 | encre à 0,72 | encre à 0,72 | encre à 0,72 | traits principaux, graduations |

`--bg` est un alias de `--bg-color`. La sélection de texte est `--on-signal` sur `--signal`.

### Contrastes mesurés

Rapports WCAG 2 donnés par le compte rendu du designer et recalculés sur les valeurs du code.

| Paire | `light` | `dark` | `mountain` | `rocket` |
| --- | --- | --- | --- | --- |
| `--body` sur `--bg-color` | 15,80 | 13,89 | 12,61 | 14,38 |
| `--ink` sur `--bg-color` | 17,32 | 16,71 | 15,21 | 17,61 |
| `--muted` sur `--bg-color` | 6,43 | 7,12 | 7,16 | 7,51 |
| `--signal` sur `--bg-color` | 7,58 | 8,53 | 6,86 | 13,61 |
| `--body` sur `--tone` | 14,33 | 12,80 | 11,27 | 13,37 |
| `--muted` sur `--tone` | 5,83 | 6,56 | 6,40 | 6,99 |
| `--signal` sur `--tone` | 6,88 | 7,86 | 6,13 | 12,65 |
| `--on-signal` sur `--signal` | 8,27 | 8,53 | 6,86 | 13,61 |
| `--muted` sur `--plate-tone` | — | — | 5,73 | 6,39 |
| `--rule` sur `--bg-color` (séparateur seul) | 1,40 | 1,41 | 1,42 | 1,36 |
| `--plot-3` / `--plot-2` / `--plot-1` | 7,30 / 2,74 / 1,54 | 8,93 / 3,76 / 1,76 | 8,32 / 3,43 / 1,72 | 9,20 / 3,48 / 1,64 |

`--rule` et `--plot-1` sont décoratifs : aucune information ne repose sur eux seuls. Sur la planche d’accueil, l’orange couvre environ 0,09 % des pixels en Trail et le cyan environ 0,16 % en Espace (mesure du designer).

Invariants entre les thèmes :

- même structure pour les pages et articles publics ;
- mêmes diagrammes et mêmes informations ;
- mêmes significations pour checkpoint, succès et danger ;
- contraste suffisant pour les textes et les lignes essentielles ;
- aucun contenu exclusivement transmis par la couleur.

Contrat du Carnet de bord Rocket :

- le frontmatter `visibility: rocket` est distinct de `draft` ;
- les transmissions sont montées conditionnellement en React, jamais seulement
  masquées en CSS ;
- liste, recherche, tags, topics, recommandations, navigation et routes directes
  appliquent tous le même scope de visibilité ;
- RSS et sitemap restent publics et excluent les transmissions ;
- les pages de transmission émettent `noindex, nofollow, noarchive` ;
- cette exclusivité est un Easter egg d’interface et de SEO, pas une barrière de
  confidentialité sur un site statique.

### Couleurs des diagrammes

Les couleurs des diagrammes et des scènes proviennent uniquement des tokens suivants :

| Token | Valeur |
| --- | --- |
| `--visual-line` | `--signal` |
| `--visual-line-secondary`, `--visual-ink` | `--ink` |
| `--visual-muted` | `--muted` |
| `--visual-grid` | `--plot-1` |
| `--visual-surface` | `--bg-color` |
| `--visual-surface-strong` | `--tone` |

Trois teintes d’état, propres à chaque thème, atteignent au moins 5:1 sur la page et sur `--tone` :

| Token | `light` | `dark` | `mountain` | `rocket` |
| --- | --- | --- | --- | --- |
| `--visual-hot` | `#8A5100` | `#E8B030` | `#F0C961` | `#FBCA39` |
| `--visual-danger` | `#8E1F2C` | `#E8798A` | `#F59AAA` | `#F69A9D` |
| `--visual-ok` | `#106F4C` | `#7FDCA4` | `#76B06F` | `#7AB22C` |

Ces teintes ne marquent que des repères ponctuels (voir « Scènes d’explication sur mesure »). Un diagramme ne doit pas introduire sa propre palette en dur, sauf nécessité sémantique validée et déclinée dans les quatre thèmes.

La couleur de fond de chaque thème est recopiée à trois endroits qui doivent rester synchrones avec `--bg-color` : le script et le style en ligne de `index.html` (avant la première peinture), la balise `theme-color`, et `THEME_COLORS` dans `src/app/providers/ThemeProvider.tsx`.

## Typographie

Deux familles, auto-hébergées depuis `@fontsource-variable/inter` et `@fontsource-variable/geist-mono`, sous-ensembles latins seulement (`src/styles/fonts.css`) :

| Police | Rôle | Usage |
| --- | --- | --- |
| `Inter Variable` (axe de taille optique, romain et italique) | tout le texte | titres, prose, navigation, labels, nombres d’affichage |
| `Geist Mono Variable` | ce qui est mesuré ou produit par une machine | dates, temps de lecture, tags, comptes, numéros de section, annotations des planches, code |

- `--font-display` est égal à `--font-main` : il n’y a pas de police de titrage distincte, ni de sérif.
- Les graisses chargées vont de 400 à 600 ; `font-synthesis-weight: none` interdit au navigateur d’en fabriquer d’autres. 400 pour le texte, 500 pour les labels et les grands chiffres, 600 pour les titres et l’état courant.
- Un fichier supplémentaire de Geist Mono couvre les caractères de dessin de boîtes (U+2500–259F) utilisés dans les blocs de code.
- `index.html` précharge Inter romain et Geist Mono ; le service worker met les fichiers en cache. Le colophon du pied de page indique « Composé en Inter et Geist Mono ».

### Échelle

Tokens `--type-*` (taille/interligne), bureau puis téléphone (≤ 760 px). L’approche (`letter-spacing`) est portée par les tokens `--tracking-*` correspondants.

| Token | Bureau | Téléphone | Usage |
| --- | --- | --- | --- |
| `--type-nameplate` | 600 `clamp(56px, 10.6vw, 176px)`/0,92, −0,052em | 15,6vw, −0,058em | nom du blog, masthead Clair et Sombre |
| `--type-logbook` | 64/61, −0,045em | 48/46 | titre « Logbook » |
| `--type-title` | 600 54/56, −0,038em | 34/36 | titre d’article, titres de page |
| `--type-feature` | 46/48, −0,036em | 34/36 | titre de l’article à la une |
| `--type-section` | 40/42, −0,032em | 32/34 | titres de section de l’accueil |
| `--type-numeral` | 500 44 | 36 | chiffres du masthead |
| `--type-day` | 500 40/44 | 28/30 | jour d’une entrée de liste |
| `--type-h2` | 32/37, −0,028em | 27/32 | H2 de la prose, « À lire ensuite » |
| `--type-quote` | 500 28/36 | 23/31 | citations, `.highlight` |
| `--type-entry-lg` | 24/28 | 22/26 | titres du Carnet de bord |
| `--type-h3`, `--type-entry` | 22/28 | 21/27, 20/25 | H3, titres de la liste et de la navigation de fin |
| `--type-lede`, `--type-subtitle` | 22/33, 22/31 | 20/30, 19/27 | chapeau d’article, sous-titre |
| `--type-deck` | 20/28 | 18/26 | sous-titre de l’article à la une |
| `--type-body` | 18/29 | 17/28 | prose |
| `--type-summary`, `--type-base`, `--type-field` | 16/24 | 16/23, 16/24 | résumés, interface, champs |
| `--type-ui` | 15/22 | 16/24 | nom du blog, boutons |
| `--type-small`, `--type-caption` | 14/22, 14/21 | 16/24 | noms des thèmes, légendes |
| `--type-nav` | 500 14/20 | 16/24 | Topics, About |
| `--type-label` | 500 11/16, capitales, +0,09em | 13/16, +0,07em | labels, kickers, têtes de colonnes |
| `--type-data` | mono 13/20 | 14/21 | dates, temps de lecture, valeurs |
| `--type-data-small`, `--type-data-micro` | mono 12/18, 11/16 | 14/21 | tags, comptes des catégories, numéros de règle |
| `--type-code` | mono 13,5/23 | 14/23 | blocs de code |
| `--type-fine` | 12/18 | 14/22 | copyright |

Le code inline est en Geist Mono à `0.86em`. Sur téléphone, aucun texte d’interface ne descend sous 13 px, et les champs restent à 16 px (en dessous, iOS zoome la page à la prise de focus).

Règles :

- ne pas utiliser la monospace pour de longs paragraphes ;
- ne pas remplacer les labels techniques par une typographie décorative ;
- garder des titres denses et francs, sans effet ;
- utiliser la hiérarchie typographique avant d’ajouter des filets, et les filets avant toute couleur.

## Grille et espacement

- Page de 1440 px au plus (`--page-max`), 12 colonnes (`--columns`).
- Marges `--margin` : 72 px, 40 px à ≤ 1100 px, 16 px à ≤ 760 px. Gouttières `--gutter` : 24, 20, 12 px.
- Mesure de la prose `--measure` : 604 px (37,75rem) ; autres blocs de texte `--measure-wide` : 636 px (39,75rem).
- Pas d’espacement `--sp-1` à `--sp-10` : 4, 8, 12, 16, 24, 32, 48, 64, 96, 128 px.
- Écart entre sections `--section-gap` : 96 px (64 sur téléphone). Haut de page `--page-top` : 28 px (12). Fin de page `--page-end` : 128 px (80).
- Hauteur de l’en-tête `--global-header-height` : 64 px (101 px sur téléphone), mesurée par `GlobalHeader`. `--band-h` vaut 64 px quand une bande de lecture est affichée, 0 sinon. `--anchor-offset` = en-tête + bande + 24 px : c’est le `scroll-padding-top` du document.
- Cibles : `--control-min` 44 px, `--field-height` 48 px.
- Rayon : `--radius` vaut 0. `--radius-round` (50 %) est réservé aux points et aux anneaux.

## Langage du trait

| Trait | Token | Usage |
| --- | --- | --- |
| Filet d’encre | `--line-strong` (1 px `--rule-strong`) | ouvre un bloc : masthead, barre de découverte, titre d’article, H2, exhibits, sommaire, pied de page |
| Filet fin | `--line` (1 px `--rule`) | sépare les lignes d’une liste, d’un tableau, d’une fiche |
| Trait de signal | `--line-signal` (2 px `--signal`) | marque l’élément actif : onglet, langue, lien survolé, citation |

**Labels.** Capitales en `--type-label`, en `--muted` ; le premier élément d’un kicker d’article est en encre. Les têtes d’exhibit (« Listing N », « Table N », « Fig. N ») sont des labels posés sous un filet d’encre.

**Liens.** Un lien prend la couleur de son texte. Un lien sans classe, dans la prose, est souligné en signal (1 px, décalage 4 px, 2 px au survol). Les lignes de liste soulignent leur titre en signal (2 px) au survol et au focus. Les tags d’article sont soulignés en `--rule` et passent au signal au survol.

**Champs.** Pas de boîte : le champ de recherche est une ligne de 48 px posée sur un filet d’encre, avec une loupe dessinée. Les listes déroulantes sont des `select` natifs en texte, suivis d’un chevron.

**Focus.** `--focus-outline` : 2 px plein en `--signal`, décalé de 3 px (`--focus-offset`) ; décalage de −2 px (`--focus-inset`) dans une boîte qui coupe son débordement. Il s’applique par `:focus-visible` aux liens, boutons, champs, `summary` et éléments `tabindex`. Une ligne de liste dessine son focus autour de toute l’entrée. Le focus n’est jamais une ombre.

## Composants

### En-tête et sélecteur d’apparence

L’en-tête est collant, opaque (`--bg-color`), fermé par un filet fin : 64 px au total à partir de 761 px. Il n’a ni flou, ni pastille, ni icône.

- Colonnes 1–5 : la marque (`BrandMark`, 30 × 22 : une base à 45 % d’opacité, deux sommets en trait de 1,6 px à angles vifs, un point de signal sur le second) et le nom du blog en `--type-ui` 600.
- Navigation « Topics » et « About » en `--type-nav`, encre. La page courante (`aria-current="page"`) est en 600 avec un trait de signal de 2 px.
- Sélecteur d’apparence : quatre positions nommées, Light, Dark, Trail, Space (Clair, Sombre, Trail, Espace). Chaque position est un anneau de 6 px à bord `--muted` suivi du nom en `--type-small`. La position choisie passe en encre et en 600, et son anneau se remplit de signal : l’état ne dépend jamais de la seule teinte. Le groupe est un ensemble de boutons radio natifs ; le focus entoure toute la position.

Le sélecteur n’a ni menu à ouvrir ni popover à fermer. Le groupe est un seul arrêt de tabulation, les flèches passent d’un thème à l’autre et le choix est conservé pendant la navigation. `Trail` et `Espace` sont les noms affichés ; les identifiants techniques restent `mountain` et `rocket`.

Comme les flèches appliquent le thème, changer de thème ne doit jamais décharger la page : une transmission du thème Espace déjà affichée le reste quand le lecteur passe à un autre thème. Pour la même raison, un clic ou un toucher choisit un thème sans y laisser le focus : la flèche suivante fait défiler la page au lieu de changer de thème. Au clavier, le focus reste sur le groupe, comme pour tout groupe de boutons radio.

Formats :

- de 761 à 1100 px, l’anneau passe au-dessus du nom et chaque position garde 44 px de large ;
- à ≤ 760 px, deux rangées (54 + 44 px, plus 2 px et le filet, soit 101 px) : marque et navigation sur la première, les quatre positions et la langue sur la seconde ;
- sous 360 px, la marque ne garde que son dessin, la langue remonte sur la première rangée et les quatre positions occupent seules la seconde.

La recherche ne fait plus partie de l’en-tête : elle est dans la liste d’articles.

### Langue

« EN / FR » en texte, séparés par une barre oblique. La langue courante est en encre, 600, soulignée d’un trait de signal de 2 px. Pendant le chargement de l’autre langue, le lien porte un soulignement pointillé (`data-pending`) ; c’est le seul signe visible : l’article en cours reste affiché tel quel, à plein contraste, et se déclare occupé (`aria-busy`). L’autre langue est préchargée au survol, au toucher et au focus.

Le sélecteur nomme chaque langue dans sa propre langue (`English`, `Français`). Ce nom est le contenu réel du lien ; le code (`EN`, `FR`) en est l’abréviation visuelle, `aria-hidden`. Le nom est masqué visuellement (`.visually-hidden`), jamais par `display: none` : le lien n’aurait plus de nom.

Tous les liens sont construits depuis la locale active. Une page française ne doit jamais introduire silencieusement un lien `/en`.

### Masthead (Clair et Sombre)

L’accueil des thèmes Clair et Sombre n’a pas d’illustration : c’est un masthead typographique.

- Le nom du blog (« Morgan’s Blog », « Le blog de Morgan ») en `--type-nameplate` sur les colonnes 1–9, aligné sur la marge. Sa taille est le minimum du `clamp` et de la largeur des colonnes divisée par la longueur du titre (0,46em par caractère), pour que le titre entier tienne.
- Colonnes 10–12, sur la ligne de base : trois chiffres (articles, topics, langues) en `--type-numeral`, avec leurs labels.
- Un filet d’encre sur toute la largeur, puis la devise sur trois colonnes (les barres obliques plus claires) et la phrase de présentation à partir de la colonne 4.
- À ≤ 1100 px, le titre prend toute la largeur ; devise, présentation et chiffres se suivent.

### Article à la une, liste et entrées

Ordre de la page d’accueil : Carnet de bord (Espace seulement), article à la une, section « Latest posts » avec la recherche, la barre de découverte, la tête de colonnes, toutes les autres entrées, puis la ligne de pied « N posts · 2021–2026 ». Il n’y a pas de pagination.

**Article à la une** (`PostLeadStory`). Le dernier article public est présenté une seule fois, au-dessus des contrôles, sans cadre ni ombre :

- texte sur les colonnes 1–5 : label « Featured » (« À la une »), date en mono, titre en `--type-feature`, sous-titre en `--type-deck` ;
- en bas du bloc, sous un filet fin, une fiche à trois champs (Topic, Reading time, Tags) puis « Read post » souligné de 2 px en signal ;
- couverture 16:9 sur les colonnes 6–12 ;
- à ≤ 1100 px, la couverture passe sur toute la largeur et le texte dessous.

La liste exclut l’article à la une seulement dans l’état par défaut (sans filtre, tri par date décroissante).

**Entrée** (`PostIndexEntry`). Une liste est un tableau, pas une grille de cartes. Une ligne par article, séparée par un filet fin :

| Colonnes | Contenu |
| --- | --- |
| 1–2 | jour en `--type-day`, mois et année en mono |
| 3–7 | titre en `--type-entry` 600, sous-titre limité à deux lignes |
| 8–9 | topic dérivé, puis les deux premiers tags en mono |
| 10 | temps de lecture en mono |
| 11–12 | vignette 16:9, 168 px de large au plus |

Une tête de colonnes (Date, Title, Topic, Read, Cover) en labels précède les lignes ; elle est `aria-hidden` et disparaît sur téléphone. À ≤ 1100 px, date et temps de lecture s’empilent à gauche et le topic passe sous le titre. Sur téléphone, date et temps de lecture sont au-dessus du titre, la vignette à côté, puis le sous-titre et le topic sur toute la largeur.

Une entrée est un bloc dont le titre est le seul lien. La feuille de style étend ce lien à toute la ligne : le nom accessible du lien reste le titre visible, et toute la surface reste cliquable.

### Découverte

La recherche reste visible en permanence, à droite du titre « Latest posts », avec un compte en `role="status"` et un lien de remise à zéro dès qu’un filtre est actif. Le champ est une ligne soulignée de 48 px ; le bouton d’effacement de WebKit est masqué.

Sous un filet d’encre, les catégories Ingénierie, Data, IA, Trail et Parcours sont des onglets de texte avec leur compte en mono. L’onglet choisi est en encre, 600, avec un trait de signal de 2 px posé sur le filet de la barre ; la largeur de chaque onglet est réservée en 600 pour que la ligne ne bouge pas. Tag et tri sont des `select` natifs, à largeur fixe.

Les catégories filtrent la liste publique, se combinent à la recherche et au tri, et sont conservées dans l’URL lors d’un changement de langue. Changer de catégorie réinitialise le tag précis, et le filtre par tag ne propose que les tags de la catégorie choisie. Les variantes EN/FR des tags sont regroupées dans le filtre détaillé sans modifier les tags des articles : chaque sujet apparaît une fois, dans la langue du lecteur. La table d’alias vit dans `src/features/posts/content/discovery.ts` ; un test échoue si un article traduit introduit un tag qui n’y figure pas, ou si un article public ne tombe dans aucune catégorie.

Sur téléphone, les catégories défilent horizontalement depuis le bord de l’écran, la catégorie choisie est ramenée dans la vue, et un bouton « Filtres » au bout de la rangée ouvre tag et tri dessous. Le bouton affiche le nombre de réglages appliqués, et le panneau s’ouvre de lui-même quand l’URL en contient déjà un.

La liste garde une hauteur minimale d’un écran sous l’en-tête, pour que les contrôles ne remontent pas quand elle se raccourcit.

### Carnet de bord (Espace)

Directement après la planche : label « Personal channel · Space », titre « Logbook » (« Carnet de bord ») en `--type-logbook`, phrase d’introduction, puis la note mono « Signal detected // 3 personal transmissions » avec le compte en signal, suivie de « Visible only here. ». Sous un filet d’encre, trois colonnes égales : numéro 001 à 003, label « Transmission · date », couverture 16:9, titre en `--type-entry-lg`, résumé et ligne mono (temps de lecture, tags). Pas de cadre ni de halo.

### En-tête d’article

- Lien de retour, puis un kicker en labels : topic et catégorie, et « Transmission 00N » pour une transmission ; le premier élément est en encre.
- Titre H1 en `--type-title` sur les colonnes 1–7, 14em au plus ; sous-titre en `--type-subtitle`, `--muted`.
- Couverture sur les colonnes 8–12, étirée à la hauteur du bloc de titre, entre 2:1 et 3:2. À ≤ 1100 px elle passe sous le titre en 2:1 ; sur téléphone en 3:2. Le visuel ne passe jamais avant le titre.
- Sous un filet d’encre, un cartouche comme celui d’un dessin technique : Published et Reading time en mono, Topic quand l’article en a un, Tags en liens mono soulignés. Un tag qu’aucun article public ne porte est du texte simple. Sur téléphone, chaque tag offre une cible de 44 px.

### Prose

Le corps d’article utilise les 12 colonnes : sommaire sur les colonnes 1–3, texte sur les colonnes 4–12. Les paragraphes s’arrêtent à 604 px, les autres blocs à 636 px ; les exhibits (code, tableaux, figures animées, diagrammes) prennent les neuf colonnes.

- Rythme : 20 px entre blocs ; 36 px autour des citations ; 48 px autour des exhibits et des `hr` ; 72 px avant un H2 et 18 après ; 44 px avant un H3 et 10 après.
- Le premier paragraphe est le chapeau (`--type-lede`), en encre.
- H2 sous un filet d’encre, avec son numéro de section en mono `--muted` au-dessus (01, 02…). H3 précédé de « N.M » en mono. Quand l’auteur a déjà numéroté ses sections (`data-section-numbers="own"`), le numéro n’est pas ajouté.
- Listes à puces : un tiret de 8 px. Listes numérotées : des étapes séparées par des filets, numéros mono en signal.
- Citation et `.highlight` : `--type-quote`, encre, trait de signal de 2 px à gauche, sans guillemet décoratif.
- Code inline : mono à 0,86em sur `--tone`, droit.
- Un paragraphe entièrement en italique (une note) est posé à part, sous un filet (`.post-note`).
- La césure automatique (`hyphens: auto`) n’est active que sur téléphone.

### Code

- Tête dessinée par la feuille de style : filet d’encre, label « Listing N », langue du bloc à droite, puis le bouton de copie (icône, mot masqué ; `aria-disabled` pendant « Copied »).
- Le bloc est un aplat `--tone`, sans bordure ni rayon ni barre de fenêtre, en `--type-code`. À partir de trois lignes, une colonne de numéros de 52 px en `--muted`.
- Quatre rôles syntaxiques seulement : mots-clés et types en encre 600 ; chaînes, nombres et littéraux en signal ; commentaires en `--muted`, droits ; le reste en `--body`.
- C’est le `code` qui défile horizontalement ; quand il déborde, il devient un groupe nommé et focalisable, et l’anneau de focus est dessiné sur lui.
- Sur téléphone, code et tableaux vont jusqu’aux bords de l’écran.

### Tableaux

- Tête « Table N » (« Tableau N ») sous un filet d’encre, comme les autres exhibits.
- Têtes de colonnes en labels sur un filet d’encre, lignes séparées par des filets fins, première cellule en encre, sans cadre ni zébrure. Les cellules alignées à droite sont en mono, sans retour à la ligne.
- À partir de trois colonnes, le tableau a 34rem de large au moins. Quand il déborde, il défile dans un groupe nommé et focalisable, et une note « scrolls · N columns » (« défile · N colonnes ») apparaît. Les tableaux ne sont pas réorganisés en blocs sur téléphone.

### Sommaire

- Sur bureau, colonnes 1–3, collant sous l’en-tête (et la bande de lecture) ; il défile lui-même s’il est plus haut que l’écran.
- Label « Contents » (« Sommaire ») sous un filet d’encre, entrées séparées par des filets, numéros mono dans une colonne de 28 px. L’entrée courante (`aria-current="location"`) est en encre, 600, avec son numéro en signal ; elle suit la même position que l’instrument de lecture. Les sous-sections n’ont pas de numéro.
- Pied mono « 8 min · 5 sections ».
- À ≤ 1100 px, il devient un bouton de divulgation placé avant le texte. Escape le ferme et rend le focus au bouton ; un lien le ferme avant que le navigateur ne saute à la section.

### Figures et cadres

Une figure n’a ni marge, ni bordure, ni rayon, ni ombre. Son cadre est fait de filets et de labels :

- tête : filet d’encre, label « Fig. N · nom de la figure » (le compteur est commun à l’article) ;
- légende en `--muted` sous un filet fin, à 636 px, précédée de « Fig. N » en mono ;
- quand la scène défile horizontalement sur un écran étroit, une note « scrolls → » (« défile ») apparaît.

Figures animées (`SceneControls`) : la scène démarre seule quand elle entre dans l’écran et ne joue qu’une fois. Sous un filet fin, une rangée de 44 px offre lecture, pause ou rejouer (boutons nommés), le temps en mono (« 0:04 / 0:15 ») et le plein écran. Il n’y a pas de barre de progression à faire glisser.

Composition selon la largeur de la figure, pas de l’écran (`sceneLayout.ts`) : en dessous de 900 px, le canevas compact (540 unités) ; au-dessus, le canevas large (960 unités). Le canevas compact ne descend jamais sous 1,1 px par unité ; sur un téléphone étroit, il défile dans un groupe nommé « Figure, scrolls sideways ».

État figé (mouvement réduit, impression, avant chargement) : les temps de la scène sont présentés en colonnes séparées par des filets.

Films (`ArticleVideo`) : 16:9 sur `--tone`, avec les contrôles du navigateur. Leurs images ont été rendues pour la direction précédente et en gardent la typographie et les couleurs.

Jeu intégré : un dessin de plateau en filets (`--plot-2`, la case active en signal) avec un appel « Play here » sur `--tone`.

### Fin d’article

- Navigation précédent / suivant : deux cellules entre un filet d’encre et un filet fin, titres en `--type-entry`.
- « Next recommended » : titre en `--type-h2`, la raison à droite (« Selected from shared tags »), puis des lignes au format de la liste d’accueil.
- « More related posts » : un sous-titre, puis les mêmes lignes.

Il n’y a ni carrousel ni carte.

### Pied de page

Un filet d’encre, puis sur la grille : marque, nom, présentation et devise (colonnes 1–5) ; trois colonnes de liens sous des labels (Read, Elsewhere, Subscribe) ; un filet fin, le copyright en `--type-fine` et le colophon. Les liens font 32 px de haut sur bureau, 44 px sur téléphone.

### Petites pages

Toutes partagent la même tête : label, titre sur les colonnes 1–7, phrase d’introduction.

- **About** : lignes numérotées (01, 02, 03) sous un filet d’encre, le nom de la ligne sur les colonnes 1–3, le contenu dans la colonne de texte ; appel final souligné en signal. En Espace, une ligne supplémentaire mène au Carnet de bord.
- **Topics** : une ligne par topic (compte, nom et phrase, date du dernier article) ; le lien du nom couvre la ligne. Une page de topic reprend les lignes de la liste d’accueil et un lien de retour.
- **404 et erreur de chargement** (`StatusPage`) : kicker, titre, phrase, l’adresse demandée dans une fiche sous un filet d’encre, puis les liens de sortie.

## Scène Trail — Planche 01

Thème `mountain`, en ouverture de l’accueil. Une planche de 1440 × 726 px de scène, ancrée en bas à droite ; le dessin s’étend de x = −950 à 1700 pour qu’un écran large n’en montre jamais le bord.

Ce qui est dessiné, sur trois plans :

- **ciel** : disques d’aube en `--plate-tone`, arc pointillé, contour du soleil et ses repères ;
- **lointain** : deux crêtes, en `--plot-2` et `--plot-1` ;
- **proche** : courbes de niveau tous les 50 m en `--plot-1`, courbes maîtresses tous les 250 m en `--plot-2`, ligne d’horizon en `--plot-3`, et la trace.

La trace est la seule couleur : une ligne de points en signal, de 1,8 px. Elle part d’un carré creux (1180 m), passe CP1 (5,8 km, +595 m) et CP2 (7,4 km, +758 m), cercles creux avec traits de rappel et étiquettes sur deux lignes, et finit au fanion du Col de l’Aube (2483 m, 12,4 km). Cotes des sommets : 3183, 3054 et 2325 m. Sur les plaques larges, un cadre de relèvement gradué de 040° à 075° (ENE) et « First light 06:42 · az 073 ». Les noms sont en labels, les valeurs en mono, détourés par un halo de 12 px de la couleur du fond (16 px sur téléphone).

Sous la planche, une bande de 110 px (96 sur téléphone) : « Plate 01 · Elevation profile », « 12.4 km · +1362 m · −59 m », « Contours 50 m · index 250 m », la position courante (« Position 0.8 km · 1163 m »), et le profil avec ses kilomètres, CP1 (1730 m), CP2 (1893 m) et le col (2483 m). Le coureur est un repère HTML : un anneau et un point. Les grandeurs de la route (`TRAIL_ROUTE` : 12,38 km, +1362 m, −59 m) sont exportées avec le dessin.

Avec le défilement :

- la scène est une étape collante de la hauteur de l’écran moins l’en-tête, dans un parcours de `clamp(560px, 110svh, 1100px)` ;
- la position sur la route suit `0,7·p + 0,3·smoothstep(p)` ; le coureur avance, les segments de la trace qu’il a passés s’allument, et la bande affiche sa position ;
- l’aube (`smoothstep(0, 0.85, p)`) fait monter le contour du soleil au-dessus de la crête (16 px de scène) ;
- les trois plans glissent verticalement de 2, 6 et 12 px au plus (1, 3 et 6 px en format compact), arrondis au pixel physique.

Le poster (mouvement réduit, ou fenêtre de 520 px de haut ou moins) est le même dessin figé à 0,76 du parcours et 0,85 de l’aube, le coureur vers 9,6 km sur les plaques larges.

Cadrage (`computePlateFraming`) : quand l’étape est au moins 1,15 fois plus large que haute, la planche entière est ancrée en bas à droite et réduite par pas de 3 % jusqu’à laisser 8 px entre ses lignes hautes et le texte du hero, sans descendre sous 0,6 fois l’ajustement ni découvrir le bord gauche du dessin. Dans une étape plus haute, la caméra regarde la montée sous le texte : la partie droite du même dessin (x ≥ 806, y de 90 à 560), à l’échelle 1,25 au plus. Les étiquettes qui n’ont pas de place sont retirées plutôt que superposées. La mise en page compacte du hero (`COMPACT_LAYOUT_QUERY` : largeur ≤ 900 px ou rapport ≤ 4/5) réduit aussi les glissements des plans. Sur une fenêtre de 520 px de haut ou moins, l’étape fait 560 px et n’est pas épinglée.

Le titre est posé dans le ciel, plafonné à 21 % de la hauteur de la planche, et reste lisible pendant tout le trajet. En contraste forcé, la planche utilise `Canvas`, `CanvasText` et `Highlight`.

Le dessin est produit hors du build : `scripts/mountain-plate/export_plate.py` (champ d’altitude, courbes, lignes cachées, perspective ; numpy et contourpy épinglés dans `requirements.txt`) écrit `plate.json`, que `node scripts/generate-mountain-scene.mjs` transforme en `mountainRoute.ts` et `mountainSceneGeometry.ts`.

## Scène Espace — Planche 02

Thème `rocket`, en ouverture de l’accueil. Un dessin de mécanique orbitale : le survol hyperbolique de Saturne dans le plan des anneaux, vu à 19° au-dessus, le système incliné de 7°. Même planche de 1440 × 726 px ; Saturne est centrée en (1004, 420), rayon équatorial 110 px (60 268 km).

Ce qui est dessiné :

- les anneaux aux proportions réelles : anneau C en pointillés pâles, anneaux A et B en filets avec bords en `--plot-3`, division de Cassini nommée, anneau F en tirets ;
- le globe éclairé en `--plate-tone` avec ses parallèles, le côté nuit dans la couleur du fond ;
- les orbites pointillées de Mimas, Encelade et Téthys, et les lunes en cercles creux ;
- l’asymptote en tirets ; la trajectoire en pointillés devant le vaisseau et allumée derrière lui, avec des graduations horaires et la marque de la manœuvre TCM-3 (T−4,5 h, 1,9 m/s) ;
- Canopus comme référence du senseur stellaire, une flèche « To Sun · Earth », un cadre gradué en rayons planétaires ;
- des étoiles placées par un générateur à graine fixe.

Modèle : excentricité 1,70, périapside à 2,6 rayons (156 700 km) à 25,57 km/s, vitesse à l’infini 13,02 km/s, déviation de 72,1°. Ouverture à T−6,9 h (18,04 km/s) ; trois transmissions à T−5,4, T−2,2 et T+1,6 h.

Sous la planche, la bande « Plate 02 · Velocity profile », « Saturn flyby · e 1.70 · turn 72.1° », l’instant et la vitesse courants, le profil de vitesse avec des carrés pour les transmissions et l’approche minimale. Le lien « Signal detected // 3 personal transmissions » (`a.hero-signal`, vers le Carnet de bord) ferme l’identification de la bande au-dessus de 1100 px, précédé d’un carré creux ; à ≤ 1100 px, il passe sous le texte du hero.

Avec le défilement : même étape collante, dans un parcours de `clamp(600px, 120svh, 1200px)`. Le vaisseau parcourt la fenêtre de T−6,9 h à T+2,0 h ; les étoiles glissent de 10 et 4 px au plus (5 et 2 px en format compact). Sur les plaques larges, le vaisseau porte son étiquette (« T−6.9 h · 18.04 km/s » à l’ouverture). Le poster (mouvement réduit, fenêtre basse) est le même dessin à T+1,7 h, après la troisième transmission.

Cadrage : même règle de rapport (1,15) que la Planche 01 ; le dessin laisse 16 px au texte du hero. Dans une étape plus haute, la caméra cadre Saturne et l’approche minimale sous le texte, à l’échelle 1 au plus ; le cadre gradué n’y est pas dessiné, et sur téléphone les lunes non plus. Les étiquettes sont placées hors du texte, de la planète et de la trajectoire ; celles qui n’ont pas de place sont retirées.

Le dessin est produit hors du build par `node scripts/generate-space-scene.mjs` (port du générateur du designer, positions par l’équation de Kepler, vitesses par vis-viva), qui écrit `spaceFlyby.ts` et `spaceSceneGeometry.ts`. Il n’utilise aucun catalogue d’étoiles.

## Progression de lecture

Un seul instrument : une valeur de progression et la position des H2 (`useReadingEngine`, un seul `requestAnimationFrame`), trois cadrans. La ligne de lecture est à 32 px sous l’en-tête (et la bande). Chaque cadran est un `role="progressbar"` nommé « Reading N% » (« Lecture N % »).

| Thème | Cadran |
| --- | --- |
| Clair, Sombre | la règle, sur le filet de l’en-tête |
| Trail | la bande altimétrique, sous l’en-tête |
| Espace | la bande d’ascension, sous l’en-tête |
| Tous, à ≤ 900 px de large ou ≤ 520 px de haut | la règle |

**Règle.** Placée dans l’en-tête, sur son filet : un trait de signal de 2 px qui grandit, une graduation de 8 px en `--plot-3` par section, la graduation courante à 12 px en encre, et les numéros de section en mono 11 px (le courant en encre, 600). Sur téléphone : graduations de 5 et 8 px, sans numéros.

**Bande.** Collante sous l’en-tête, 64 px, opaque, fermée par un filet fin. Colonnes 1–3 : le label et la valeur en mono. Colonnes 4–12 : le tracé, aplat en `--tone`, trace en `--plot-3`, partie lue en signal, une graduation et un numéro par section. Les labels qui se chevaucheraient sont retirés.

- **Trail** : le profil réel de la route ; le coureur avance sur le profil ; valeur « 6.6 km · 1798 m », label de fin « Col de l’Aube · 2483 m ».
- **Espace** : une montée à 200 km en 520 s ; valeur « T+mm:ss · km », label de fin « Orbit · 200 km ». Le vaisseau (`ShipMarker`) avance linéairement avec la lecture. Au décollage, des anneaux s’étendent (0,9 s) ; ils ne sont pas rendus en mouvement réduit.

Les graduations sont des numéros de section. Le sommaire et l’instrument désignent la même section courante. En changeant de langue, le lecteur reste au même passage de l’article (`ReadingPlaceKeeper`).

## Mouvement et mouvement réduit

Le mouvement doit expliquer une progression ou une profondeur. Il ne doit pas retarder l’accès au contenu.

- Durées : `--motion-fast` 0,12 s, `--motion-base` 0,2 s, `--motion-slow` 0,4 s. Un changement de page est un fondu d’opacité (`viewEnter`). Une planche apparaît par un fondu de 0,4 s une fois cadrée ; le message de chargement d’un article n’apparaît qu’après 600 ms.
- Les planches Trail et Espace sont les seules scènes liées au défilement ; leurs déplacements sont des positions sur la route ou dans le temps, et des glissements de quelques pixels.
- Les figures animées démarrent quand elles entrent dans l’écran, jouent une fois et ne prennent jamais le focus.
- Il n’y a pas de parallaxe ailleurs que sur les planches, ni d’apparition d’éléments au défilement. Les animations en boucle des anciens dessins `EditorialPostVisual` existent encore dans `figures.css`, mais ces dessins ne s’affichent sur aucune page ; ils ne doivent pas être réutilisés tels quels.

Avec `prefers-reduced-motion: reduce` :

- toutes les animations CSS sont coupées et les transitions sont instantanées ;
- les planches n’ont plus de parcours : le poster complet est affiché ;
- les figures animées affichent leur état figé ;
- les anneaux de décollage ne sont pas rendus ;
- le sommaire défile sans animation.

## Accessibilité et localisation

### Accessibilité

- Les contrastes du tableau ci-dessus sont des minimums à conserver : texte ≥ 4,5:1, signal ≥ 4,5:1 sur la page et sur `--tone`.
- Un état n’est jamais porté par la couleur seule : thème choisi (anneau rempli et 600), onglet (600 et trait), langue (600 et trait), entrée de sommaire (600), statut d’un diagramme (mot ou glyphe).
- Le focus est toujours un contour de 2 px en signal, jamais une ombre ; il reste visible en contraste forcé, où les anneaux du sélecteur passent en `CanvasText` et `Highlight`.
- Chaque contrôle offre une cible d’au moins 44 px sur téléphone ; les champs font 16 px de corps.
- Un bloc qui défile horizontalement (code, tableau, figure) devient un groupe nommé et focalisable, seulement tant qu’il déborde.
- Les numéros de section et la tête « Fig. N » ajoutés par la feuille de style ont une alternative textuelle vide : le sens est dans le titre, le nom de la figure et la légende. Les têtes « Listing N » et « Table N » restent lues.
- La couverture raster `header` possède un texte alternatif localisé ; dans une entrée de liste, la couverture répète le titre, qui est le lien de l’entrée : elle est décorative (`alt=""`).
- Les SVG techniques `card` et `header` de fallback sont décoratifs et utilisent `aria-hidden="true"`.
- La version `inline` possède un `title`, un `desc` et une légende.
- Une scène animée ne prend jamais le focus du lecteur, ni quand elle démarre ni quand elle s’arrête.
- Les labels essentiels doivent rester lisibles à `390px` de large ; aucune page ne déborde horizontalement à 320 px.
- Les menus, filtres, entrées et changements de langue restent utilisables au clavier ; `j` / `k` passent d’une entrée à l’autre.

### Localisation

Le texte d’un diagramme n’est pas dupliqué dans les fichiers MDX. `PostVisual` contient les versions française et anglaise de ses titres, descriptions, légendes et labels. Les annotations des planches (Planche 01, Profil altimétrique, Col de l’Aube…) sont traduites dans les fichiers de locale.

`ArticleDiagram` déduit automatiquement la locale active. Les versions FR et EN d’un même article doivent insérer le diagramme au même emplacement sémantique. En français, les signes doubles restent sur la ligne de leur mot (`bindFrenchPunctuation`).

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

**Courbes topographiques.** Elles expriment le contexte et le relief du problème : lignes fines en `--plot-1` et `--plot-2`, non interactives, à densité régulière. Elles dessinent la Planche 01 et le fond des scènes en Trail ; elles ne doivent pas concurrencer le contenu.

**Traces et flux.** Une ligne principale représente le chemin utile à la compréhension : parcours, requête, signal, décision ou durée. Une direction principale par diagramme ; un début et une fin identifiables ; des flèches seulement lorsqu’elles apportent une information de sens ; des embranchements réservés aux erreurs, alternatives ou escalades réelles. La trace porte le signal.

**Nœuds.** Les nœuds représentent les états ou acteurs importants : des rectangles à angles vifs, en aplat de la couleur de la page, bordés d’un trait de 1 px. Le sens d’un nœud est doublé d’un mot ; une teinte d’état ne marque qu’un repère ponctuel (voir ci-dessous).

**Checkpoints.** Ils relient le langage du trail à celui de l’ingénierie et matérialisent une preuve, un contrôle, un jalon temporel ou un point de validation. Un checkpoint ne doit jamais être purement décoratif : sa présence signifie qu’une condition peut être vérifiée à cet endroit. Il se dessine comme sur les planches : un cercle creux et une étiquette.

**Frontières.** Les cadres en pointillés représentent une limite de responsabilité ou de privilège : réseau client, runtime borné, fenêtre de course, périmètre d’exécution. Une frontière doit être nommée. Elle indique explicitement ce qui est dedans, dehors ou contrôlé.

### Médias dans l’article

`src/shared/components/ArticleMedia.tsx` ajoute une troisième couche, réservée
au corps des articles : des figures animées qui montrent un changement dans
le temps, une pression, une répétition ou un passage de relais. Elles servent
notamment à illustrer le polling contre le SSE, les tempêtes de reconnexion, la
pression mémoire Redis, la backpressure, le debounce, la réconciliation CI, la
revue de code assistée par IA, la boucle Product OS et le cycle de vie d’un
document. `ArticleMedia` et `ArticleDiagram` rendent tous deux une figure
animée (`InlineMotionFigure`) dans le cadre décrit plus haut.

Ces figures ne sont pas utilisées dans les entrées de liste ou les en-têtes.
Elles restent dans le même langage de tokens que les diagrammes techniques, mais
leur rôle est narratif : donner à une section dense un mouvement ou une pause
contrôlée. Les deux compositions de type meme sont originales, sans image,
personnage, logo ou texte repris d’une franchise ou d’un meme existant.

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
storyboard générique. `<MotionScene id="…" />` place une scène
supplémentaire à un endroit précis de l’article.

Contrat d’une scène :

- elle montre ce que les paragraphes voisins expliquent, avec les données, le
  code, les chiffres et le vocabulaire de l’article ; rien n’est inventé ;
- le mouvement a un sens : une donnée, un temps, une pression ou une
  responsabilité se déplace ; la forme préférée est l’avant/après ou le rejeu
  de la même entrée sous une règle modifiée ;
- deux canevas conçus séparément : large `960 × 420` et compact `540 × 520` ;
  le choix dépend de la largeur de la figure (900 px) ;
- une narration en 3 à 6 temps (`beats`) décrit ce qui est à l’écran ; elle
  sert aussi d’alternative textuelle dans l’état figé ;
- le poster (`posterFrame`) est le même dessin figé : mouvement réduit,
  impression, chargement ;
- couleurs uniquement par tokens, sens toujours doublé d’un mot ou d’un glyphe ;
- tous les mots à l’écran sont localisés, sauf code et identifiants.

Langage visuel des scènes : le langage de trait des planches. Les acteurs sont
des boîtes plates de la couleur de la page (`--scene-card`), bordées d’un trait
de 1 px (`--scene-card-edge`), à angles vifs, sans ombre ; les zones sont des
aplats `--tone` ; les structures sont des filets en `--scene-hairline` ; le texte
est en `--scene-ink` et `--scene-ink-soft`, en Inter (400, 500, 600) et Geist Mono
(400, 500). Le code est un aplat `--tone` avec les quatre rôles des blocs de code
de l’article. Le signal porte le flux ; les structures que la boîte à outils
dessinait en vert, ambre ou rouge sont redessinées en signal ou en encre
(`structure()`), et les teintes `--visual-ok`, `--visual-hot` et
`--visual-danger` ne restent que sur des repères ponctuels : étiquette, point,
impulsion, comète, checkpoint, lecture mono courte, jauge qui dépasse sa limite.
Le mouvement montre les objets qui voyagent (paquet, carte qui rejoint sa
destination, lien qui transporte un flux) plutôt que des flèches qui apparaissent.

Chaque thème donne sa propre atmosphère à la même scène, sans en changer le
sens et sans mouvement : feuille nue en `light` et `dark`, courbes de niveau
pâles en `mountain`, champ d’étoiles fixe et une orbite en `rocket`. Une scène
peut ajouter une touche décorative propre à un thème (`scene-only-<thème>`),
jamais une information.

Le guide d’écriture et la boîte à outils sont décrits dans
`src/features/posts/motion/bespoke/README.md`. La page de développement
`/blog/scene-lab.html?id=<id>` affiche chaque temps d’une scène par thème et
par canevas.

### Artwork de couverture

Les couvertures sont utilisées dans l’article à la une, les vignettes de la
liste, le Carnet de bord Espace et l’en-tête de l’article. Elles doivent
respecter les invariants suivants :

- une idée focale immédiatement identifiable et reliée au sujet de l’article ;
- une composition lisible à la taille d’une vignette de 168 px, avec un cadrage
  robuste en 16:9, en 2:1 et en 3:2 ;
- une finition éditoriale cohérente, sans accumulation d’objets ou de symboles
  génériques ;
- une influence manga, cartoon, pixel art, sport ou pop culture seulement si
  l’image reste originale ; aucun personnage, logo, slogan ou élément de
  franchise reconnaissable ne doit être copié ;
- aucun texte lisible généré dans l’image : le titre et le sous-titre restent
  dans l’interface ;
- un texte alternatif anglais et français décrivant le sujet visuel, sans
  prétendre décrire un diagramme technique qui n’est pas présent.

Une couverture est posée telle quelle : sans rayon, sans ombre, sans calque de
couleur, sur un aplat `--tone` pendant son chargement.

Les sources sont optimisées en AVIF, WebP et JPEG sous
`src/assets/images/posts/editorial/`. Le composant utilise `<picture>` avec la
largeur réelle de chaque emplacement (`ARTWORK_SIZES`) ; le chargement est
différé dans les listes et prioritaire dans l’en-tête. Une couverture préparée
pour un article en brouillon reste invisible tant que le frontmatter ne le rend
pas public.

### Choix du langage visuel

| Contexte | Composant | Langage attendu |
| --- | --- | --- |
| Entrée de liste, article à la une, Carnet de bord ou en-tête d’article | `PostEditorialArt` | Image éditoriale, une idée forte, cadrage mémorable |
| Architecture, protocole, workflow, sécurité ou fiabilité dans l’article | `ArticleDiagram` / `PostVisual` | Dessin technique, relations explicites, checkpoints et frontières |
| Évolution dans le temps, pression, répétition ou pause narrative | `ArticleMedia` | Scène animée, mouvement court, légende et état figé |
| Article sans couverture mappée | `PostVisual` | Fallback topographique ou visuel système existant |

Tous les visuels techniques `PostVisual` utilisent un `viewBox` commun de
`900 × 480`. Cela permet de réutiliser la même géométrie dans trois contextes
sans maintenir trois illustrations différentes.

### Variante `card`

Objectif : identifier rapidement l’article dans une liste.

- vignette 16:9 de 168 px de large au plus dans une entrée de liste ; 16:9 sur
  sept colonnes pour l’article à la une ; 16:9 sur un tiers de page dans le
  Carnet de bord ;
- la couverture éditoriale utilise un cadrage `cover` et un point focal stable ;
- lorsqu’aucune couverture n’est mappée, `PostVisual` fournit le fallback
  système ;
- les SVG de fallback sont décoratifs avec `aria-hidden="true"` ;
- aucun texte indispensable ne doit être présent uniquement dans cette version.

### Variante `header`

Objectif : équilibrer le titre de l’article et donner immédiatement sa structure conceptuelle.

- sur bureau, à droite du titre (colonnes 8–12), entre 2:1 et 3:2 selon la hauteur du bloc de titre ;
- sous le titre à ≤ 1100 px (2:1) et sur téléphone (3:2) ;
- couverture éditoriale ou géométrie technique complète selon le mapping ;
- le visuel reste secondaire au titre, aux métadonnées et au résumé ;
- pour un SVG décoratif, `aria-hidden="true"` est correct car le titre et
  l’article portent déjà le sens.

### Variante `inline`

Objectif : être une figure éditoriale autonome dans le raisonnement de l’article.

- ratio actuel `15 / 8` ;
- rendu dans un élément `figure` avec `figcaption`, dans le cadre commun (tête « Fig. N », légende sous un filet) ;
- SVG exposé comme image accessible ;
- `title`, `desc` et légende localisés ;
- insertion au moment exact où l’article introduit le système représenté.

La hiérarchie est donc : **reconnaître sur la couverture, situer dans
l’en-tête, comprendre dans la figure technique et le texte de l’article**.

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
Aujourd’hui, chaque article a une couverture mappée : le fallback n’apparaît sur
aucune page, mais il reste branché dans les entrées, l’article à la une, le
Carnet de bord et l’en-tête.

Propriétés :

- déterministe : un même slug produit toujours le même motif ;
- distinctif : deux slugs différents produisent des parcours différents ;
- sans ressource raster ;
- cohérent avec les tokens du thème actif ;
- décoratif dans les listes et les en-têtes.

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

Sans couverture éditoriale mappée, le même visuel sera utilisé dans l’entrée de liste et l’en-tête.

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
- répéter les primitives du langage de trait : filet d’encre, filet fin, trait de signal, label, valeur mono ;
- privilégier les SVG natifs, versionnables et accessibles ;
- utiliser les thèmes comme quatre états d’un même système ;
- réduire le détail dans les versions compactes plutôt que réduire arbitrairement tout le SVG.

### À éviter

- ajouter une illustration sans relation avec le raisonnement ;
- utiliser des photos génériques de code, de montagne ou de robotique ;
- multiplier les palettes et styles de traits par article ;
- surcharger un diagramme avec tout le contenu de l’article ;
- utiliser une animation pour compenser une hiérarchie peu claire ;
- encoder succès, danger ou progression uniquement par couleur ;
- créer des textes de diagramme différents entre l’en-tête et la figure inline ;
- mettre le signal sur un élément qui n’est pas actif.

## Ce qui ne doit pas revenir

La direction précédente a été retirée. Les éléments suivants ne doivent pas être réintroduits :

- dégradés, lueurs et halos colorés, texte en dégradé ;
- verre dépoli, `backdrop-filter`, `filter: blur`, modes de fusion ;
- ombres portées (`box-shadow` n’a plus d’autre valeur que `none`) ;
- rayons d’angle, en dehors des points et anneaux (`--radius-round`) ;
- pastilles, puces de tags, cartes arrondies, grille de cartes sur l’accueil ;
- plusieurs accents par thème, et le bloc des anciens alias de tokens ;
- Space Grotesk, Manrope et IBM Plex Mono, et toute troisième famille ;
- le thème de coloration `github-dark` ;
- les calques raster et SVG de l’ancienne fusée, la silhouette du coureur et l’illustration de la vallée alpine ;
- le rail de progression dans la marge, la petite montagne de lecture et la pastille de pourcentage ;
- les animations d’apparition (`fadeIn`, `fadeInUp`) ;
- la recherche dans l’en-tête.

Une seule exception subsiste : un `text-shadow` plein, de la couleur du fond, détoure les labels de la bande Trail (`scene-trail.css`). C’est un détourage, pas une ombre.

## Cartographie de l’implémentation

| Responsabilité | Fichier principal |
| --- | --- |
| Polices | `src/styles/fonts.css`, `index.html` (préchargement) |
| Tokens des quatre thèmes (couleurs, type, grille, traits, mouvement) | `src/styles/tokens.css` |
| Couleur de fond avant la première peinture | `index.html`, `src/app/providers/ThemeProvider.tsx` (`THEME_COLORS`) |
| Document, liens, focus, primitives | `src/styles/base.css` |
| En-tête, sélecteurs, pied de page | `src/styles/shell.css`, `src/shared/components/GlobalHeader.tsx`, `ThemeSwitcher.tsx`, `LanguageSwitcher.tsx`, `languageSwitch.ts`, `BrandMark.tsx`, `SiteFooter.tsx` |
| Masthead, liste, découverte, Carnet de bord | `src/styles/home.css`, `src/shared/components/ParallaxHero.tsx`, `src/features/posts/PostListPage.tsx`, `PostLeadStory.tsx`, `PostIndexEntry.tsx`, `RocketLogbook.tsx`, `postIndex.ts`, `content/discovery.ts` |
| Pages secondaires | `src/styles/topics.css`, `src/styles/about.css`, `src/features/posts/TopicPage.tsx`, `src/features/about/AboutPage.tsx`, `src/features/not-found/StatusPage.tsx` |
| Article (en-tête, prose, code, tableaux, sommaire, fin) | `src/styles/article.css`, `src/shared/components/PostHeader.tsx`, `src/features/posts/PostPage.tsx`, `src/features/reading/TableOfContents.tsx`, `src/features/reading/enhanceCodeBlocks.ts`, `src/features/reading/articleOutline.ts`, `src/app/mdxComponents.tsx` |
| Cadres des figures, couvertures, films, jeu | `src/styles/figures.css`, `src/shared/components/PostEditorialArt.tsx`, `ArticleVideo.tsx`, `ArticleGame.tsx` |
| Diagrammes, fallback et localisation | `src/shared/components/PostVisual.tsx` |
| Figures animées et contrôles | `src/features/posts/motion/InlineMotionFigure.tsx`, `SceneControls.tsx`, `figureScenes.ts` |
| Scènes Remotion sur mesure | `src/features/posts/motion/bespoke/` (`sceneLayout.ts`, `sceneTopInsets.ts`, `primitives.tsx`), `src/styles/article-scenes.css` |
| Planche 01 (Trail) | `src/shared/components/parallax/MountainScene.tsx`, `trailPlate.ts`, `useMultiplaneCamera.ts`, `mountainRoute.ts`, `mountainSceneGeometry.ts`, `src/styles/scene-trail.css`, `scripts/mountain-plate/`, `scripts/generate-mountain-scene.mjs` |
| Planche 02 (Espace) | `src/shared/components/parallax/SpaceScene.tsx`, `spacePlate.ts`, `useRocketCamera.ts`, `spaceFlyby.ts`, `spaceSceneGeometry.ts`, `src/styles/scene-space.css`, `scripts/generate-space-scene.mjs` |
| Chargement des planches | `src/app/preloadHeroScene.ts`, `src/shared/components/parallax/loadMountainScene.ts`, `loadSpaceScene.ts`, `loadSpacePlate.ts`, `useCinematicScroll.ts` |
| Progression de lecture | `src/features/reading/ReadingProgressBar.tsx`, `ReadingRuler.tsx`, `ReadingBand.tsx`, `MountainReadingProgress.tsx`, `RocketReadingProgress.tsx`, `useReadingEngine.ts`, `readingStore.ts`, `readingProgressState.ts`, `src/shared/components/rocket/ShipMarker.tsx`, `src/styles/reading.css`, `reading-trail.css`, `reading-space.css` |
| Identifiants et validation du frontmatter | `src/features/posts/content/types.ts`, `src/features/posts/content/schema.ts` |
| Adaptation mobile | dans la feuille de chaque surface |

## Invariant final

Toute évolution doit renforcer cette lecture : le blog observe des systèmes complexes, rend leurs contraintes visibles et trace un chemin praticable à travers eux.

La DA est réussie lorsque, avant même de lire le titre, une page semble appartenir au même instrument : une grille stricte, des filets, des valeurs mesurées en mono, et une seule couleur qui montre où l’on est.
