# Direction artistique — Cartographie des systèmes

## Statut du document

Ce document est la référence de direction artistique du blog. Il définit ce qui doit rester stable lorsque de nouveaux articles, diagrammes, thèmes ou composants sont ajoutés.

Les règles visuelles sont des invariants de marque. Les dimensions, composants et chemins de fichiers décrivent l’implémentation actuelle et peuvent évoluer tant que ces invariants sont préservés.

## Idée directrice

La direction artistique représente le blog comme une **cartographie de systèmes sous contraintes**.

Elle relie quatre dimensions du parcours de Morgan :

- les mathématiques, par les graphes, les trajectoires et les profils ;
- le trail, par les courbes topographiques, les traces et les checkpoints ;
- la robotique et l’embarqué, par les circuits, les signaux et les frontières physiques ;
- le NLP et l’IA, par les flux de décision, les boucles de validation et les zones de contrôle.

Ces références ne doivent pas être utilisées comme des décorations indépendantes. Chaque visuel doit montrer un système : un flux, une contrainte, une frontière, une progression ou une décision.

La signature recherchée est immédiatement reconnaissable :

> Une carte technique vivante, précise comme un schéma d’ingénierie et sensible comme une trace de trail.

## Positionnement visuel

Le blog doit produire trois impressions simultanées :

1. **Précision** — les diagrammes ont une logique et peuvent être lus.
2. **Énergie** — les lignes progressent, traversent des étapes et convergent vers un objectif.
3. **Profondeur** — les surfaces, grilles et couches suggèrent un environnement plus large que la seule page.

Le résultat ne doit être ni une documentation d’entreprise générique, ni une interface cyberpunk chargée, ni un magazine outdoor littéral. La personnalité vient de la combinaison constante entre terrain, systèmes et mouvement.

## Grammaire graphique

### 1. Courbes topographiques

Les courbes de niveau donnent une structure commune aux quatre thèmes. Elles expriment le contexte, la complexité et le relief du problème.

Règles :

- utiliser des lignes fines, peu contrastées et non interactives ;
- éviter qu’elles concurrencent le contenu principal ;
- les employer en fond de hero, dans les cartes sans schéma dédié et dans certaines surfaces éditoriales ;
- conserver une densité régulière plutôt qu’un motif naturaliste détaillé.

### 2. Traces et flux

Une ligne principale représente le chemin utile à la compréhension : parcours, requête, signal, décision ou durée.

Règles :

- une direction principale par diagramme ;
- un début et une fin identifiables ;
- des flèches seulement lorsqu’elles apportent une information de sens ;
- des embranchements réservés aux erreurs, alternatives ou escalades réelles.

### 3. Nœuds

Les nœuds représentent les états ou acteurs importants. Ils utilisent des formes simples, majoritairement rectangulaires et arrondies.

La couleur d’un nœud a une signification :

- couleur principale : étape normale du système ;
- couleur secondaire : sortie correcte ou objectif atteint ;
- `hot` : checkpoint, frontière ou décision humaine ;
- `danger` : arrêt, échec ou escalade.

### 4. Checkpoints

Les checkpoints relient le langage du trail à celui de l’ingénierie. Ils matérialisent une preuve, un contrôle, un jalon temporel ou un point de validation.

Un checkpoint ne doit jamais être purement décoratif. Sa présence signifie qu’une condition peut être vérifiée à cet endroit.

### 5. Frontières

Les cadres en pointillés représentent une limite de responsabilité ou de privilège : réseau client, runtime borné, fenêtre de course, périmètre d’exécution.

Une frontière doit être nommée. Elle indique explicitement ce qui est dedans, dehors ou contrôlé.

## Système typographique

Trois familles ont des rôles distincts :

| Police | Rôle | Usage |
| --- | --- | --- |
| `Space Grotesk` | Impact et structure | Titres, nœuds, grandes affirmations |
| `Manrope` | Lecture longue | Paragraphes, descriptions, navigation éditoriale |
| `IBM Plex Mono` | Mesure et instrumentation | Métadonnées, légendes, labels, tags, checkpoints |

Règles :

- ne pas utiliser la monospace pour de longs paragraphes ;
- ne pas remplacer les labels techniques par une typographie décorative ;
- garder des titres denses et francs, avec peu d’effets ;
- utiliser la hiérarchie typographique avant d’ajouter des cadres ou des couleurs.

