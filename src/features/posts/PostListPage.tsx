import { lazy, Suspense, useEffect, useId, useMemo, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useTheme } from "../../app/providers/ThemeProvider";
import { useScrollArrival } from "../../app/useScrollManagement";
import { POST_LIST_ANCHOR } from "../../shared/routing";
import {
  collectPostTags,
  defaultDiscoveryFilters,
  filterPosts,
  getPostSummaries,
  getPostTagLabel,
  getThemeExclusivePostSummaries,
  hasActiveDiscoveryFilters,
  postCategories,
  readDiscoveryFilters,
  showsFeaturedPost,
  writeDiscoveryFilters,
  type PostDiscoveryFilters,
  type PostLocale,
} from "./content";
import { usePostKeyboardNavigation } from "./hooks/usePostKeyboardNavigation";
import { ParallaxHero } from "../../shared/components/ParallaxHero";
import { PageMeta } from "../../shared/seo/PageMeta";
import { formatPostDate } from "../../shared/formatPostDate";
import { getPostEditorialArt } from "../../shared/components/PostEditorialArt";
import { KeepPunctuation } from "../../shared/components/FrenchPunctuation";
import { RocketLogbook } from "./RocketLogbook";
import { EntryArt, PostIndexMonths } from "./PostIndexList";
import { IndexIcon } from "./IndexIcons";
import { useSearchDraft } from "./useSearchDraft";
import { observeEntryTitleOffset } from "./entryTitleOffset";
import {
  countPostsByCategory,
  firstPublication,
  formatPostMonth,
  splitLeadPost,
} from "./postIndex";

// The pencil sketch only exists beside the light and dark masthead.
const MastheadSketch = lazy(() =>
  import("./MastheadSketch").then((module) => ({
    default: module.MastheadSketch,
  })),
);

type PostListPageProps = {
  locale: PostLocale;
};

