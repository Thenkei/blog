import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  getPostEditorialArt,
  hasPostEditorialArt,
  PostEditorialArt,
} from "../../src/shared/components/PostEditorialArt";
import { postImageVisualIds } from "../../src/features/posts/content";

const editorialSlugs = [
  "monads-typed-errors-rockfi",
  "blog-design-variants",
  "a-week-of-browser-games",
  "accepting-being-a-nerd-2026",
  "video-factory-remotion-agents",
  "websockets-games-to-30000-connections",
  "webkit-svg-filters-hero-performance",
  "locked-not-hidden-permissions",
  "dbt-ci-affected-models",
  "stacked-prs-29-to-11",
  "compacting-long-agent-conversations",
  "weasyprint-latex-reasyprint-benchmarks",
  "software-factory-loops",
  "short-films-series",
  "short-film-redis-memory",
  "short-film-ci-lunch-break",
  "short-film-postgresql-nulls",
  "nexus-in-two-days",
  "agent-battle-2026",
  "frontier-model-race-2026",
  "ai-force-multiplier",
  "ai-is-not-immaterial",
  "ai-human-judgment-rockfi",
  "architecture-sse-agent-communication",
  "backend-to-data-engineer-rockfi",
  "better-handoffs-ai-engineering",
  "context-engineering-beyond-prompt-engineering",
  "coros-apex-4",
  "data-platform-ingestion-drift",
  "data-platform-reverse-etl-freshness",
  "data-platform-tests-as-contracts",
  "data-platform-terraform-access-and-flows",
  "data-platform-retrospective",
  "engineer-life-late-2026",
  "engineering-2026-ai-redefined-our-job",
  "engineering-documents-age-poorly",
  "forest-admin-activity-logs-elasticsearch",
  "heavencraft-first-systems",
  "idempotency-debounce-jobify-bullmq",
  "internal-tools-are-a-product",
  "internal-tools-built-with-agents",
  "internal-tools-consistency-by-default",
  "internal-tools-core-engine",
  "internal-tools-governance-by-construction",
  "internal-tools-query-language",
  "internal-tools-still-believe",
  "jobify-workers-queues-nestjs",
  "jokarikara-first-ai-project",
  "joining-rockfi",
  "nodejs-stream-backpressure-history-export",
  "polymagine-industry-4-eyewear-2017",
  "postgresql-unique-nulls",
  "rebuilding-cloud-experience-forest-admin",
  "redis-memory-exhaustion-post-mortem",
  "scaling-ci-github-actions-forest-admin",
  "scim-user-provisioning-forest-admin",
  "security-authentication-idp-openid-connect",
  "self-service-analytics-that-doesnt-lie",
  "spacex-engineering-ambivalence",
  "stars-volcanoes-childhood-curiosity",
  "the-onboarding-matrix-forest-admin",
  "trail-saint-jacques-100k-2026",
  "unknown-unknowns-software-architecture",
] as const;