## Les quatre thèmes

Les thèmes changent d’abord l’atmosphère, pas la signification des composants
partagés. Le thème `rocket` porte toutefois une exception éditoriale assumée :
il ouvre un **Carnet de bord** de textes personnels qui n’apparaît dans aucun
autre thème.

| Thème | Atmosphère | Accent principal | Rôle narratif |
| --- | --- | --- | --- |
| `light` | Carte claire, précise et aérée | Bleu / vert | Lecture analytique, lumière diurne |
| `dark` | Console nocturne sobre | Cyan / menthe | Systèmes, code, concentration |
| `mountain` | Terrain profond et minéral | Menthe / sable | Endurance, progression, environnement |
| `rocket` | Espace technique et énergique | Cyan / violet / corail | Exploration, projection, expérimentation |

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

Les couleurs des diagrammes proviennent uniquement des tokens suivants :

```css
--visual-line
--visual-line-secondary
--visual-ink
--visual-muted
--visual-grid
--visual-surface
--visual-surface-strong
--visual-hot
--visual-danger
--visual-ok
```

`--visual-ok` porte la sortie correcte. Il vaut la couleur secondaire, sauf
en Montagne et Rocket où celle-ci se confond avec `hot` : une couleur dédiée
y garde succès et checkpoint distincts.

Un diagramme ne doit pas introduire sa propre palette en dur, sauf nécessité sémantique validée et déclinée dans les quatre thèmes.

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

Ces figures ne sont pas utilisées dans les cartes ou les headers. Elles restent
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
- couleurs uniquement par tokens, sens toujours doublé d'un mot ou d'un glyphe ;
- tous les mots à l'écran sont localisés, sauf code et identifiants.

Langage visuel des scènes : des surfaces plutôt que des contours. Les acteurs
sont des cartes levées (ombre douce, liseré fin, lavis de ton en tête) ; les
structures sont des filets de 1 à 1,5 px ; les verdicts et mesures sont des
puces ; le code est un éditeur sombre avec coloration syntaxique. À chaque
instant, un seul élément porte la couleur à pleine intensité : la couleur est
un événement, pas une décoration. Le mouvement montre les objets qui voyagent
(paquet avec traîne, carte qui rejoint sa destination, lien qui transporte un
flux) plutôt que des flèches qui apparaissent.

Chaque thème donne sa propre atmosphère à la même scène, sans en changer le
sens : papier à points et ombres portées en `light`, console nocturne et halos
en `dark`, courbes de niveau qui dérivent en `mountain`, champ d'étoiles et
orbite en `rocket`. Une scène peut ajouter une touche décorative propre à un
thème (`scene-only-<thème>`), jamais une information.

Le guide d'écriture et la boîte à outils sont décrits dans
`src/features/posts/motion/bespoke/README.md`. La page de développement
`/blog/scene-lab.html?id=<id>` affiche chaque temps d'une scène par thème et
par canevas.

### Artwork de couverture

Les couvertures sont utilisées dans les cartes de la liste principale, le
Carnet de bord Rocket et le header de l'article. Elles doivent respecter les
invariants suivants :

- une idée focale immédiatement identifiable et reliée au sujet de l'article ;
- une composition lisible à la taille d'une carte, avec un cadrage robuste sur
  desktop et mobile ;
- une finition éditoriale cohérente, sans accumulation d'objets ou de symboles
  génériques ;
- une influence manga, cartoon, pixel art, sport ou pop culture seulement si
  l'image reste originale ; aucun personnage, logo, slogan ou élément de
  franchise reconnaissable ne doit être copié ;
- aucun texte lisible généré dans l'image : le titre et le sous-titre restent
  dans l'interface ;
- un texte alternatif anglais et français décrivant le sujet visuel, sans
  prétendre décrire un diagramme technique qui n'est pas présent.

Les sources sont optimisées en AVIF, WebP et JPEG sous
`src/assets/images/posts/editorial/`. Le composant utilise `<picture>` pour
servir la variante adaptée, le chargement est différé dans les cartes et
prioritaire dans le header. Une couverture préparée pour un article en brouillon
reste invisible tant que le frontmatter ne le rend pas public.

### Choix du langage visuel

