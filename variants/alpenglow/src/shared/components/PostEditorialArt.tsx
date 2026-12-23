import type { CSSProperties } from "react";
import type { PostLocale } from "../../features/posts/content";

/**
 * Where the artwork is placed: a cover card of the lists, the article's
 * header, or an entry at the end of an article ("next": the next recommended
 * post, "related": the three posts after it, "related-row": one or two of
 * them, set as rows). Each placement has its `sizes`.
 */
export type PostEditorialArtVariant = "card" | "header" | "next" | "related" | "related-row";

type EditorialArtCopy = {
  alt: Record<PostLocale, string>;
  objectPosition?: string;
};

export type EditorialArtAsset = EditorialArtCopy & {
  slug: string;
  avif: { small: string; large: string };
  webp: { small: string; large: string };
  fallback: string;
};

const avifAssets = import.meta.glob<string>(
  "/src/assets/images/posts/editorial/*-source-*.avif",
  { eager: true, import: "default", query: "?url" },
);
const webpAssets = import.meta.glob<string>(
  "/src/assets/images/posts/editorial/*-source-*.webp",
  { eager: true, import: "default", query: "?url" },
);
const jpegAssets = import.meta.glob<string>(
  "/src/assets/images/posts/editorial/*-source-1600.jpg",
  { eager: true, import: "default", query: "?url" },
);

