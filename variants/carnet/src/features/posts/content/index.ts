import { buildPostManifest } from "@core/posts/manifest";
import { isPublished as isPublishedOn, utcToday } from "@core/posts/publication";
import { getTopic } from "@core/posts/topics";
import { canonicalPostTags, collectPostTags, matchesPostTag } from "./discovery";
import type { ComponentType } from "react";
import type {
  PostDocument,
  PostAccessScope,
  PostDiagramVisualId,
  PostLocale,
  PostImageVisualId,
  PostSummary,
  PostVisibility,
  SearchDocument,
} from "@core/posts/types";

type PostModule = {
  default: ComponentType;
};

const rawMetadata = import.meta.glob<{ meta?: unknown }>(
  "/content/posts/*/*.mdx",
  {
    eager: true,
    import: "meta",
    query: "?meta",
  },
);

const postModules = import.meta.glob<PostModule>("/content/posts/*/*.mdx");

const manifest = buildPostManifest(
  Object.fromEntries(
    Object.entries(rawMetadata).map(([path, meta]) => [path, { meta }]),
  ),
);

type PostContentKey = Pick<PostDocument, "locale" | "slug">;

function getPostPath({ locale, slug }: PostContentKey): string {
  return `/content/posts/${slug}/${locale}.mdx`;
}

export async function loadPostComponent(
  post: PostContentKey,
  access: PostAccessScope,
): Promise<ComponentType> {
  if (!getPost(post.locale, post.slug, access)) {
    throw new Error(`Post is not accessible: ${post.slug}/${post.locale}`);
  }

  const load = postModules[getPostPath(post)];
  if (!load) {
    throw new Error(`Missing post module for ${post.slug}/${post.locale}`);
  }

  const module = await load();
  return module.default;
}

function toSummary(post: PostDocument): PostSummary {
  return {
    slug: post.slug,
    locale: post.locale,
    title: post.title,
    subtitle: post.subtitle,
    summary: post.summary,
    publishedAt: post.publishedAt,
    readTimeMinutes: post.readTimeMinutes,
    tags: post.tags,
    visualId: post.visualId,
    seriesId: post.seriesId,
    seriesOrder: post.seriesOrder,
    visibility: post.visibility,
  };
}

// Dev previews scheduled posts; production shows a post from its publishedAt
// (UTC), evaluated per call so an open tab picks it up without a reload of data.
const includeScheduled = import.meta.env.DEV;

function isPublished(post: PostDocument): boolean {
  return isPublishedOn(post, { today: utcToday(), includeScheduled });
}

function isAccessible(
  post: PostDocument,
  access: PostAccessScope,
): boolean {
  return isPublished(post) &&
    (post.visibility === "public" || post.visibility === access);
}

function accessiblePosts(
  posts: PostDocument[],
  access: PostAccessScope,
): PostDocument[] {
  return posts.filter((post) => isAccessible(post, access));
}

export function hasPostSlug(
  slug: string,
  access: PostAccessScope,
): boolean {
  return getPost("en", slug, access) !== null ||
    getPost("fr", slug, access) !== null;
}

export function getPost(
  locale: PostLocale,
  slug: string,
  access: PostAccessScope,
): PostDocument | null {
  const post = manifest.byLocaleAndSlug[locale].get(slug);
  return post && isAccessible(post, access) ? post : null;
}

export type PostLinkState = "available" | "scheduled" | "unavailable";

/**
 * Whether a link to another article can be followed right now.
 *
 * An article published today may name one that comes out next week, a series
 * hub for instance. Until then that address is a 404, so the link is shown as
 * text and becomes a link on the day the target goes live.
 */
export function getPostLinkState(
  locale: PostLocale,
  slug: string,
  access: PostAccessScope,
): PostLinkState {
  const post = manifest.byLocaleAndSlug[locale].get(slug);
  if (!post) {
    return "unavailable";
  }

  if (isAccessible(post, access)) {
    return "available";
  }

  const isWithinAccess =
    post.visibility === "public" || post.visibility === access;
  return !post.draft && isWithinAccess ? "scheduled" : "unavailable";
}

export function getPostSummaries(
  locale: PostLocale,
  access: PostAccessScope,
): PostSummary[] {
  return accessiblePosts(manifest.byLocale[locale], access).map(toSummary);
}

export function getThemeExclusivePostSummaries(
  locale: PostLocale,
  theme: Exclude<PostVisibility, "public">,
): PostSummary[] {
  return accessiblePosts(manifest.byLocale[locale], theme)
    .filter((post) => post.visibility === theme)
    .sort((a, b) => {
      const orderA = a.seriesOrder ?? Number.MAX_SAFE_INTEGER;
      const orderB = b.seriesOrder ?? Number.MAX_SAFE_INTEGER;
      if (orderA === orderB) {
        return b.publishedAt.localeCompare(a.publishedAt);
      }
      return orderA - orderB;
    })
    .map(toSummary);
}

export function getAvailableTags(
  locale: PostLocale,
  access: PostAccessScope,
): string[] {
  return collectPostTags(
    accessiblePosts(manifest.byLocale[locale], access),
    locale,
  );
}

