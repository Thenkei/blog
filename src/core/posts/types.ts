export type PostLocale = "en" | "fr";

export const postVisibilities = ["public", "rocket"] as const;

export type PostVisibility = (typeof postVisibilities)[number];

export type PostAccessScope = PostVisibility;

export const postVisualIds = [
  "monads-typed-errors-rockfi",
  "blog-design-variants",
  "a-week-of-browser-games",
  "accepting-being-a-nerd-2026",
  "video-factory-remotion-agents",
  "websockets-games-to-30000-connections",
  "agent-battle-2026",
  "frontier-model-race-2026",
  "bounded-ai-loop",
  "better-handoffs-ai-engineering",
  "ai-force-multiplier",
  "ai-is-not-immaterial",
  "sse-outbound-channel",
  "backend-to-data-engineer-rockfi",
  "context-engineering-beyond-prompt-engineering",
  "trail-endurance-profile",
  "engineering-2026-ai-redefined-our-job",
  "engineering-documents-age-poorly",
  "forest-admin-activity-logs-elasticsearch",
  "idempotency-debounce-jobify-bullmq",
  "internal-tools-as-product",
  "jobify-workers-queues-nestjs",
  "jokarikara-first-ai-project",
  "joining-rockfi",
  "nodejs-stream-backpressure-history-export",
  "polymagine-industry-4-eyewear-2017",
  "postgresql-unique-nulls",
  "rebuilding-cloud-experience-forest-admin",
  "redis-memory-exhaustion-post-mortem",
  "rocket-curiosity",
  "rocket-earthbound-engineering",
  "rocket-heavencraft-systems",
  "scaling-ci-github-actions-forest-admin",
  "scim-user-provisioning-forest-admin",
  "security-authentication-idp-openid-connect",
  "self-service-analytics-that-doesnt-lie",
  "the-onboarding-matrix-forest-admin",
  "unknown-unknowns-software-architecture",
] as const;

export type PostVisualId = (typeof postVisualIds)[number];

// Some article visuals are raster editorial artwork rather than SVG diagrams
// rendered by PostVisual; they have no diagram fallback of their own.
export const postImageVisualIds = [
  "monads-typed-errors-rockfi",
  "blog-design-variants",
  "a-week-of-browser-games",
  "accepting-being-a-nerd-2026",
  "video-factory-remotion-agents",
  "websockets-games-to-30000-connections",
  "jokarikara-first-ai-project",
  "ai-is-not-immaterial",
  "better-handoffs-ai-engineering",
  "frontier-model-race-2026",
] as const satisfies readonly PostVisualId[];

export type PostImageVisualId = (typeof postImageVisualIds)[number];
export type PostDiagramVisualId = Exclude<PostVisualId, PostImageVisualId>;

export const postDiagramVisualIds = postVisualIds.filter(
  (visualId): visualId is PostDiagramVisualId =>
    !postImageVisualIds.includes(visualId as PostImageVisualId),
);

export function isPostDiagramVisualId(
  visualId: PostVisualId,
): visualId is PostDiagramVisualId {
  return !postImageVisualIds.includes(visualId as PostImageVisualId);
}

export interface PostFrontmatter {
  title: string;
  subtitle: string;
  summary: string;
  publishedAt: string;
  updatedAt?: string | undefined;
  readTimeMinutes: number;
  tags: string[];
  visualId: PostVisualId;
  seriesId?: string | undefined;
  seriesOrder?: number | undefined;
  visibility: PostVisibility;
  draft?: boolean | undefined;
}

export interface PostDocument extends PostFrontmatter {
  slug: string;
  locale: PostLocale;
}

export interface PostSummary {
  slug: string;
  locale: PostLocale;
  title: string;
  subtitle: string;
  summary: string;
  publishedAt: string;
  readTimeMinutes: number;
  tags: string[];
  visualId: PostVisualId;
  seriesId?: string | undefined;
  seriesOrder?: number | undefined;
  visibility: PostVisibility;
}

export interface SearchDocument {
  slug: string;
  locale: PostLocale;
  title: string;
  subtitle: string;
  summary: string;
  tags: string[];
  searchableText: string;
}

export interface ManifestBuildOutput {
  documents: PostDocument[];
  byLocale: Record<PostLocale, PostDocument[]>;
  byLocaleAndSlug: Record<PostLocale, Map<string, PostDocument>>;
}