const EDITORIAL_ART_COPY: Record<string, EditorialArtCopy> = {
  "monads-typed-errors-rockfi": {
    alt: {
      en: "A model railway on a wooden desk at night. A small steam train follows the main line towards a lit station, and three side tracks each end at a buffer stop with its own lamp: red, amber and teal.",
      fr: "Un train miniature sur un bureau en bois, la nuit. Une petite locomotive à vapeur suit la voie principale vers une gare éclairée, et trois voies de garage finissent chacune sur un butoir avec sa propre lampe : rouge, ambre et turquoise.",
    },
  },
  "blog-design-variants": {
    alt: {
      en: "Four screenshots in a grid, one per design of the blog: contour lines on a black background, a topographic map on buff paper, layered green mountains with a dotted trail, and blue mountains under a pink sunrise sky.",
      fr: "Quatre captures en grille, une par design du blog : des courbes de niveau sur fond noir, une carte topographique sur papier chamois, des montagnes vertes en couches avec un sentier en pointillés, et des montagnes bleues sous un ciel rose de lever du jour.",
    },
  },
  "a-week-of-browser-games": {
    alt: {
      en: "A pixel-art car drifts around a miniature track. Above it, two figures approach a lit doorway, a camera watches a house, and geometric outlines glow over the circuit.",
      fr: "Une voiture en pixel art dérape sur un circuit miniature. Au-dessus, deux silhouettes avancent vers une porte éclairée, une caméra surveille une maison et des formes géométriques brillent au-dessus de la piste.",
    },
  },
  "accepting-being-a-nerd-2026": {
    alt: {
      en: "An illustrated desk at night with a stack of science and engineering books, a tablet showing a pendulum experiment, a small telescope and a model rocket, while distant fireworks light the window.",
      fr: "Un bureau illustré, de nuit, avec une pile de livres de sciences et d'ingénierie, une tablette montrant une expérience de pendule, une petite lunette et une maquette de fusée, pendant que des feux d'artifice lointains éclairent la fenêtre.",
    },
  },
  "video-factory-remotion-agents": {
    alt: {
      en: "An illustrated desk at night where a conveyor belt leaves a laptop and passes six small robots writing, storyboarding, filming, recording, mixing and reviewing, ending on a glowing film frame.",
      fr: "Un bureau illustré, de nuit, où un tapis roulant part d'un ordinateur portable et passe devant six petits robots qui écrivent, storyboardent, filment, enregistrent, mixent et relisent, jusqu'à une image de film lumineuse.",
    },
  },
  "websockets-games-to-30000-connections": {
    alt: {
      en: "An illustrated home desk with a card game and dice, connected by luminous traces to a server room and many distant browser windows.",
      fr: "Un bureau illustré avec un jeu de cartes et des dés, relié par des tracés lumineux à une salle de serveurs et de nombreuses fenêtres de navigateur au loin.",
    },
  },
  "webkit-svg-filters-hero-performance": {
    alt: {
      en: "An illustrated desk at night with two identical phones side by side showing the same rocket: a smooth glowing trail on the left, a trail broken into separate dashes on the right, and a stopwatch between them.",
      fr: "Un bureau illustré, de nuit, avec deux téléphones identiques côte à côte montrant la même fusée : une traînée lumineuse continue à gauche, une traînée hachée en tirets à droite, et un chronomètre entre les deux.",
    },
  },
  "locked-not-hidden-permissions": {
    alt: {
      en: "An illustrated archive cabinet at night: most drawers glow half open, three are closed with a padlock and a paper tag, and a person seen from behind holds a lantern in front of a dark hole where a drawer is missing.",
      fr: "Un meuble d'archives illustré, de nuit : la plupart des tiroirs sont entrouverts et éclairés, trois sont fermés par un cadenas avec une étiquette, et une personne vue de dos tient une lanterne devant le trou noir d'un tiroir manquant.",
    },
  },
  "dbt-ci-affected-models": {
    alt: {
      en: "An illustrated workshop wall covered with a network of pipes and gauges, almost all dark; an engineer on a step stool turns one valve, and only the branch downstream of it glows amber.",
      fr: "Un mur d'atelier illustré couvert d'un réseau de tuyaux et de manomètres presque entièrement éteint ; une personne sur un escabeau tourne une vanne, et seule la branche en aval s'éclaire en ambre.",
    },
  },
  "stacked-prs-29-to-11": {
    alt: {
      en: "An illustrated desk at night with a tall, leaning stack of thin folders marked with red crosses and crumpled sheets at its base, and hands moving one sheet onto a short, neat stack of three thick binders.",
      fr: "Un bureau illustré, de nuit, avec une haute pile penchée de chemises fines barrées de croix rouges, des feuilles froissées à son pied, et des mains qui déplacent une feuille vers une pile courte et nette de trois gros classeurs.",
    },
  },
  "compacting-long-agent-conversations": {
    alt: {
      en: "An illustrated desk at night where a small robot cranks a brass press: a long paper ribbon covered in speech bubbles enters on the left and comes out as one compact card, while the last section of ribbon lies intact on the right.",
      fr: "Un bureau illustré, de nuit, où un petit robot actionne une presse en laiton : un long ruban de papier couvert de bulles de dialogue entre à gauche et ressort en une seule carte compacte, tandis que la dernière section du ruban reste intacte à droite.",
    },
  },
  "weasyprint-latex-reasyprint-benchmarks": {
    alt: {
      en: "An illustrated print workshop at night with three presses in a row, from a heavy cast-iron one to a small half-built one, each printing the same page; a person seen from behind compares two sheets on a light table with a magnifying glass and a stopwatch.",
      fr: "Un atelier d'imprimerie illustré, de nuit, avec trois presses alignées, d'une lourde presse en fonte à une petite presse à moitié montée, chacune imprimant la même page ; une personne vue de dos compare deux feuilles sur une table lumineuse avec une loupe et un chronomètre.",
    },
  },
  "short-films-series": {
    alt: {
      en: "An illustrated workshop at night: an engineer cranks a small vintage film projector on a wooden workbench, and three small cream robots sit on stools watching the picture on a little framed screen, one of them holding popcorn.",
      fr: "Un atelier illustré, de nuit : un ingénieur tourne la manivelle d'un petit projecteur de cinéma ancien posé sur un établi, et trois petits robots crème assis sur des tabourets regardent l'image sur un petit écran encadré, l'un d'eux tient du pop-corn.",
    },
  },
  "short-film-ci-lunch-break": {
    alt: {
      en: "A painted night office: an engineer with a napkin tucked in his collar sits at a wooden desk and glances sideways at a small amber lamp that is still lit; beside him a little cream robot raises its arms next to a tall stack of papers tied with string.",
      fr: "Un bureau peint, de nuit : un ingénieur, une serviette glissée dans le col, assis à un bureau en bois, jette un regard de côté vers une petite lampe orange toujours allumée ; à côté de lui, un petit robot crème lève les bras près d'une haute pile de papiers ficelée.",
    },
  },
  "short-film-postgresql-nulls": {
    alt: {
      en: "A painted close-up at night: a cream robot doorman with a teal bow tie and a suspicious squint holds up two blank cards side by side to compare them, in front of an arched door open onto an archive room lit by lamps.",
      fr: "Un gros plan peint, de nuit : un robot portier crème en nœud papillon sarcelle, l'œil soupçonneux, lève deux cartes vierges côte à côte pour les comparer, devant une porte en arc ouverte sur une salle d'archives éclairée par des lampes.",
    },
  },
  "short-film-redis-memory": {
    alt: {
      en: "A painted wooden room lit by a single lamp, almost entirely filled by a huge cardboard box bursting with papers and files; three small cream robots squeezed at its feet, one pushing a cart of papers, one holding a ring of keys, one a guard with a padlock shield.",
      fr: "Une pièce en bois peinte, éclairée par une seule lampe, presque entièrement remplie par un énorme carton qui déborde de papiers et de dossiers ; trois petits robots crème coincés à ses pieds, l'un pousse un chariot de papiers, l'autre tient un trousseau de clés, le troisième garde un bouclier à cadenas.",
    },
  },
  "software-factory-loops": {
    alt: {
      en: "An illustrated workshop at night built around a large circular conveyor where small robots draw, assemble, inspect, launch, pack and repair; two side tracks bring in paper strips with warning signs and letters from a mailbox, and a person seen from behind sits at a desk at the edge, reading one card a robot hands them.",
      fr: "Un atelier illustré, de nuit, organisé autour d'un grand convoyeur circulaire où de petits robots dessinent, assemblent, inspectent, lancent, emballent et réparent ; deux voies latérales apportent des bandes de papier marquées d'alertes et les lettres d'une boîte aux lettres, et une personne vue de dos, assise à un bureau au bord, lit une carte qu'un robot lui tend.",
    },
  },
  "nexus-in-two-days": {
    alt: {
      en: "An engineer seen from behind assembles a miniature Nexus engine in his hands, with stone bridges and glowing cyan and copper flows.",
      fr: "Un ingénieur vu de dos assemble dans ses mains un moteur Nexus miniature, avec des ponts de pierre et des flux lumineux cyan et cuivre.",
    },
  },
  "agent-battle-2026": {
    alt: {
      en: "Manga-inspired scene of an engineer choosing between three distinct routes for AI-assisted work.",
      fr: "Scène inspirée du manga montrant un ingénieur choisissant entre trois itinéraires pour un travail assisté par IA.",
    },
  },
  "frontier-model-race-2026": {
    alt: {
      en: "Editorial technical landscape where several luminous model routes converge toward a shifting frontier while an engineer observes from the map edge.",
      fr: "Paysage technique éditorial où plusieurs trajectoires lumineuses de modèles convergent vers une frontière mouvante tandis qu'un ingénieur observe depuis le bord de la carte.",
    },
  },
  "ai-force-multiplier": {
    alt: {
      en: "Editorial illustration of an engineer directing several controlled workstreams across a layered technical landscape.",
      fr: "Illustration éditoriale d'un ingénieur dirigeant plusieurs flux de travail contrôlés dans un paysage technique en strates.",
    },
  },
  "ai-is-not-immaterial": {
    alt: {
      en: "Editorial Earth seen from orbit, split between mining scars and a growing shell of data centres, chips, and power infrastructure.",
      fr: "Terre éditoriale vue depuis l'orbite, partagée entre les cicatrices des mines et une coque croissante de data centers, de puces et d'infrastructures électriques.",
    },
  },
  "ai-human-judgment-rockfi": {
    alt: {
      en: "Manga-inspired workshop scene of a team assembling a product system with a human review gate.",
      fr: "Scène d'atelier inspirée du manga montrant une équipe assemblant un système produit avec un point de revue humaine.",
    },
  },
  "architecture-sse-agent-communication": {
    alt: {
      en: "Editorial cutaway of a client sending an outbound heartbeat tunnel through a firewall to a control room.",
      fr: "Vue en coupe éditoriale d'un client envoyant un tunnel de heartbeat sortant à travers un pare-feu vers une salle de contrôle.",
    },
  },
  "backend-to-data-engineer-rockfi": {
    alt: {
      en: "Editorial bridge scene of an engineer moving from application services toward a layered data foundation.",
      fr: "Scène éditoriale d'un pont où un ingénieur passe des services applicatifs vers une fondation de données en strates.",
    },
  },
  "better-handoffs-ai-engineering": {
    alt: {
      en: "Editorial control-room scene where several small agents pass a luminous investigation dossier through a human review gate to an engineer.",
      fr: "Scène de salle de contrôle éditoriale où plusieurs petits agents transmettent un dossier d'investigation lumineux à travers un point de revue humaine vers un ingénieur.",
    },
  },
  "context-engineering-beyond-prompt-engineering": {
    alt: {
      en: "Editorial control room where curated documents and authorised signals pass through a narrow aperture to an agent.",
      fr: "Salle de contrôle éditoriale où des documents sélectionnés et des signaux autorisés passent par une ouverture étroite vers un agent.",
    },
  },
  "coros-apex-4": {
    alt: {
      en: "Sports-manga-inspired trail runner crossing a mountain route beside a rugged watch.",
      fr: "Coureur de trail inspiré du manga sportif franchissant une route de montagne avec une montre robuste.",
    },
  },
  "data-platform-ingestion-drift": {
    alt: {
      en: "Painted architectural cutaway where varied records collect in a raw layer and a slotted gate stops a malformed tile before a refined terrace.",
      fr: "Coupe architecturale peinte où des enregistrements variés s'accumulent dans une couche brute et une grille arrête un élément mal formé avant une terrasse raffinée.",
    },
  },
  "data-platform-reverse-etl-freshness": {
    alt: {
      en: "Painted cutaway of a data route passing several clocks toward an application screen, with an older tile diverted into a separate branch.",
      fr: "Vue en coupe peinte d'un flux de données traversant plusieurs horloges vers un écran applicatif, avec un élément ancien dévié vers une branche séparée.",
    },
  },
  "data-platform-tests-as-contracts": {
    alt: {
      en: "Painted testing station where a lowered barrier stops a cracked record beneath a reconciliation balance while a complete set remains sheltered above.",
      fr: "Station de contrôle peinte où une barrière abaissée arrête un enregistrement fissuré sous une balance de réconciliation tandis qu'un ensemble complet reste protégé en hauteur.",
    },
  },
  "data-platform-terraform-access-and-flows": {
    alt: {
      en: "Painted architectural section connecting a declared role graph to physical access doors, with a closed coral branch and a protected key compartment.",
      fr: "Coupe architecturale peinte reliant un graphe de rôles déclaré à des portes d'accès, avec une branche corail fermée et un compartiment à clé protégé.",
    },
  },
  "data-platform-retrospective": {
    alt: {
      en: "An engineer studies five exposed platform modules joined by coral coupling plates, crossed by a teal flow beneath a separate control pavilion.",
      fr: "Un ingénieur observe cinq modules de plateforme en coupe reliés par des plaques corail et traversés par un flux turquoise sous un pavillon de contrôle séparé.",
    },
  },
  "engineer-life-late-2026": {
    alt: {
      en: "Comic illustration of an engineer at a terminal surrounded by code, a release announcement, milestone cards, and feedback, with a neglected coffee mug on the desk.",
      fr: "Illustration de bande dessinée montrant un ingénieur devant son terminal, entouré de code, d'une annonce de release, de jalons et de retours, avec une tasse de café oubliée sur le bureau.",
    },
  },
  "engineering-2026-ai-redefined-our-job": {
    alt: {
      en: "Comic illustration of an engineer redirecting many automated workstreams across a bounded construction site.",
      fr: "Illustration de bande dessinée montrant un ingénieur réorientant plusieurs flux automatisés dans un chantier délimité.",
    },
  },
  "engineering-documents-age-poorly": {
    alt: {
      en: "Editorial archive scene showing stale documents crumbling beside a maintained reference under review.",
      fr: "Scène d'archive éditoriale montrant des documents obsolètes qui s'effritent à côté d'une référence maintenue en revue.",
    },
  },
  "forest-admin-activity-logs-elasticsearch": {
    alt: {
      en: "Noir archive scene where an enormous stream of activity records becomes a searchable indexed landscape.",
      fr: "Scène d'archive en noir montrant un immense flux de journaux d'activité devenir un paysage indexé et consultable.",
    },
  },
  "heavencraft-first-systems": {
    alt: {
      en: "Pixel-art game world where a small server draws a growing community of players.",
      fr: "Monde de jeu en pixel art où un petit serveur attire une communauté grandissante de joueurs.",
    },
  },
  "idempotency-debounce-jobify-bullmq": {
    alt: {
      en: "Cartoon railway scene where duplicate job packets are merged into one canonical train by a timing gate.",
      fr: "Scène ferroviaire en cartoon où des paquets de jobs en double sont regroupés en un train canonique par une porte temporelle.",
    },
  },
  "internal-tools-are-a-product": {
    alt: {
      en: "Disconnected back-office screens converge on a central engine and a unified operations workspace.",
      fr: "Des écrans de back office disparates convergent vers un moteur central et un espace de travail unifié.",
    },
  },
  "internal-tools-built-with-agents": {
    alt: {
      en: "Abstract code modules surround a governed engine while an engineer reviews a gradual rollout.",
      fr: "Des modules de code abstraits entourent un moteur gouverné tandis qu'une ingénieure vérifie un déploiement progressif.",
    },
  },
  "internal-tools-consistency-by-default": {
    alt: {
      en: "Three operations workspaces share a central kit of consistent interface components.",
      fr: "Trois espaces de travail opérationnels partagent un kit central de composants d'interface cohérents.",
    },
  },
  "internal-tools-core-engine": {
    alt: {
      en: "A central engine connects read-only database replicas and a separate route through service gates.",
      fr: "Un moteur central relie des réplicas de lecture à un chemin distinct passant par les services.",
    },
  },
  "internal-tools-governance-by-construction": {
    alt: {
      en: "A guarded data stream passes through a masking screen while an audit trail enters an archive below.",
      fr: "Un flux de données traverse un écran de masquage tandis qu'une trace d'audit rejoint une archive en contrebas.",
    },
  },
  "internal-tools-query-language": {
    alt: {
      en: "One query route crosses several data islands in batches before reaching a single result.",
      fr: "Une route de requête traverse plusieurs îlots de données par lots avant d'atteindre un résultat unique.",
    },
  },
  "internal-tools-still-believe": {
    alt: {
      en: "A workshop fades into dusk while a small amber light in its central engine still illuminates a route into the darkness.",
      fr: "Un atelier s'efface dans le crépuscule tandis qu'une petite lumière ambrée dans son moteur central éclaire encore un chemin dans l'obscurité.",
    },
  },
  "jobify-workers-queues-nestjs": {
    alt: {
      en: "Editorial dispatch floor showing job packets moving through runner, worker, and export stations.",
      fr: "Salle d'expédition éditoriale montrant des paquets de jobs traversant des stations de runner, de worker et d'export.",
    },
  },
  "joining-rockfi": {
    alt: {
      en: "Editorial doorway scene of a new engineer entering a city of connected systems and foundations.",
      fr: "Scène éditoriale de seuil montrant un nouvel ingénieur entrant dans une ville de systèmes et de fondations connectés.",
    },
  },
  "jokarikara-first-ai-project": {
    alt: {
      en: "Editorial illustration of a hand about to tap a phone displaying nested geometric shapes, beside a coding workspace.",
      fr: "Illustration éditoriale d’une main sur le point de toucher un téléphone affichant des formes géométriques imbriquées, à côté d’un espace de programmation.",
    },
  },
  "nodejs-stream-backpressure-history-export": {
    alt: {
      en: "Technical comic showing a pressured data river passing through bounded gates into a multipart upload pipeline.",
      fr: "Bande dessinée technique montrant une rivière de données sous pression traversant des portes délimitées vers un pipeline d'upload multipart.",
    },
  },
  "polymagine-industry-4-eyewear-2017": {
    alt: {
      en: "Retro-futurist lab scene transforming a scanned face and eyewear mesh into a manufactured frame.",
      fr: "Scène de laboratoire rétrofuturiste transformant un visage scanné et un maillage de lunettes en monture fabriquée.",
    },
  },
  "postgresql-unique-nulls": {
    alt: {
      en: "Technical cartoon showing two nearly identical records separated by a blank nullable field at a uniqueness gate.",
      fr: "Cartoon technique montrant deux enregistrements presque identiques séparés par un champ nullable vide à une porte d'unicité.",
    },
  },
  "rebuilding-cloud-experience-forest-admin": {
    alt: {
      en: "Architectural illustration of a cloud city with a narrow gateway and a visible connection bottleneck.",
      fr: "Illustration architecturale d'une ville cloud avec une passerelle étroite et un goulot d'étranglement de connexion visible.",
    },
  },
  "redis-memory-exhaustion-post-mortem": {
    alt: {
      en: "Cartoon noir post-mortem scene of an overflowing memory vault and a pressure gauge in the red.",
      fr: "Scène de post-mortem en cartoon noir montrant un coffre mémoire débordant et une jauge dans le rouge.",
    },
  },
  "scaling-ci-github-actions-forest-admin": {
    alt: {
      en: "Comic factory scene splitting an overloaded test conveyor into parallel lanes before a finish line.",
      fr: "Scène d'usine en bande dessinée divisant un convoyeur de tests surchargé en voies parallèles avant la ligne d'arrivée.",
    },
  },
  "scim-user-provisioning-forest-admin": {
    alt: {
      en: "Cartoon identity checkpoint where varied documents are normalised before entering one organisation.",
      fr: "Point de contrôle d'identité en cartoon où des documents variés sont normalisés avant d'entrer dans une organisation.",
    },
  },
  "security-authentication-idp-openid-connect": {
    alt: {
      en: "Security illustration of a trusted identity token crossing a guarded bridge between two systems.",
      fr: "Illustration de sécurité montrant un jeton d'identité de confiance traversant un pont gardé entre deux systèmes.",
    },
  },
  "self-service-analytics-that-doesnt-lie": {
    alt: {
      en: "Editorial observatory where charts are connected to definitions, lineage roots, and a governance gate.",
      fr: "Observatoire éditorial où des graphiques sont reliés à des définitions, des racines de lignage et une porte de gouvernance.",
    },
  },
  "spacex-engineering-ambivalence": {
    alt: {
      en: "Split-tone editorial image of an impressive reusable launch vehicle beside a grounded engineering caution.",
      fr: "Image éditoriale en deux tons montrant un impressionnant lanceur réutilisable à côté d'une mise en garde d'ingénierie ancrée dans le réel.",
    },
  },
  "stars-volcanoes-childhood-curiosity": {
    alt: {
      en: "Storybook scene of a child looking between a star-filled sky and a volcanic landscape.",
      fr: "Scène de livre illustré montrant un enfant regardant entre un ciel étoilé et un paysage volcanique.",
    },
  },
  "the-onboarding-matrix-forest-admin": {
    alt: {
      en: "Comic maze scene where a functional path escapes a tangled branching onboarding matrix.",
      fr: "Scène de labyrinthe en bande dessinée où un chemin fonctionnel s'échappe d'une matrice d'onboarding ramifiée et enchevêtrée.",
    },
  },
  "trail-saint-jacques-100k-2026": {
    alt: {
      en: "Sports-manga endurance scene of a runner crossing a long night-to-dawn trail through aid stations toward a distant cathedral.",
      fr: "Scène d'endurance inspirée du manga sportif montrant un coureur traversant un long sentier de la nuit à l'aube, de ravitaillement en ravitaillement, vers une cathédrale lointaine.",
    },
  },
  "unknown-unknowns-software-architecture": {
    alt: {
      en: "Editorial expedition scene where engineers cross foggy architecture with ropes and visible safety checkpoints.",
      fr: "Scène d'expédition éditoriale où des ingénieurs traversent une architecture brumeuse avec des cordes et des points de contrôle de sécurité visibles.",
    },
  },
};