describe("PostEditorialArt", () => {
  it.each(editorialSlugs)("registers %s with localized alt text", (slug) => {
    const art = getPostEditorialArt(slug);

    expect(art).not.toBeNull();
    expect(art?.alt.en).toMatch(/.+/);
    expect(art?.alt.fr).toMatch(/.+/);
    expect(hasPostEditorialArt(slug)).toBe(true);
  });

  it.each(postImageVisualIds)("renders %s as image-backed artwork", (slug) => {
    const { container } = render(
      <PostEditorialArt locale="en" slug={slug} variant="header" />,
    );

    expect(container.querySelector(`[data-editorial-art='${slug}']`)).toBeTruthy();
    expect(container.querySelector("img")).toHaveAttribute("alt");
  });

  it("hides card artwork from assistive technology when it only illustrates the title", () => {
    const { container } = render(
      <PostEditorialArt locale="en" slug="coros-apex-4" variant="card" decorative />,
    );

    // An empty alt, not a missing one: the image is skipped instead of being
    // announced by its file name.
    expect(container.querySelector("img")).toHaveAttribute("alt", "");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("renders responsive sources for cards and headers", () => {
    const { container, rerender } = render(
      <PostEditorialArt locale="en" slug="coros-apex-4" variant="card" />,
    );

    expect(container.querySelector("[data-editorial-art='coros-apex-4']")).toBeTruthy();
    // One source per format; each offers both widths and states how wide the
    // picture is drawn, so a card never downloads the large file by default.
    const sources = Array.from(container.querySelectorAll("source"));
    expect(sources.map((source) => source.getAttribute("type"))).toEqual([
      "image/avif",
      "image/webp",
    ]);
    for (const source of sources) {
      expect(source.getAttribute("srcset")).toMatch(/960w, .+ 1600w$/);
      // The index thumbnail: 134px of picture inside its mat, 88px on phones.
      expect(source.getAttribute("sizes")).toBe("(max-width: 760px) 88px, 134px");
      expect(source).not.toHaveAttribute("media");
    }
    expect(screen.getByRole("img", { name: /trail runner/i })).toHaveAttribute(
      "loading",
      "lazy",
    );

    // The lead story's plate: 428px of picture beside the text on wide
    // screens, narrower plates down to 1021px, the main column under them,
    // the page width less the gutters and the mat on phones.
    rerender(
      <PostEditorialArt locale="en" slug="coros-apex-4" variant="card" placement="featured" />,
    );
    const featuredSources = Array.from(container.querySelectorAll("source"));
    expect(featuredSources).toHaveLength(2);
    for (const source of featuredSources) {
      expect(source.getAttribute("sizes")).toBe(
        "(max-width: 760px) calc(100vw - 52px), (max-width: 1020px) calc(100vw - 308px), (max-width: 1099px) 308px, (max-width: 1180px) 348px, 428px",
      );
      expect(source.getAttribute("srcset")).toMatch(/960w, .+ 1600w$/);
    }

    // A Logbook plate: three across the column from 1136px up (268px at the
    // full page), then a row whose plate takes 38% of the column, the whole
    // column under 480px.
    rerender(
      <PostEditorialArt locale="en" slug="coros-apex-4" variant="card" placement="logbook" />,
    );
    const logbookSources = Array.from(container.querySelectorAll("source"));
    expect(logbookSources).toHaveLength(2);
    for (const source of logbookSources) {
      expect(source.getAttribute("sizes")).toBe(
        "(max-width: 479px) calc(100vw - 52px), (max-width: 760px) calc(38vw - 27px), (max-width: 1135px) calc(38vw - 124px), (max-width: 1199px) calc(33.33vw - 132px), 268px",
      );
      expect(source.getAttribute("srcset")).toMatch(/960w, .+ 1600w$/);
    }

    // The next recommended entry at the end of an article: a 300px plate
    // beside its text, two fifths of the text column below 1181px.
    rerender(
      <PostEditorialArt locale="en" slug="coros-apex-4" variant="card" placement="next" />,
    );
    const nextSources = Array.from(container.querySelectorAll("source"));
    expect(nextSources).toHaveLength(2);
    for (const source of nextSources) {
      expect(source.getAttribute("sizes")).toBe(
        "(max-width: 760px) calc(100vw - 52px), (max-width: 943px) calc(40vw - 143px), (max-width: 1180px) 234px, 288px",
      );
      expect(source.getAttribute("srcset")).toMatch(/960w, .+ 1600w$/);
    }

    rerender(<PostEditorialArt locale="fr" slug="coros-apex-4" variant="header" />);
    expect(screen.getByRole("img", { name: /coureur de trail/i })).toHaveAttribute(
      "loading",
      "eager",
    );
  });

  it("renders nothing for posts without editorial artwork", () => {
    const { container } = render(
      <PostEditorialArt locale="en" slug="not-a-real-post" variant="card" />,
    );

    expect(container).toBeEmptyDOMElement();
    expect(hasPostEditorialArt("not-a-real-post")).toBe(false);
  });
});