| Contexte | Composant | Langage attendu |
| --- | --- | --- |
| Carte de liste ou header d'article | `PostEditorialArt` | Image éditoriale, une idée forte, cadrage mémorable |
| Architecture, protocole, workflow, sécurité ou fiabilité dans l'article | `ArticleDiagram` / `PostVisual` | SVG technique, relations explicites, checkpoints et frontières |
| Évolution dans le temps, pression, répétition ou pause narrative | `ArticleMedia` | SVG animé, mouvement court, légende et fallback statique |
| Article sans couverture mappée | `PostVisual` | Fallback topographique ou visuel système existant |

Tous les visuels techniques utilisent un `viewBox` commun de `900 × 480`. Cela
permet de réutiliser la même géométrie dans trois contextes sans maintenir trois
illustrations différentes.

### Variante `card`

Objectif : identifier rapidement l’article dans une liste.

- hauteur desktop actuelle : `176px` ;
- la couverture éditoriale utilise un cadrage `cover` et un point focal stable ;
- lorsqu'aucune couverture n'est mappée, `PostVisual` fournit le fallback
  système ;
- les SVG de fallback sont décoratifs avec `aria-hidden="true"` ;
- aucun texte indispensable ne doit être présent uniquement dans cette version.

### Variante `header`

Objectif : équilibrer le titre de l’article et donner immédiatement sa structure conceptuelle.

- composition à droite du titre sur desktop ;
- empilement sous le titre sur mobile ;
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
- décoratif dans les cartes et les headers.

Le fallback garantit la cohérence de la liste complète sans imposer la création
immédiate d'une couverture raster ou d'un diagramme dédié pour chaque article.
Il ne remplace pas une figure `inline` lorsque le raisonnement de l'article
nécessite une représentation technique précise.

## Composition des pages

### Header global

Desktop : identité à gauche, navigation au centre, apparence et langue à droite.

Mobile :

1. identité et actions sur la première ligne ;
2. navigation sur la seconde ligne.

Le sélecteur d’apparence présente les quatre thèmes en ligne, sous la forme d’un groupe de boutons radio natifs : Clair, Sombre, Trail, Espace (Light, Dark, Trail, Space en anglais). Il n’y a ni menu à ouvrir ni popover à fermer. Le groupe est un seul arrêt de tabulation, les flèches passent d’un thème à l’autre et le choix est conservé pendant la navigation. `Trail` et `Espace` sont les noms affichés ; les identifiants techniques restent `mountain` et `rocket`. Le thème sélectionné porte un signe qui ne dépend pas d’une teinte seule (un contour, un soulignement) et le focus est dessiné par un `outline`, pour que l’état et le focus restent visibles en mode de contraste forcé.

Comme les flèches appliquent le thème, changer de thème ne doit jamais décharger la page : une transmission du thème Espace déjà affichée le reste quand le lecteur passe à un autre thème. Pour la même raison, un clic ou un toucher choisit un thème sans y laisser le focus : la flèche suivante fait défiler la page au lieu de changer de thème. Au clavier, le focus reste sur le groupe, comme pour tout groupe de boutons radio.

Le sélecteur de langue nomme chaque langue dans sa propre langue (`English`, `Français`). Ce nom est le contenu réel du bouton ; le code (`EN`, `FR`) en est l’abréviation visuelle. La feuille de style actuelle affiche le code et masque le nom visuellement. Le nom ne doit jamais être masqué par `display: none` : le code est `aria-hidden`, et le bouton n’aurait plus de nom.

Une carte d’article est un bloc dont le titre est le seul lien. La feuille de style étend ce lien à toute la carte : le nom accessible du lien reste le titre visible, et toute la surface reste cliquable.

Tous les liens sont construits depuis la locale active. Une page française ne doit jamais introduire silencieusement un lien `/en`.

### Hero d’accueil

- `light` et `dark` : hero atmosphérique contenu dans `clamp(420px, 68vh, 680px)` ;
- mobile : `clamp(360px, 58vh, 520px)` ;
- `mountain` et `rocket` : scène sticky de `100svh` dans un parcours long borné, avec une distance physique suffisante pour raconter le trajet sur desktop comme sur mobile ;
- grille topographique commune aux quatre thèmes.

Le titre reste le point focal. Les scènes Montagne et Rocket enrichissent l’atmosphère sans créer une identité concurrente.