function findAsset(
  assets: Record<string, string>,
  filename: string,
): string | null {
  const entry = Object.entries(assets).find(([path]) => path.endsWith(filename));
  return entry?.[1] ?? null;
}

export function getPostEditorialArt(slug: string): EditorialArtAsset | null {
  const copy = EDITORIAL_ART_COPY[slug];
  if (!copy) {
    return null;
  }

  const avifSmall = findAsset(avifAssets, `${slug}-source-960.avif`);
  const avifLarge = findAsset(avifAssets, `${slug}-source-1600.avif`);
  const webpSmall = findAsset(webpAssets, `${slug}-source-960.webp`);
  const webpLarge = findAsset(webpAssets, `${slug}-source-1600.webp`);
  const fallback = findAsset(jpegAssets, `${slug}-source-1600.jpg`);

  if (!avifSmall || !avifLarge || !webpSmall || !webpLarge || !fallback) {
    return null;
  }

  return {
    ...copy,
    slug,
    avif: { small: avifSmall, large: avifLarge },
    webp: { small: webpSmall, large: webpLarge },
    fallback,
  };
}

export function hasPostEditorialArt(slug: string): boolean {
  return getPostEditorialArt(slug) !== null;
}

/**
 * Rendered width of each placement, for the browser to pick a source from.
 * These mirror the page grid (NOTES.md, "Grid and breakpoints"): twelve
 * columns in a page of 1200px at most, 32px gutters, a page margin of 5vw
 * that stops at 64px from 1280px wide. Stating the real width matters:
 * without it every cover downloaded the 1600px file.
 */
