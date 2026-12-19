import { useEffect, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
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
  isPostDiagramVisualId,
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
import { LazyPostVisual as PostVisual } from "../../shared/components/LazyPostVisual";
import {
  PostEditorialArt,
  hasPostEditorialArt,
} from "../../shared/components/PostEditorialArt";
import { RocketLogbook } from "./RocketLogbook";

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
  // Tag and sort sit in a collapsible panel on mobile. Open it when the URL
  // already sets one of them, so an applied filter is never hidden.
  const collapsedFilterCount =
    (filters.tag === null ? 0 : 1) + (filters.sort === "oldest" ? 1 : 0);
  const [areFiltersOpen, setAreFiltersOpen] = useState(
    collapsedFilterCount > 0,
  );
  const filterOptionsId = useId();

  const posts = useMemo(() => getPostSummaries(locale, "public"), [locale]);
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

  const resetFilters = () => {
    updateFilters({ query: "", tag: null, category: null });
  };

  const filteredPosts = useMemo(
    () => filterPosts(posts, filters),
    [posts, filters],
  );
  const hasActiveFilters = hasActiveDiscoveryFilters(filters);
  const showFeaturedPost = showsFeaturedPost(filters);

  const { cardRefs } = usePostKeyboardNavigation({
    enabled: true,
    count: filteredPosts.length,
  });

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
        title={t("header.title")}
        subtitle={t("header.subtitle")}
        signal={
          appliedTheme === "rocket" && rocketPosts.length > 0
            ? t("ui.rocketSignal", { count: rocketPosts.length })
            : undefined
        }
      />

      <main className="blog-content" id="main-content" tabIndex={-1}>
        <div className="container">
          <RocketLogbook locale={locale} posts={rocketPosts} />
          <section
            className="post-controls"
            id={POST_LIST_ANCHOR}
            aria-label={t("ui.discovery")}
          >
            <div className="post-controls-header">
              <h2 className="post-list-title">{t("ui.latestPosts")}</h2>
              <div className="post-results">
                <p className="post-result-count" role="status">
                  {t("ui.resultCount", { count: filteredPosts.length })}
                </p>
                {hasActiveFilters ? (
                  <button
                    className="post-reset-filters"
                    type="button"
                    onClick={resetFilters}
                  >
                    {t("ui.resetFilters")}
                  </button>
                ) : null}
              </div>
            </div>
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
                {t("ui.allCategories")}
              </button>
              {postCategories.map((category) => (
                <button
                  key={category.slug}
                  className="post-category"
                  type="button"
                  aria-pressed={filters.category === category.slug}
                  onClick={() => selectCategory(category.slug)}
                >
                  {category.title[locale]}
                </button>
              ))}
            </div>
            <div className="post-controls-grid">
              <label className="post-control-field post-control-search">
                <span>{t("ui.search")}</span>
                <input
                  className="post-control-input"
                  type="search"
                  enterKeyHint="search"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={filters.query}
                  onChange={(event) => {
                    updateFilters({ query: event.target.value });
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
                {t("ui.filters")}
                {collapsedFilterCount > 0 ? (
                  <span className="post-filter-count" aria-hidden="true">
                    {collapsedFilterCount}
                  </span>
                ) : null}
              </button>

              <div
                className={`post-filter-options ${areFiltersOpen ? "open" : ""}`}
                id={filterOptionsId}
              >
                <label className="post-control-field">
                  <span>{t("ui.filterByTag")}</span>
                  <select
                    className="post-control-select"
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
                </label>

                <label className="post-control-field">
                  <span>{t("ui.sortBy")}</span>
                  <select
                    className="post-control-select"
                    value={filters.sort}
                    onChange={(event) => {
                      updateFilters({
                        sort:
                          event.target.value === "oldest" ? "oldest" : "newest",
                      });
                    }}
                  >
                    <option value="newest">{t("ui.sortNewest")}</option>
                    <option value="oldest">{t("ui.sortOldest")}</option>
                  </select>
                </label>
              </div>
            </div>
          </section>

          <div className="post-list post-list-editorial" key="post-list">
            {filteredPosts.length === 0 ? (
              <div className="post-empty">
                <p>{t("ui.noResults")}</p>
                <button
                  className="post-empty-reset"
                  type="button"
                  onClick={resetFilters}
                >
                  {t("ui.resetFilters")}
                </button>
              </div>
            ) : null}
            {filteredPosts.map((post, index) => {
              const visibleTags = post.tags.slice(0, 3);
              const hiddenTagCount = post.tags.length - visibleTags.length;
              const isFeatured = showFeaturedPost && index === 0;

              return (
                // The card is a plain block and its title is the link: the
                // link's name is the title a reader sees, and the stylesheet
                // stretches that link over the whole card.
                <div
                  key={post.slug}
                  className={`post-card ${isFeatured ? "post-card-featured" : "post-card-compact"}`}
                >
                  {hasPostEditorialArt(post.slug) ? (
                    <PostEditorialArt
                      locale={locale}
                      slug={post.slug}
                      variant="card"
                      featured={isFeatured}
                      decorative
                    />
                  ) : (
                    <PostVisual
                      locale={locale}
                      slug={post.slug}
                      variant="card"
                      visualId={
                        isPostDiagramVisualId(post.visualId)
                          ? post.visualId
                          : undefined
                      }
                    />
                  )}
                  <div className="post-card-body">
                    {isFeatured ? <span className="post-featured-label">{t("ui.featuredPost")}</span> : null}
                    <div className="meta meta-inline">
                      <span>{formatPostDate(post.publishedAt, locale)}</span>
                      <span>
                        {t("ui.readTime", { count: post.readTimeMinutes })}
                      </span>
                    </div>
                    <h3>
                      <Link
                        className="post-card-title-link"
                        to={`/${locale}/posts/${post.slug}`}
                        ref={(element) => {
                          cardRefs.current[index] = element;
                        }}
                      >
                        {post.title}
                      </Link>
                    </h3>
                    <p className="post-subtitle">{post.subtitle}</p>
                    <ul className="post-tag-list" aria-label={t("ui.tags")}>
                      {visibleTags.map((tag) => (
                        <li key={tag} className="post-tag-item">
                          {tag}
                        </li>
                      ))}
                      {hiddenTagCount > 0 ? (
                        <li
                          className="post-tag-item post-tag-more"
                          aria-label={t("ui.moreTags", { count: hiddenTagCount })}
                        >
                          +{hiddenTagCount}
                        </li>
                      ) : null}
                    </ul>
                    <span className="post-card-link" aria-hidden="true">
                      {t("ui.readPost")} →
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </>
  );
}