export function PostListPage({ locale }: PostListPageProps) {
  const { t } = useTranslation();
  const location = useLocation();
  const scrollArrival = useScrollArrival();
  const { appliedTheme, themeMode } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(
    () => readDiscoveryFilters(searchParams),
    [searchParams],
  );
  // Tag and sort sit in a collapsible panel on phones. Open it when the URL
  // already sets one of them, so an applied filter is never hidden.
  const collapsedFilterCount =
    (filters.tag === null ? 0 : 1) + (filters.sort === "oldest" ? 1 : 0);
  const [areFiltersOpen, setAreFiltersOpen] = useState(
    collapsedFilterCount > 0,
  );
  const filterOptionsId = useId();
  const leadHeadingId = useId();
  const indexHeadingId = useId();

  const posts = useMemo(() => getPostSummaries(locale, "public"), [locale]);
  const categoryCounts = useMemo(() => countPostsByCategory(posts), [posts]);
  const since = useMemo(() => firstPublication(posts), [posts]);
  // Only offer tags that exist in the selected category. The applied tag stays
  // listed even when a shared URL combines it with another category.
  const tags = useMemo(() => {
    const available = collectPostTags(
      filterPosts(posts, {
        ...defaultDiscoveryFilters,
        category: filters.category,
      }),
      locale,
    );
    return filters.tag === null || available.includes(filters.tag)
      ? available
      : [filters.tag, ...available];
  }, [posts, filters.category, filters.tag, locale]);
  const rocketPosts = useMemo(
    () =>
      appliedTheme === "rocket"
        ? getThemeExclusivePostSummaries(locale, "rocket")
        : [],
    [appliedTheme, locale],
  );

  useEffect(() => {
    if (appliedTheme === "rocket" && location.hash === "#rocket-logbook") {
      document.getElementById("rocket-logbook")?.scrollIntoView({
        block: "start",
      });
    }
  }, [appliedTheme, location.hash]);

  // A link that carries the list anchor (a tag in an article header) opens
  // the list itself, not the hero above it: in Trail and Space the hero is
  // several screens tall. Coming back through the history, reloading or
  // switching language returns the reader where they were instead, which the
  // scroll manager has just done when it reports "kept".
  useEffect(() => {
    if (
      location.hash === `#${POST_LIST_ANCHOR}` &&
      scrollArrival.current === "top"
    ) {
      document.getElementById(POST_LIST_ANCHOR)?.scrollIntoView({
        block: "start",
      });
    }
  }, [location.hash, location.key, scrollArrival]);

  const updateFilters = (patch: Partial<PostDiscoveryFilters>) => {
    setSearchParams(
      writeDiscoveryFilters(searchParams, { ...filters, ...patch }),
      { replace: true },
    );
  };

  // A tag is picked inside a category, so changing category clears it rather
  // than leaving a combination that matches nothing.
  const selectCategory = (category: string | null) => {
    updateFilters({ category, tag: null });
  };

  // The field shows what the reader types at once; the address follows.
  const search = useSearchDraft(filters.query, (query) => {
    updateFilters({ query });
  });

  const resetFilters = () => {
    search.clear();
    updateFilters({ query: "", tag: null, category: null });
  };

  const filteredPosts = useMemo(
    () => filterPosts(posts, filters),
    [posts, filters],
  );
  const hasActiveFilters = hasActiveDiscoveryFilters(filters);
  // The lead story stays above the controls whatever the filters: the index
  // below leaves it out only while the list is untouched.
  const { lead, entries } = useMemo(
    () => splitLeadPost(posts, filteredPosts, showsFeaturedPost(filters)),
    [posts, filteredPosts, filters],
  );
  const leadCaption = lead ? getPostEditorialArt(lead.slug)?.alt[locale] : null;

  // `j` / `k` follow the page from top to bottom: the Logbook (Space only),
  // the lead story, then the index.
  const leadIndex = rocketPosts.length;
  const firstEntryIndex = leadIndex + (lead ? 1 : 0);
  const { registerCard } = usePostKeyboardNavigation({
    enabled: true,
    count: firstEntryIndex + entries.length,
  });

  const plainTheme = themeMode !== "mountain" && themeMode !== "rocket";

  return (
    <>
      <PageMeta
        title={t("header.title")}
        description={t("header.subtitle")}
        path={`/${locale}`}
        type="website"
      />
      <ParallaxHero
        themeMode={themeMode}
        // Set in display type, the name takes a typographic apostrophe, as
        // in the header; the document title keeps the string as written.
        title={t("header.title").replaceAll("'", "\u2019")}
        subtitle={t("home.tagline")}
        kicker={t("home.kicker")}
        cue={
          themeMode === "mountain"
            ? t("home.cueTrail")
            : themeMode === "rocket"
              ? t("home.cueSpace")
              : undefined
        }
        note={
          since
            ? t("home.mastheadNote", {
                count: posts.length,
                date: formatPostMonth(since, locale),
              })
            : undefined
        }
        bio={t("about.summary")}
        figure={
          plainTheme ? (
            <figure className="masthead-sketch">
              <div className="masthead-sketch-frame">
                <div className="masthead-sketch-paper">
                  <Suspense fallback={null}>
                    <MastheadSketch label={t("home.sketchLabel")} />
                  </Suspense>
                </div>
              </div>
              <figcaption className="masthead-sketch-caption">
                {t("home.sketchCaption")}
              </figcaption>
            </figure>
          ) : undefined
        }
        signal={
          appliedTheme === "rocket" && rocketPosts.length > 0
            ? t("ui.rocketSignal", { count: rocketPosts.length })
            : undefined
        }
      />

      <main className="blog-content home-page" id="main-content" tabIndex={-1}>
        <div className="container">
          <RocketLogbook
            locale={locale}
            posts={rocketPosts}
            firstIndex={0}
            registerEntry={registerCard}
          />

          {lead ? (
            <section
              className="home-section home-lead"
              id="latest"
              aria-labelledby={leadHeadingId}
            >
              {/* The whole spread is the card: its title link is stretched
                  over the margin, the text and the plate. The card measures
                  how far its title stands below its top (the plate comes
                  first in a column), for the focus scroll. */}
              <div
                className="post-card post-card-featured home-lead-card home-section-spread spread"
                ref={observeEntryTitleOffset}
              >
                <div className="home-section-margin home-lead-margin">
                  <h2 className="label" id={leadHeadingId}>
                    {t("ui.featuredPost")}
                  </h2>
                  <p className="home-lead-facts">
                    <time dateTime={lead.publishedAt}>
                      {formatPostDate(lead.publishedAt, locale)}
                    </time>
                    <span className="home-lead-time">
                      {t("ui.readTime", { count: lead.readTimeMinutes })}
                    </span>
                  </p>
                  <ul className="home-lead-tags" aria-label={t("ui.tags")}>
                    {lead.tags.slice(0, 4).map((tag) => (
                      <li key={tag}>{getPostTagLabel(tag, locale)}</li>
                    ))}
                  </ul>
                </div>
                <div className="post-card-body home-lead-body">
                  <div className="home-lead-text">
                    <h3 className="home-lead-title">
                      <Link
                        className="post-card-title-link"
                        to={`/${locale}/posts/${lead.slug}`}
                        ref={(element) => {
                          registerCard(leadIndex, element);
                        }}
                      >
                        <KeepPunctuation>{lead.title}</KeepPunctuation>
                      </Link>
                    </h3>
                    <p className="home-lead-subtitle">
                      <KeepPunctuation>{lead.subtitle}</KeepPunctuation>
                    </p>
                    <p className="home-lead-summary">{lead.summary}</p>
                    <span className="home-more" aria-hidden="true">
                      <span className="home-more-words">{t("ui.readPost")}</span>
                      <IndexIcon name="arrow-right" />
                    </span>
                  </div>
                  <figure className="home-lead-plate">
                    <div className="post-plate">
                      <EntryArt locale={locale} post={lead} size="featured" />
                    </div>
                    {leadCaption ? (
                      <figcaption className="plate-caption">
                        <b>{t("home.plate")}</b>{" "}
                        <KeepPunctuation>{leadCaption}</KeepPunctuation>
                      </figcaption>
                    ) : null}
                  </figure>
                </div>
              </div>
            </section>
          ) : null}

          <section
            className="home-section home-index"
            id={POST_LIST_ANCHOR}
            aria-labelledby={indexHeadingId}
          >
            <div className="home-section-spread home-index-head spread">
              <div className="home-section-margin home-index-margin">
                <h2 className="label" id={indexHeadingId}>
                  {t("home.index")}
                </h2>
                {/* The count and the reset keep their place whether a
                    filter is on or not, so nothing below them moves. */}
                <div className="home-index-state">
                  {/* The order is a span of its own: the margin sets it on
                      its own line, under the count. */}
                  <p className="home-index-count" role="status">
                    <Trans
                      t={t}
                      i18nKey={
                        filters.sort === "oldest"
                          ? "home.countOldest"
                          : "home.countNewest"
                      }
                      count={filteredPosts.length}
                      components={{ order: <span className="home-index-order" /> }}
                    />
                  </p>
                  {hasActiveFilters ? (
                    <button
                      className="home-reset"
                      type="button"
                      onClick={resetFilters}
                    >
                      {t("ui.resetFilters")}
                    </button>
                  ) : null}
                </div>
              </div>

              <div
                className="home-controls"
                role="search"
                aria-label={t("ui.discovery")}
              >
                <div
                  className="post-categories"
                  role="group"
                  aria-label={t("ui.browseCategories")}
                >
                  <button
                    className="post-category"
                    type="button"
                    aria-pressed={filters.category === null}
                    onClick={() => selectCategory(null)}
                  >
                    <span className="post-category-name" data-name={t("ui.allCategories")}>
                      {t("ui.allCategories")}
                    </span>
                    <span className="post-category-count" aria-hidden="true">
                      {categoryCounts.all}
                    </span>
                  </button>
                  {postCategories.map((category) => (
                    <button
                      key={category.slug}
                      className="post-category"
                      type="button"
                      aria-pressed={filters.category === category.slug}
                      onClick={() => selectCategory(category.slug)}
                    >
                      <span
                        className="post-category-name"
                        data-name={category.title[locale]}
                      >
                        {category.title[locale]}
                      </span>
                      <span className="post-category-count" aria-hidden="true">
                        {categoryCounts.bySlug[category.slug]}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="post-filters">
                  <label className="post-field post-field-search">
                    <span className="visually-hidden">{t("ui.search")}</span>
                    <IndexIcon name="search" className="post-field-icon" />
                    <input
                      className="post-field-control"
                      type="search"
                      enterKeyHint="search"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={search.value}
                      onChange={(event) => {
                        search.change(event.target.value);
                      }}
                      placeholder={t("ui.searchPlaceholder")}
                    />
                  </label>
                  <button
                    className="post-filter-toggle"
                    type="button"
                    aria-expanded={areFiltersOpen}
                    aria-controls={filterOptionsId}
                    onClick={() => setAreFiltersOpen((open) => !open)}
                  >
                    <IndexIcon name="sliders" />
                    <span className="post-filter-toggle-label">{t("ui.filters")}</span>
                    {collapsedFilterCount > 0 ? (
                      <span className="post-filter-count" aria-hidden="true">
                        {collapsedFilterCount}
                      </span>
                    ) : null}
                  </button>

                  <div
                    className="post-filter-options"
                    id={filterOptionsId}
                    data-open={areFiltersOpen ? "true" : "false"}
                  >
                    <label className="post-field post-field-select">
                      <span className="post-field-label">
                        {t("ui.filterByTag")}
                      </span>
                      <select
                        className="post-field-control"
                        value={filters.tag ?? "all"}
                        onChange={(event) => {
                          const { value } = event.target;
                          updateFilters({ tag: value === "all" ? null : value });
                        }}
                      >
                        <option value="all">{t("ui.allTags")}</option>
                        {tags.map((tag) => (
                          <option key={tag} value={tag}>
                            {getPostTagLabel(tag, locale)}
                          </option>
                        ))}
                      </select>
                      <IndexIcon name="chevron-down" className="post-field-icon" />
                    </label>

                    <label className="post-field post-field-select">
                      <span className="post-field-label">{t("ui.sortBy")}</span>
                      <select
                        className="post-field-control"
                        value={filters.sort}
                        onChange={(event) => {
                          updateFilters({
                            sort:
                              event.target.value === "oldest"
                                ? "oldest"
                                : "newest",
                          });
                        }}
                      >
                        <option value="newest">{t("ui.sortNewest")}</option>
                        <option value="oldest">{t("ui.sortOldest")}</option>
                      </select>
                      <IndexIcon name="chevron-down" className="post-field-icon" />
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <div className="home-index-results">
              {entries.length === 0 ? (
                <div className="post-empty spread">
                  <div className="home-section-margin" />
                  <div className="post-empty-body">
                    <p className="post-empty-text">{t("ui.noResults")}</p>
                    <button
                      className="post-empty-reset"
                      type="button"
                      onClick={resetFilters}
                    >
                      {t("ui.resetFilters")}
                    </button>
                  </div>
                </div>
              ) : (
                <PostIndexMonths
                  locale={locale}
                  posts={entries}
                  firstIndex={firstEntryIndex}
                  registerEntry={registerCard}
                />
              )}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
