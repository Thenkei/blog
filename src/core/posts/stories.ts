import type { PostLocale } from "./types";

export type MotionStory = {
  kind: "flow" | "choice" | "cycle" | "threshold";
  beats: readonly [string, string, string];
};

type LocalizedStory = Record<PostLocale, MotionStory["beats"]> & {
  kind: MotionStory["kind"];
};

// Each sequence is a compact explanation of the article's own argument.
// Keep both locales in sync when adding or changing a published article.
export const MOTION_STORIES = {
  "monads-typed-errors-rockfi": {
    kind: "flow",
    en: ["Forest: we throw typed errors", "Version 1: the failure is not in the type", "Version 2: every failure is in the type"],
    fr: ["Forest : on lève des erreurs typées", "Version 1 : l’échec n’est pas dans le type", "Version 2 : chaque échec est dans le type"],
  },
  "blog-design-variants": {
    kind: "flow",
    en: ["January: drafts drawn by hand", "Reworked with AI, still a draft", "Four designs, one per week"],
    fr: ["Janvier : des ébauches à la main", "Reprises avec l’IA, encore brouillon", "Quatre designs, un par semaine"],
  },
  "a-week-of-browser-games": {
    kind: "flow",
    en: ["Stand on the pressure plate", "Rewind and let the clone hold it", "Walk through the open door"],
    fr: ["Monter sur la plaque", "Rembobiner et laisser le clone dessus", "Franchir la porte ouverte"],
  },
  "accepting-being-a-nerd-2026": {
    kind: "flow",
    en: ["I read science, engineering and tech", "I watch channels like Veritasium", "I accept it: I am a nerd"],
    fr: ["Je lis sciences, ingénierie et tech", "Je regarde des chaînes comme Veritasium", "Je l’accepte : je suis un nerd"],
  },
  "video-factory-remotion-agents": {
    kind: "flow",
    en: ["Write the brief in a video folder", "Six agents produce script, scenes and sound", "Render, measure, then a human reviews"],
    fr: ["Écrire le brief dans un dossier de vidéo", "Six agents produisent texte, scènes et son", "Rendre, mesurer, puis une revue humaine"],
  },
  "websockets-games-to-30000-connections": {
    kind: "cycle",
    en: ["Keep a two-way connection", "The backend restarts", "Spread reconnections over time"],
    fr: ["Garder une connexion bidirectionnelle", "Le backend redémarre", "Étaler les reconnexions"],
  },
  "software-factory-loops": {
    kind: "cycle",
    en: ["Specify, build, test, release, repeat", "Logs and customer feedback start other loops", "A human decides where it matters"],
    fr: ["Spécifier, construire, tester, livrer", "Logs et retours clients ouvrent des boucles", "L’humain décide là où ça compte"],
  },
  "short-films-series": {
    kind: "flow",
    en: ["An older article from the blog", "Told in under a minute", "A short article links to the original"],
    fr: ["Un ancien article du blog", "Raconté en moins d’une minute", "Un article court renvoie à l’original"],
  },
  "short-film-redis-memory": {
    kind: "threshold",
    en: ["One Redis instance for everything", "The cache fills the RAM one weekend", "Separate instances, shorter TTLs"],
    fr: ["Une instance Redis pour tout", "Le cache remplit la RAM un week-end", "Instances séparées, TTL plus courts"],
  },
  "short-film-postgresql-nulls": {
    kind: "choice",
    en: ["A unique index on nullable columns", "By default, NULL ≠ NULL", "NULLS NOT DISTINCT catches the duplicate"],
    fr: ["Un index unique, des colonnes nullables", "Par défaut, NULL ≠ NULL", "NULLS NOT DISTINCT voit le doublon"],
  },
  "short-film-ci-lunch-break": {
    kind: "flow",
    en: ["The CI outlasts the lunch break", "Split tests bring their own failures", "Split by execution time"],
    fr: ["La CI dure plus que le déjeuner", "Le découpage apporte ses pannes", "Découper par temps d’exécution"],
  },
  "webkit-svg-filters-hero-performance": {
    kind: "flow",
    en: ["Chromium reports 60 fps on the Rocket hero", "WebKit runs the same scroll at 11 fps", "Three strokes replace the SVG blur"],
    fr: ["Chromium annonce 60 images/s sur Rocket", "Le même défilement tourne à 11 dans WebKit", "Trois traits remplacent le flou SVG"],
  },
  "locked-not-hidden-permissions": {
    kind: "choice",
    en: ["A hidden button looks like a missing one", "Keep it visible, disabled, with the reason", "Permissions are still checked server-side"],
    fr: ["Un bouton caché a l’air absent", "Le garder visible, désactivé, avec la raison", "Les droits restent vérifiés côté serveur"],
  },
  "dbt-ci-affected-models": {
    kind: "flow",
    en: ["Changed files map to models", "dbt compares state at the merge base", "Unknown changes validate everything"],
    fr: ["Fichiers modifiés, modèles déduits", "dbt compare l’état au merge base", "Changement inconnu : tout valider"],
  },
  "stacked-prs-29-to-11": {
    kind: "flow",
    en: ["29 PRs in the order the work was done", "10,330 diff lines undone by later PRs", "11 PRs where no file is added then removed"],
    fr: ["29 PR dans l’ordre où le travail s’est fait", "10 330 lignes de diff défaites ensuite", "11 PR sans fichier créé puis supprimé"],
  },
  "weasyprint-latex-reasyprint-benchmarks": {
    kind: "cycle",
    en: ["Render the same input with both engines", "Check pages, text and numbers, not pixels", "Sub-agents time each variant, then I decide"],
    fr: ["Rendre la même entrée avec les deux moteurs", "Vérifier pages, texte, nombres, pas les pixels", "Des sous-agents mesurent, je choisis la suite"],
  },
  "compacting-long-agent-conversations": {
    kind: "threshold",
    en: ["History passes the estimated budget", "Complete older exchanges become a note", "Question and last tool result stay as is"],
    fr: ["L’historique dépasse le budget estimé", "Les anciens échanges complets sont résumés", "La question et le dernier outil restent"],
  },
  "nexus-in-two-days": {
    kind: "flow",
    en: ["Four and a half years at Forest Admin", "Describe the architecture, then each component", "A POC in four hours, a v0 in two days"],
    fr: ["Quatre ans et demi chez Forest Admin", "Poser l’architecture, puis chaque brique", "Un POC en quatre heures, une v0 en deux jours"],
  },
  "agent-battle-2026": {
    kind: "choice",
    en: ["Codex, for its UI", "Herdr, to launch the CLIs", "Keep an open eye on the rest"],
    fr: ["Codex, pour son UI", "Herdr, pour lancer les CLI", "Garder l’œil ouvert sur le reste"],
  },
  "ai-force-multiplier": {
    kind: "flow",
    en: ["A complex prompt, always a plan", "Compare the approaches", "Check code, contracts and tests"],
    fr: ["Un prompt complexe, toujours un plan", "Comparer les approches", "Vérifier code, contrats et tests"],
  },
  "ai-human-judgment-rockfi": {
    kind: "flow",
    en: ["Ten challenges, twenty people", "Practices turned into plugins", "One internal machine"],
    fr: ["Dix challenges, à vingt", "Des pratiques mises en plugins", "Une machine interne"],
  },
  "ai-is-not-immaterial": {
    kind: "threshold",
    en: ["I use it, and I enjoy it", "Behind it, mines and electricity", "Less per task, more in total"],
    fr: ["Je m’en sers, et je m’amuse", "Derrière, des mines et de l’électricité", "Moins par tâche, plus au total"],
  },
  "architecture-sse-agent-communication": {
    kind: "flow",
    en: ["Agent opens outbound HTTPS", "SSE delivers events", "Heartbeats and jitter sustain it"],
    fr: ["L’agent ouvre HTTPS en sortie", "SSE livre les événements", "Heartbeat et jitter maintiennent le canal"],
  },
  "backend-to-data-engineer-rockfi": {
    kind: "flow",
    en: ["Ingest partner feeds", "Orchestrate and model", "Serve trustworthy data"],
    fr: ["Ingérer les flux partenaires", "Orchestrer et modéliser", "Servir des données fiables"],
  },
  "better-handoffs-ai-engineering": {
    kind: "flow",
    en: ["Agents take the alerts", "They repair what they can", "They hand the rest back, explained"],
    fr: ["Les agents prennent les alertes", "Ils réparent ce qu’ils peuvent", "Ils nous repassent le reste, expliqué"],
  },
  "context-engineering-beyond-prompt-engineering": {
    kind: "flow",
    en: ["Before: gather every piece myself", "Today: share one link", "Agents come back with the QA done"],
    fr: ["Avant : chercher les morceaux moi-même", "Aujourd’hui : donner un lien", "Les agents reviennent avec la QA faite"],
  },
  "coros-apex-4": {
    kind: "threshold",
    en: ["A 100 km goal", "GPS must last the race", "Choose for endurance"],
    fr: ["Un objectif de 100 km", "Le GPS doit tenir la course", "Choisir pour l’endurance"],
  },
  "data-platform-ingestion-drift": {
    kind: "flow",
    en: ["Sources change without notice", "Bronze keeps what was sent", "Silver contracts stop the drift"],
    fr: ["Les sources changent sans prévenir", "Bronze garde ce qui a été envoyé", "Les contrats Silver bloquent la dérive"],
  },
  "data-platform-reverse-etl-freshness": {
    kind: "threshold",
    en: ["Every clock adds its own delay", "Only fresher values are applied", "Show the time, degrade past it"],
    fr: ["Chaque horloge ajoute son retard", "N’appliquer que du plus frais", "Afficher l’heure, dégrader au-delà"],
  },
  "data-platform-retrospective": {
    kind: "choice",
    en: ["Count the moving parts", "Keep execution in our perimeter", "Match the stack to the constraints"],
    fr: ["Compter les pièces mobiles", "Garder l’exécution chez nous", "Adapter le stack aux contraintes"],
  },
  "data-platform-terraform-access-and-flows": {
    kind: "flow",
    en: ["Access and connectors as code", "Every plan reviewed in a PR", "Destroys blocked before apply"],
    fr: ["Accès et connecteurs en code", "Chaque plan relu en PR", "Destructions bloquées avant apply"],
  },
  "data-platform-tests-as-contracts": {
    kind: "threshold",
    en: ["dbt build tests between models", "A blocking check stops downstream", "An old number beats a wrong one"],
    fr: ["dbt build teste entre les modèles", "Un check bloquant arrête l’aval", "Mieux vaut daté que faux"],
  },
  "engineer-life-late-2026": {
    kind: "flow",
    en: ["An already broad staff role", "Data, BI, SRE-ish work and design", "A video factory for release communication"],
    fr: ["Un rôle de staff engineer déjà transverse", "Data, BI, SRE-ish et design", "Vidéo factory et communication de release"],
  },
  "engineering-2026-ai-redefined-our-job": {
    kind: "flow",
    en: ["From Cursor to Claude Code", "4 to 5 projects a day", "99% of tasks with agents"],
    fr: ["De Cursor à Claude Code", "4 à 5 projets par jour", "99 % des tâches avec des agents"],
  },
  "engineering-documents-age-poorly": {
    kind: "cycle",
    en: ["The DiveIn says what was planned", "The code says what was implemented", "what-changed shows both"],
    fr: ["Le DiveIn dit ce qui était prévu", "Le code dit ce qui a été implémenté", "what-changed montre les deux"],
  },
  "forest-admin-activity-logs-elasticsearch": {
    kind: "flow",
    en: ["Activity logs grow", "Move search to an index", "Migrate without losing history"],
    fr: ["Les journaux grossissent", "Déplacer la recherche vers un index", "Migrer sans perdre l’historique"],
  },
  "frontier-model-race-2026": {
    kind: "cycle",
    en: ["One model takes the lead", "Two weeks, a month", "The competitor beats it"],
    fr: ["Un modèle passe devant", "Deux semaines, un mois", "Le concurrent le dépasse"],
  },
  "heavencraft-first-systems": {
    kind: "cycle",
    en: ["Build a game server", "Players shape the system", "Learn from real usage"],
    fr: ["Créer un serveur de jeu", "Les joueurs façonnent le système", "Apprendre de l’usage réel"],
  },
  "idempotency-debounce-jobify-bullmq": {
    kind: "threshold",
    en: ["Many triggers arrive", "Debounce collapses the burst", "One job runs with fresh data"],
    fr: ["Les déclencheurs affluent", "Le debounce regroupe la rafale", "Un job lit les données à jour"],
  },
  "internal-tools-are-a-product": {
    kind: "flow",
    en: ["Every screen redefines the rules", "Move the rules into one engine", "Screens inherit consistency"],
    fr: ["Chaque écran redéfinit les règles", "Déplacer les règles dans un moteur", "Les écrans héritent la cohérence"],
  },
  "internal-tools-core-engine": {
    kind: "flow",
    en: ["A screen asks for data", "Identity, access, audit", "Replica reads, service writes"],
    fr: ["Un écran demande une donnée", "Identité, accès, audit", "Lire en replica, écrire par service"],
  },
  "internal-tools-query-language": {
    kind: "flow",
    en: ["One syntax for every source", "The engine plans bounded queries", "No N+1, no in-memory filters"],
    fr: ["Une syntaxe pour toutes les sources", "Le moteur planifie des requêtes bornées", "Ni N+1, ni filtre en mémoire"],
  },
  "internal-tools-governance-by-construction": {
    kind: "threshold",
    en: ["Same query, different roles", "Fields are masked, not hidden", "Every read lands in the audit"],
    fr: ["Même requête, rôles différents", "Des champs masqués, pas cachés", "Chaque lecture entre dans l’audit"],
  },
  "internal-tools-consistency-by-default": {
    kind: "choice",
    en: ["Declare a collection", "Tables, links and search come free", "Opt out only when it costs"],
    fr: ["Déclarer une collection", "Tables, liens et recherche offerts", "Retirer seulement si ça coûte"],
  },
  "internal-tools-built-with-agents": {
    kind: "cycle",
    en: ["Any agent writes a screen", "The engine enforces the rules", "Teams switch process by process"],
    fr: ["N’importe quel agent écrit un écran", "Le moteur impose les règles", "Bascule processus par processus"],
  },
  "internal-tools-still-believe": {
    kind: "choice",
    en: ["A shared vision for internal tools", "A different technical solution", "From two weeks to a single morning"],
    fr: ["Une vision partagée des outils internes", "Une autre solution technique", "De deux semaines à une matinée"],
  },
  "jobify-workers-queues-nestjs": {
    kind: "flow",
    en: ["Declare a job contract", "Queue and worker execute", "Track failures and retries"],
    fr: ["Déclarer le contrat du job", "Queue et worker exécutent", "Suivre erreurs et tentatives"],
  },
  "joining-rockfi": {
    kind: "flow",
    en: ["Experience in platform work", "Join RockFi", "Build for wealth management"],
    fr: ["Une expérience de plateforme", "Rejoindre RockFi", "Construire pour la gestion de patrimoine"],
  },
  "jokarikara-first-ai-project": {
    kind: "threshold",
    en: ["A shape grows and rotates", "Tap while it fits inside", "Check geometry and the playing experience"],
    fr: ["Une forme grandit et tourne", "Toucher tant qu’elle tient dedans", "Vérifier géométrie et expérience de jeu"],
  },
  "nodejs-stream-backpressure-history-export": {
    kind: "flow",
    en: ["Read records in chunks", "Bound every buffer", "Let S3 pace the producer"],
    fr: ["Lire les lignes par blocs", "Borner chaque buffer", "Laisser S3 régler le débit"],
  },
  "polymagine-industry-4-eyewear-2017": {
    kind: "flow",
    en: ["Capture a face", "Model eyewear in real time", "Connect design to production"],
    fr: ["Capturer un visage", "Modéliser les lunettes en temps réel", "Relier design et production"],
  },
  "postgresql-unique-nulls": {
    kind: "threshold",
    en: ["Nullable keys look equal", "SQL treats NULLs differently", "Make conflict rules explicit"],
    fr: ["Des clés nullables semblent égales", "SQL traite NULL autrement", "Expliciter la règle de conflit"],
  },
  "rebuilding-cloud-experience-forest-admin": {
    kind: "threshold",
    en: ["Lambda scales requests", "Pools and NAT stay bounded", "Design for the bottleneck"],
    fr: ["Lambda augmente les requêtes", "Pools et NAT restent bornés", "Concevoir pour le goulot"],
  },
  "redis-memory-exhaustion-post-mortem": {
    kind: "threshold",
    en: ["Workloads share Redis", "Memory crosses the limit", "Isolate failure domains"],
    fr: ["Les usages partagent Redis", "La mémoire franchit la limite", "Isoler les domaines de panne"],
  },
  "scaling-ci-github-actions-forest-admin": {
    kind: "flow",
    en: ["Split the test suite", "Collect every artifact", "Gate on complete results"],
    fr: ["Répartir les tests", "Réunir tous les artefacts", "Valider les résultats complets"],
  },
  "scim-user-provisioning-forest-admin": {
    kind: "flow",
    en: ["IdP sends a lifecycle event", "Normalize SCIM differences", "Audit the resulting change"],
    fr: ["L’IdP envoie un événement", "Normaliser les écarts SCIM", "Auditer le changement obtenu"],
  },
  "security-authentication-idp-openid-connect": {
    kind: "flow",
    en: ["Identity starts at the IdP", "Tokens cross trust boundaries", "Verify access at the agent"],
    fr: ["L’identité part de l’IdP", "Les jetons traversent la confiance", "Vérifier l’accès côté agent"],
  },
  "self-service-analytics-that-doesnt-lie": {
    kind: "flow",
    en: ["Govern the source data", "Define shared metrics", "Explore with provenance"],
    fr: ["Gouverner les données source", "Définir les métriques communes", "Explorer avec provenance"],
  },
  "spacex-engineering-ambivalence": {
    kind: "choice",
    en: ["Admire the engineering", "Count orbital costs", "Keep both views in frame"],
    fr: ["Admirer l’ingénierie", "Compter les coûts orbitaux", "Garder les deux regards"],
  },
  "stars-volcanoes-childhood-curiosity": {
    kind: "cycle",
    en: ["Look toward the stars", "Look beneath the Earth", "Keep asking questions"],
    fr: ["Regarder les étoiles", "Regarder sous la Terre", "Continuer à questionner"],
  },
  "the-onboarding-matrix-forest-admin": {
    kind: "choice",
    en: ["Branches multiply", "Compose functional factories", "Make paths explicit"],
    fr: ["Les branches se multiplient", "Composer des factories", "Rendre les chemins explicites"],
  },
  "trail-saint-jacques-100k-2026": {
    kind: "threshold",
    en: ["Start too fast", "Adapt through the hard middle", "Finish the 100 km"],
    fr: ["Partir trop vite", "S’adapter dans la partie difficile", "Terminer les 100 km"],
  },
  "unknown-unknowns-software-architecture": {
    kind: "choice",
    en: ["Assumptions nobody wrote down", "The skill warns, all the time", "A real gap, or an accepted risk?"],
    fr: ["Des hypothèses que personne n’a écrites", "Le skill prévient, tout le temps", "Un vrai trou, ou un risque accepté ?"],
  },
} as const satisfies Record<string, LocalizedStory>;

export function getMotionStory(slug: string, locale: PostLocale): MotionStory | null {
  const story = MOTION_STORIES[slug as keyof typeof MOTION_STORIES];
  return story ? { kind: story.kind, beats: story[locale] } : null;
}