export function getTopicPosts(
  locale: PostLocale,
  topicSlug: string,
  access: PostAccessScope,
): PostSummary[] {
  const topic = getTopic(topicSlug);
  if (!topic) {
    return [];
  }

  return accessiblePosts(manifest.byLocale[locale], access)
    .filter((post) => topic.tags.some((tag) => matchesPostTag(post.tags, tag)))
    .map(toSummary);
}

export function getSearchDocuments(
  locale: PostLocale,
  access: PostAccessScope,
): SearchDocument[] {
  return accessiblePosts(manifest.byLocale[locale], access).map((post) => ({
    slug: post.slug,
    locale: post.locale,
    title: post.title,
    subtitle: post.subtitle,
    summary: post.summary,
    tags: post.tags,
    searchableText: `${post.title} ${post.subtitle} ${post.summary} ${post.tags.join(" ")}`.toLowerCase(),
  }));
}

// Compare canonical tags: French articles mix "ia" and "ai", "securite" and
// "security", and would otherwise score lower than their English versions.
function overlapScore(a: string[], b: string[]): number {
  const bSet = new Set(canonicalPostTags(b));
  return canonicalPostTags(a).reduce(
    (score, tag) => score + (bSet.has(tag) ? 1 : 0),
    0,
  );
}

// A series sibling is the most relevant next read, even when it shares few
// tags: without this, newer posts that only share a broad tag win the tiebreak.
const SERIES_BONUS = 3;

function relatedScore(current: PostDocument, post: PostDocument): number {
  const sameSeries = current.seriesId !== undefined && post.seriesId === current.seriesId;
  return overlapScore(current.tags, post.tags) + (sameSeries ? SERIES_BONUS : 0);
}

export function getRelatedPosts(
  locale: PostLocale,
  slug: string,
  access: PostAccessScope,
  limit = 3,
): PostSummary[] {
  const current = getPost(locale, slug, access);
  if (!current) {
    return [];
  }

  const candidates = accessiblePosts(manifest.byLocale[locale], access)
    .filter((post) => post.slug !== slug)
    .map((post) => ({
      post,
      score: relatedScore(current, post),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => {
      if (a.score === b.score) {
        return b.post.publishedAt.localeCompare(a.post.publishedAt);
      }
      return b.score - a.score;
    })
    .slice(0, limit)
    .map((entry) => toSummary(entry.post));

  return candidates;
}

export function getAdjacentPosts(
  locale: PostLocale,
  slug: string,
  access: PostAccessScope,
): { previous: PostSummary | null; next: PostSummary | null } {
  const current = getPost(locale, slug, access);
  if (!current) {
    return { previous: null, next: null };
  }

  const posts = accessiblePosts(manifest.byLocale[locale], access)
    .filter((post) => post.visibility === current.visibility)
    .sort((a, b) => {
      if (current.visibility === "public") {
        return 0;
      }

      return (b.seriesOrder ?? 0) - (a.seriesOrder ?? 0);
    });
  const index = posts.findIndex((post) => post.slug === slug);

  if (index === -1) {
    return { previous: null, next: null };
  }

  // The list runs newest first. `Array.at(-1)` would wrap from the newest
  // post to the oldest, so the first entry has no "next" by design.
  const previousPost = posts[index + 1];
  const nextPost = index > 0 ? posts[index - 1] : undefined;
  const previous = previousPost ? toSummary(previousPost) : null;
  const next = nextPost ? toSummary(nextPost) : null;

  return { previous, next };
}

export function getPostLocales(
  slug: string,
  access: PostAccessScope,
): PostLocale[] {
  const locales: PostLocale[] = [];
  if (getPost("en", slug, access)) {
    locales.push("en");
  }
  if (getPost("fr", slug, access)) {
    locales.push("fr");
  }
  return locales;
}

export type {
  PostDocument,
  PostAccessScope,
  PostDiagramVisualId,
  PostFrontmatter,
  PostImageVisualId,
  PostLocale,
  PostSummary,
  PostVisibility,
  PostVisualId,
  SearchDocument,
} from "@core/posts/types";

export {
  isPostDiagramVisualId,
  postDiagramVisualIds,
  postImageVisualIds,
  postVisibilities,
  postVisualIds,
} from "@core/posts/types";

export { buildPostManifest };
export { postFrontmatterSchema } from "@core/posts/schema";
export { getTopic, topics } from "@core/posts/topics";
export {
  canonicalPostTag,
  collectPostTags,
  defaultDiscoveryFilters,
  filterPosts,
  getPostTagLabel,
  hasActiveDiscoveryFilters,
  matchesPostCategory,
  matchesPostTag,
  postCategories,
  readDiscoveryFilters,
  showsFeaturedPost,
  writeDiscoveryFilters,
} from "./discovery";
export type {
  PostCategory,
  PostDiscoveryFilters,
  PostSortOrder,
} from "./discovery";
export type { TopicDefinition } from "@core/posts/topics";