Scène Montagne : une vallée alpine aux premières lueurs, et une seule trace qui monte du premier plan jusqu’au col. Invariants :

- le sentier, le coureur et le terrain partagent le même repère : la trace ne peut pas se décoller de la pente, quel que soit le format d’écran ;
- le défilement fait avancer le coureur et lever le jour (étoiles, soleil, lumière sur les sommets) ; la partie éclairée de la trace s’arrête toujours aux pieds du coureur ;
- le titre est posé dans le ciel dégagé, aligné sur la colonne de la page, et reste pleinement lisible pendant tout le trajet ;
- les deux checkpoints et le fanion du col sont des jalons de progression, pas des ornements : ils s’allument quand le coureur les a passés ;
- en format compact, on regarde la partie droite de la même scène sous un ciel plus haut, sans dessin séparé à maintenir.

### Découverte et cartes

La recherche reste visible en permanence. Sur mobile, tag et tri sont placés
dans un panneau repliable, ouvert par le bouton « Filtres » posé à côté du champ
de recherche. Le bouton affiche le nombre de réglages appliqués, et le panneau
s'ouvre de lui-même quand l'URL en contient déjà un.

Les catégories Ingénierie, Data, IA, Trail et Parcours restent visibles sur
desktop et mobile. Elles filtrent la liste publique, se combinent à la recherche
et au tri, et sont conservées dans l'URL lors d'un changement de langue. Changer
de catégorie réinitialise le tag précis, et le filtre par tag ne propose que les
tags de la catégorie choisie. Les variantes EN/FR des tags sont regroupées dans
le filtre détaillé sans modifier les tags des articles : chaque sujet apparaît
une fois, dans la langue du lecteur. La table d'alias vit dans
`src/features/posts/content/discovery.ts` ; un test échoue si un article traduit
introduit un tag qui n'y figure pas, ou si un article public ne tombe dans
aucune catégorie.

Le nombre d'articles affichés est indiqué à côté du titre de la liste. Dès qu'un
filtre est actif, un lien remet la recherche, la catégorie et le tag à zéro.

Mobile : les champs font 16 px de corps (en dessous, iOS zoome la page à la
prise de focus) et chaque contrôle offre une cible d'au moins 44 px.

Sans filtre et avec le tri par date décroissante, le dernier article public est
présenté une seule fois dans une carte « À la une » : image et texte côte à côte
sur desktop, empilés sur mobile. Les autres cartes forment une grille compacte
de trois, deux ou une colonne selon la largeur. Une liste filtrée ou triée par
date croissante conserve des cartes de même importance.

Une carte affiche :

1. le bandeau cartographique ;
2. date et temps de lecture ;
3. titre et sous-titre ;
4. trois tags maximum, puis un compteur ;
5. l’appel à lire l’article.

Le champ `summary` reste indexé par la recherche, mais n’est pas affiché comme un second résumé dans la carte.

### Header d’article

Desktop : composition en deux colonnes, avec titre et métadonnées à gauche, cartographie à droite.

Mobile : titre, métadonnées puis cartographie. Le visuel ne doit jamais passer avant le titre.

### Figures éditoriales

Les couvertures de liste et de header ne sont pas des figures de preuve : elles
introduisent l'article et donnent une entrée visuelle mémorable. Les figures
inline utilisent un cadre, une surface et une légende cohérents pour soutenir
le raisonnement. Les anciens SVG ne sont pas redessinés automatiquement, mais
ils doivent être intégrés dans le même système de cadre lorsqu'ils sont
modifiés.

## Mouvement

Le mouvement doit expliquer une progression ou une profondeur. Il ne doit pas retarder l’accès au contenu.

Règles :

