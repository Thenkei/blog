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
      expect(source.getAttribute("sizes")).toContain("564px");
      expect(source).not.toHaveAttribute("media");
    }
    expect(screen.getByRole("img", { name: /trail runner/i })).toHaveAttribute(
      "loading",
      "lazy",
    );

    rerender(<PostEditorialArt locale="fr" slug="coros-apex-4" variant="header" />);
    expect(screen.getByRole("img", { name: /coureur de trail/i })).toHaveAttribute(
      "loading",
      "eager",
    );
  });

  it("loads the lead story's picture first, like the header's, and the other cards lazily", () => {
    const { rerender } = render(
      <PostEditorialArt locale="en" slug="coros-apex-4" variant="card" featured priority />,
    );

    // Under the light and dark masthead, the lead story's picture is the
    // largest paint of the home page.
    const featured = screen.getByRole("img", { name: /trail runner/i });
    expect(featured).toHaveAttribute("loading", "eager");
    expect(featured).toHaveAttribute("fetchpriority", "high");

    // Under a hero scene it is screens below the fold: lazy, as the cards.
    rerender(<PostEditorialArt locale="en" slug="coros-apex-4" variant="card" featured />);
    const belowScene = screen.getByRole("img", { name: /trail runner/i });
    expect(belowScene).toHaveAttribute("loading", "lazy");
    expect(belowScene).toHaveAttribute("fetchpriority", "auto");

    rerender(<PostEditorialArt locale="en" slug="coros-apex-4" variant="card" />);
    const card = screen.getByRole("img", { name: /trail runner/i });
    expect(card).toHaveAttribute("loading", "lazy");
    expect(card).toHaveAttribute("fetchpriority", "auto");
  });

  it.each([
    // Columns 1 to 6 of the page grid at 1440px.
    ["next", "584px"],
    // A third of the page grid at 1440px.
    ["related", "379px"],
    // Columns 1 to 3 of the page grid at 1440px.
    ["related-row", "276px"],
  ] as const)(
    "states the rendered width of the %s cover at the end of an article, decorative and lazy",
    (variant, widest) => {
      const { container } = render(
        <PostEditorialArt locale="en" slug="coros-apex-4" variant={variant} decorative />,
      );

      for (const source of Array.from(container.querySelectorAll("source"))) {
        expect(source.getAttribute("srcset")).toMatch(/960w, .+ 1600w$/);
        expect(source.getAttribute("sizes")).toMatch(new RegExp(`, ${widest}$`));
      }
      // The title beside it says it all; the end of the article loads last.
      const img = container.querySelector("img");
      expect(img).toHaveAttribute("alt", "");
      expect(img).toHaveAttribute("loading", "lazy");
      expect(img).toHaveAttribute("fetchpriority", "auto");
      // Phones set the related covers as 104px squares beside the title.
      if (variant !== "next") {
        expect(container.querySelector("source")?.getAttribute("sizes")).toMatch(
          /^\(max-width: 640px\) 104px, /,
        );
      }
    },
  );

  it("renders nothing for posts without editorial artwork", () => {
    const { container } = render(
      <PostEditorialArt locale="en" slug="not-a-real-post" variant="card" />,
    );

    expect(container).toBeEmptyDOMElement();
    expect(hasPostEditorialArt("not-a-real-post")).toBe(false);
  });
});