const ARTWORK_SIZES = {
  // Home and topic cover cards (home.css .post-grid): two columns of the
  // 1200px page with a 72px gutter (32px at 960px and under), one column at
  // 640px and under; the page margin is 5vw, 64px from 1280px.
  card: "(max-width: 640px) 90vw, (max-width: 960px) calc(45vw - 16px), (max-width: 1280px) calc(45vw - 36px), (max-width: 1328px) calc(50vw - 100px), 564px",
  // The lead story (home.css .lead-story): eight of twelve columns, the
  // whole page width at 960px and under.
  featured: "(max-width: 960px) 90vw, (max-width: 1280px) calc(60vw - 11px), (max-width: 1328px) calc(66.67vw - 96px), 790px",
  // The article cover (article.css .post-hero-cover): columns 3 to 10 of the
  // page grid from 1180px, the page width under it (the one column runs from
  // the left page padding to the right one), the whole window on phones.
  header: "(max-width: 640px) 100vw, (max-width: 1179px) 90vw, (max-width: 1280px) calc(60vw - 11px), (max-width: 1328px) calc(66.67vw - 96px), 789px",
  // The next recommended post at the end of an article (article.css
  // .next-recommended): columns 1 to 6 of the page grid, the whole page
  // width at 960px and under.
  next: "(max-width: 960px) 90vw, (max-width: 1280px) calc(45vw - 16px), (max-width: 1328px) calc(50vw - 80px), 584px",
  // The posts after it (article.css .related-post): a third of the page
  // grid, a 104px square beside the title on phones.
  related: "(max-width: 640px) 104px, (max-width: 960px) calc(30vw - 16px), (max-width: 1280px) calc(30vw - 22px), (max-width: 1328px) calc(33.3vw - 64px), 379px",
  // One or two of them, as rows (article.css .related-post-list[data-layout="rows"]):
  // columns 1 to 3 of the page grid, a 104px square on phones.
  "related-row": "(max-width: 640px) 104px, (max-width: 960px) calc(22.5vw - 18px), (max-width: 1280px) calc(22.5vw - 24px), (max-width: 1328px) calc(25vw - 56px), 276px",
} as const;