- transitions courtes pour menus, cartes et états de focus ;
- parallax réservé aux thèmes Montagne et Rocket ;
- la progression de lecture Montagne (l'ascension) et Rocket (le rail de lancement) vit dans la marge de la page : sur téléphone (largeur ≤ 900 px ou hauteur ≤ 520 px) elle n'est pas affichée, et l'article garde toute sa largeur. Les thèmes clair et sombre conservent leur ligne de 3 px sous le header. La pastille de pourcentage disparaît dès que la marge ne peut plus la contenir (≤ 1024 px) ;
- dans la progression de lecture Rocket, la position de la fusée reste strictement linéaire avec la lecture ; la puissance visuelle des gaz monte progressivement avant de retomber à l'approche, le décollage émet une onde de poussière stylisée, puis la fusée reste en orbite continue autour de la lune avec une accélération sur l'arc inférieur ;
- aucune animation indispensable à la compréhension d’un diagramme ;
- respect systématique de `prefers-reduced-motion` ;
- état statique complet et lisible lorsque le mouvement est réduit.

## Accessibilité et localisation

### Accessibilité

- la couverture raster `header` possède un texte alternatif localisé ; dans
  une carte, la couverture répète le titre, qui est le lien de la carte : elle
  est décorative (`alt=""`) ;
- les SVG techniques `card` et `header` de fallback sont décoratifs et utilisent
  `aria-hidden="true"` ;
- la version `inline` possède un `title`, un `desc` et une légende ;
- une branche ou un état ne doit pas être identifiable uniquement par sa couleur ;
- une scène animée ne prend jamais le focus du lecteur, ni quand elle démarre
  ni quand elle s’arrête ;
- les labels essentiels doivent rester lisibles à `390px` de large ;
- les menus, filtres, cartes et changements de langue restent utilisables au clavier ;
- les focus visibles utilisent les tokens du thème.

### Localisation

Le texte d’un diagramme n’est pas dupliqué dans les fichiers MDX. `PostVisual` contient les versions française et anglaise de ses titres, descriptions, légendes et labels.

`ArticleDiagram` déduit automatiquement la locale active. Les versions FR et EN d’un même article doivent insérer le diagramme au même emplacement sémantique.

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

Le même visuel sera automatiquement utilisé dans la carte et le header.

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
- répéter les primitives de marque ;
- privilégier les SVG natifs, versionnables et accessibles ;
- utiliser les thèmes comme quatre atmosphères d’un même système ;
- réduire le détail dans les cartes plutôt que réduire arbitrairement tout le SVG.

### À éviter

- ajouter une illustration sans relation avec le raisonnement ;
- utiliser des photos génériques de code, de montagne ou de robotique ;
- multiplier les palettes et styles de traits par article ;
- surcharger un diagramme avec tout le contenu de l’article ;
- utiliser une animation pour compenser une hiérarchie peu claire ;
- encoder succès, danger ou progression uniquement par couleur ;
- créer des textes de diagramme différents entre le header et la figure inline.

## Cartographie de l’implémentation

| Responsabilité | Fichier principal |
| --- | --- |
| Diagrammes, fallback et localisation | `src/shared/components/PostVisual.tsx` |
| Identifiants et types | `src/features/posts/content/types.ts` |
| Validation frontmatter | `src/features/posts/content/schema.ts` |
| Tokens des quatre thèmes | `src/styles/tokens.css` |
| Styles des diagrammes et figures | `src/styles/figures.css`, `src/styles/article-scenes.css` |
| Cadre du site (en-tête, pied de page) | `src/styles/shell.css` |
| Accueil, liste et cartes | `src/styles/home.css` |
| Pages secondaires (thèmes, à propos) | `src/styles/topics.css`, `src/styles/about.css` |
| Article | `src/styles/article.css` |
| Progression de lecture | `src/styles/reading.css`, `src/styles/reading-trail.css`, `src/styles/reading-space.css` |
| Adaptation mobile | dans la feuille de chaque surface |
| Hero et grille topographique | `src/shared/components/ParallaxHero.tsx`, `src/styles/home.css`, `src/styles/scene-trail.css`, `src/styles/scene-space.css` |
| Scène Montagne (dessin, géométrie, caméra) | `src/shared/components/parallax/MountainScene.tsx`, `scripts/generate-mountain-scene.mjs`, `src/shared/components/parallax/useMultiplaneCamera.ts` |
| Sélecteur d’apparence | `src/shared/components/ThemeSwitcher.tsx`, `src/styles/shell.css` |
| Scènes Remotion sur mesure | `src/features/posts/motion/bespoke/` |

## Invariant final

Toute évolution doit renforcer cette lecture : le blog observe des systèmes complexes, rend leurs contraintes visibles et trace un chemin praticable à travers eux.

La DA est réussie lorsque, avant même de lire le titre, une page semble appartenir au même univers : lignes de terrain, flux précis, checkpoints explicites et énergie contenue.
