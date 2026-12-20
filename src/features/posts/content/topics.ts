import type { PostLocale } from "./types";

type LocalizedText = Record<PostLocale, string>;

// The filter on the article list. A category is the sum of its topics, so the
// two cannot disagree about where an article belongs.
export type PostCategorySlug = "engineering" | "data" | "ai" | "running" | "career";

export type TopicDefinition = {
  slug: string;
  category: PostCategorySlug;
  // Canonical tag slugs. An article belongs to the topic when it carries one.
  tags: string[];
  title: LocalizedText;
  description: LocalizedText;
};

export const topics: TopicDefinition[] = [
  {
    slug: "architecture",
    category: "engineering",
    tags: ["architecture", "backend", "workers", "bullmq", "nodejs", "nestjs", "sse", "websockets", "networking", "graphql", "streams", "idempotency", "distributed-systems", "database", "postgresql", "redis", "frontend", "performance"],
    title: { en: "Architecture", fr: "Architecture" },
    description: {
      en: "Backend systems, data consistency, asynchronous workflows, performance, and the trade-offs behind reliable software.",
      fr: "Systèmes backend, cohérence des données, workflows asynchrones, performance et compromis d’un logiciel fiable.",
    },
  },
  {
    slug: "platform",
    category: "engineering",
    tags: ["aws", "serverless", "lambda", "s3", "scaling", "ci-cd", "github-actions", "devops", "terraform", "elasticsearch"],
    title: { en: "Platform", fr: "Plateforme" },
    description: {
      en: "Cloud infrastructure, delivery systems, and operating services at scale.",
      fr: "Infrastructure cloud, systèmes de delivery et exploitation de services à l’échelle.",
    },
  },
  {
    slug: "security",
    category: "engineering",
    tags: ["security", "identity", "authentication", "identity-federation", "oidc", "oauth2", "saml", "scim", "enterprise"],
    title: { en: "Security", fr: "Sécurité" },
    description: {
      en: "Identity, access control, and the engineering details of secure enterprise systems.",
      fr: "Identité, contrôle d’accès et détails d’ingénierie des systèmes d’entreprise sécurisés.",
    },
  },
  {
    slug: "data",
    category: "data",
    tags: ["data", "data-engineering", "analytics", "dagster", "dbt", "snowflake", "airbyte", "reverse-etl"],
    title: { en: "Data", fr: "Data" },
    description: {
      en: "Data platforms from ingestion to analytics: pipelines, contracts, freshness, and governance.",
      fr: "Plateformes data, de l’ingestion à l’analytique : pipelines, contrats, fraîcheur et gouvernance.",
    },
  },
  {
    slug: "ai",
    category: "ai",
    tags: ["ai", "agents", "llm", "context-engineering", "frontier-models"],
    title: { en: "AI and engineering", fr: "IA et ingénierie" },
    description: {
      en: "How AI is changing software delivery, engineering judgment, and team operating models.",
      fr: "Comment l’IA transforme la livraison logicielle, le jugement d’ingénierie et les modèles d’équipe.",
    },
  },
  {
    slug: "career",
    category: "career",
    tags: ["career", "wealth-tech", "leadership", "reflection", "startup"],
    title: { en: "Career and craft", fr: "Carrière et pratique" },
    description: {
      en: "Career decisions, leadership, and looking back on what the engineering job is becoming.",
      fr: "Décisions de carrière, leadership et regard sur ce que devient le métier d’ingénieur.",
    },
  },
  {
    slug: "running",
    category: "running",
    tags: ["running", "trail", "training", "gear", "race-report"],
    title: { en: "Running", fr: "Course à pied" },
    description: {
      en: "Training, equipment, and the routines that make endurance sustainable.",
      fr: "Entraînement, équipement et routines pour une endurance durable.",
    },
  },
  {
    slug: "product",
    category: "engineering",
    tags: ["product", "dx", "onboarding", "strategy", "startup", "industry-4-0", "3d", "ar-vr", "biometrics"],
    title: { en: "Product", fr: "Produit" },
    description: {
      en: "Product building at the intersection of technology, developer experience, and strategy.",
      fr: "Construire des produits au croisement de la technologie, de l’expérience développeur et de la stratégie.",
    },
  },
];

export function getTopic(slug: string): TopicDefinition | null {
  return topics.find((topic) => topic.slug === slug) ?? null;
}