export function PostEditorialArt({
  locale,
  slug,
  variant,
  featured = false,
  priority = false,
  decorative = false,
}: {
  locale: PostLocale;
  slug: string;
  variant: PostEditorialArtVariant;
  /** The large first card of the post list. */
  featured?: boolean;
  /**
   * The largest paint of the first screen: the lead story's picture under
   * the light and dark masthead. Under a hero scene it is screens below the
   * fold, and loads lazily as the other cards do.
   */
  priority?: boolean;
  /**
   * The artwork sits next to the title it illustrates (a post card): it says
   * nothing the title does not, so assistive technology skips it.
   */
  decorative?: boolean;
}) {
  const art = getPostEditorialArt(slug);
  if (!art) {
    return null;
  }

  const sizes = ARTWORK_SIZES[variant === "card" && featured ? "featured" : variant];
  // The header artwork is the largest paint of an article page, the lead
  // story's that of the home in light and dark (`priority`): both load first.
  // Other cards, the lead under a hero scene, and the entries at the end of
  // an article wait until they are near the window.
  const isFirstPaint = variant === "header" || (variant === "card" && priority);

  return (
    <div
      className={`post-editorial-art post-editorial-art-${variant}`}
      data-editorial-art={art.slug}
      style={{
        "--editorial-art-position": art.objectPosition ?? "center",
      } as CSSProperties}
    >
      <picture>
        <source
          type="image/avif"
          srcSet={`${art.avif.small} 960w, ${art.avif.large} 1600w`}
          sizes={sizes}
        />
        <source
          type="image/webp"
          srcSet={`${art.webp.small} 960w, ${art.webp.large} 1600w`}
          sizes={sizes}
        />
        <img
          src={art.fallback}
          alt={decorative ? "" : art.alt[locale]}
          loading={isFirstPaint ? "eager" : "lazy"}
          fetchPriority={isFirstPaint ? "high" : "auto"}
          decoding="async"
        />
      </picture>
    </div>
  );
}
