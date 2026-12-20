import { Fragment, useEffect, useId, useMemo, useState } from "react";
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
  postCategories,
  readDiscoveryFilters,
  showsFeaturedPost,
  writeDiscoveryFilters,
  type PostDiscoveryFilters,
  type PostLocale,
} from "./content";
import { countPostsByCategory, getPostPrimaryTopic } from "./content/discovery";
import { usePostKeyboardNavigation } from "./hooks/usePostKeyboardNavigation";
import { useRevealOnTab } from "./hooks/useRevealOnTab";
import {
  formatPostDay,
  formatPostMonth,
  groupPostsByMonth,
  rankPostsByPublication,
} from "./postIndex";
import { PostCover, PostReadMore, PostRow, PostTagList } from "./PostEntry";
import { typesetDisplayText, typesetText } from "./typesetText";
import { useSearchDraft } from "./useSearchDraft";
import { ArrowIcon } from "../../shared/components/ArrowIcon";
import {
  ParallaxHero,
  type HeroPlate,
} from "../../shared/components/ParallaxHero";
import { PageMeta } from "../../shared/seo/PageMeta";
import { formatPostDate } from "../../shared/formatPostDate";
import { RocketLogbook } from "./RocketLogbook";
import { ThemeSwitchPlace } from "./ThemeSwitchPlace";

type PostListPageProps = {
  locale: PostLocale;
};

// The untouched list opens on the featured story, then a row of three cards.
const CARD_COUNT = 3;

function SearchIcon() {
  return (
    <svg
      className="post-control-icon"
      viewBox="0 0 20 20"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="8.6" cy="8.6" r="5.4" />
      <path d="M12.7 12.7 17 17" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg
      className="post-control-icon post-control-chevron"
      viewBox="0 0 20 20"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M5 8l5 5 5-5" />
    </svg>
  );
}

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
  const categoryCountId = useId();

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
  // Figures of the whole index, whatever the reader filters: the count beside
  // each category and the number of each post.
  const categoryCounts = useMemo(() => countPostsByCategory(posts), [posts]);
  const postNumbers = useMemo(() => rankPostsByPublication(posts), [posts]);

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

  // The field shows each key at once; the address, and the list with it,
  // follow as the router commits them.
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
  const showFeaturedPost = showsFeaturedPost(filters);

  // The page reads in this order, and `j` / `k` follow it: the featured
  // story, the cards, then the ledger month by month. A filtered or re-sorted
  // list is a ledger from its first entry.
  const leadPost = showFeaturedPost ? filteredPosts[0] : undefined;
  const cardPosts = showFeaturedPost
    ? filteredPosts.slice(1, 1 + CARD_COUNT)
    : [];
  const ledgerStart = showFeaturedPost
    ? Math.min(filteredPosts.length, 1 + CARD_COUNT)
    : 0;
  const ledgerGroups = useMemo(() => {
    let index = ledgerStart;
    return groupPostsByMonth(filteredPosts.slice(ledgerStart)).map((group) => ({
      month: group.key,
      entries: group.posts.map((post) => ({ post, index: index++ })),
    }));
  }, [filteredPosts, ledgerStart]);

  const { cardRefs } = usePostKeyboardNavigation({
    enabled: true,
    count: filteredPosts.length,
  });
  useRevealOnTab();
  const setCardRef = (index: number) => (element: HTMLAnchorElement | null) => {
    cardRefs.current[index] = element;
  };

  const categories = [
    { slug: null, title: t("ui.allCategories"), count: posts.length },
    ...postCategories.map((category) => ({
      slug: category.slug,
      title: category.title[locale],
      count: categoryCounts[category.slug],
    })),
  ];

  // Each scene is captioned like a plate; Light and Dark have a masthead.
  const plate: HeroPlate | undefined =
    themeMode === "mountain"
      ? {
          label: t("hero.plateTrail"),
          caption: t("hero.plateTrailCaption"),
          cue: t("hero.plateTrailCue"),
        }
      : themeMode === "rocket"
        ? {
            label: t("hero.plateSpace"),
            caption: t("hero.plateSpaceCaption"),
            cue: t("hero.plateSpaceCue"),
          }
        : undefined;

  const leadTopic = leadPost ? getPostPrimaryTopic(leadPost.tags) : null;
  const leadNumber = leadPost ? postNumbers.get(leadPost.slug) : undefined;

  return (
    <>
      <PageMeta
        title={t("header.title")}
        description={t("header.subtitle")}
        path={`/${locale}`}
        type="website"
      />
      <ThemeSwitchPlace themeMode={themeMode} />
      <ParallaxHero
        themeMode={themeMode}
        title={typesetText(t("header.title"), locale)}
        subtitle={t("header.subtitle")}
        standfirst={typesetDisplayText(t("header.standfirst"), locale)}
        plate={plate}
        signal={
          appliedTheme === "rocket" && rocketPosts.length > 0
            ? t("ui.rocketSignal", { count: rocketPosts.length })
            : undefined
        }
      />

      <main className="blog-content post-index" id="main-content" tabIndex={-1}>
        <RocketLogbook locale={locale} posts={rocketPosts} />
        <div className="container">
          <section
            className="post-controls"
            id={POST_LIST_ANCHOR}
            aria-label={t("ui.discovery")}
          >
            <h2 className="post-list-title visually-hidden">
              {t("ui.latestPosts")}
            </h2>
            <div className="post-bar">
              <div
                className="post-categories"
                role="group"
                aria-label={t("ui.browseCategories")}
              >
                {categories.map((category) => {
                  const countId = `${categoryCountId}-${category.slug ?? "all"}`;

                  return (
                    <Fragment key={category.slug ?? "all"}>
                      {/* The button is named by its category alone. The
                          figure is read after it, as its description. */}
                      <button
                        className="post-category"
                        type="button"
                        aria-pressed={filters.category === category.slug}
                        aria-describedby={countId}
                        onClick={() => selectCategory(category.slug)}
                      >
                        {category.title}
                        <span className="post-category-count" aria-hidden="true">
                          {category.count}
                        </span>
                      </button>
                      <span id={countId} hidden>
                        {t("ui.resultCount", { count: category.count })}
                      </span>
                    </Fragment>
                  );
                })}
              </div>
              <div className="post-tools">
                <label className="post-control-field post-control-search">
                  <SearchIcon />
                  <span className="visually-hidden">{t("ui.search")}</span>
                  <input
                    className="post-control-input"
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
                  {t("ui.filters")}
                  {/* Always there, hidden at 0 (home.css): the figure's room
                      is kept, so setting a filter moves nothing in the row. */}
                  <span
                    className="post-filter-count"
                    aria-hidden="true"
                    data-count={collapsedFilterCount}
                  >
                    {collapsedFilterCount}
                  </span>
                  <ChevronIcon />
                </button>

                <div
                  className={`post-filter-options${areFiltersOpen ? " open" : ""}`}
                  id={filterOptionsId}
                >
                  <label className="post-control-field post-control-tag">
                    <span className="visually-hidden">
                      {t("ui.filterByTag")}
                    </span>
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
                    <ChevronIcon />
                  </label>

                  <label className="post-control-field post-control-sort">
                    <span className="visually-hidden">{t("ui.sortBy")}</span>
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
                      <option value="newest">
                        {typesetText(t("ui.sortNewest"), locale)}
                      </option>
                      <option value="oldest">
                        {typesetText(t("ui.sortOldest"), locale)}
                      </option>
                    </select>
                    <ChevronIcon />
                  </label>
                </div>
              </div>
            </div>
            {/* Shown once the reader narrows the list; always there for
                assistive technology, which is told the count as it changes. */}
            <div
              className={`post-results${hasActiveFilters ? " post-results-active" : ""}`}
            >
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
          </section>

          <div className="post-list post-list-editorial" key="post-list">
            {filteredPosts.length === 0 ? (
              <div className="post-empty">
                <p>{typesetText(t("ui.noResults"), locale)}</p>
                <button
                  className="post-empty-reset"
                  type="button"
                  onClick={resetFilters}
                >
                  {t("ui.resetFilters")}
                </button>
              </div>
            ) : null}

            {leadPost ? (
              // An entry is a plain block and its title is the link: the
              // link's name is the title a reader sees, and the stylesheet
              // stretches that link over the whole entry.
              <div className="post-card post-card-featured">
                <PostCover locale={locale} post={leadPost} featured />
                <div className="post-card-body">
                  <p className="post-card-label meta-inline">
                    <span className="post-featured-label">
                      {t("ui.featuredPost")}
                    </span>
                    {leadNumber === undefined ? null : (
                      <span>{t("ui.postNumber", { number: leadNumber })}</span>
                    )}
                    {leadTopic ? <span>{leadTopic.title[locale]}</span> : null}
                  </p>
                  <h3>
                    <Link
                      className="post-card-title-link"
                      to={`/${locale}/posts/${leadPost.slug}`}
                      ref={setCardRef(0)}
                    >
                      {typesetText(leadPost.title, locale)}
                    </Link>
                  </h3>
                  <p className="post-subtitle">
                    {typesetText(leadPost.subtitle, locale)}
                  </p>
                  <p className="post-summary">
                    {typesetText(leadPost.summary, locale)}
                  </p>
                  <p className="meta meta-inline post-card-meta">
                    <span>
                      <time dateTime={leadPost.publishedAt}>
                        {formatPostDate(leadPost.publishedAt, locale)}
                      </time>
                    </span>
                    <span>
                      {t("ui.readTime", { count: leadPost.readTimeMinutes })}
                    </span>
                  </p>
                  <PostTagList tags={leadPost.tags} limit={4} />
                  <PostReadMore locale={locale} />
                </div>
              </div>
            ) : null}

            {cardPosts.length > 0 ? (
              <div className="post-trio">
                {cardPosts.map((post, offset) => {
                  const topic = getPostPrimaryTopic(post.tags);

                  return (
                    <div key={post.slug} className="post-card post-card-compact">
                      <PostCover locale={locale} post={post} />
                      <div className="post-card-body">
                        <p className="post-card-label meta-inline">
                          <span>
                            <time dateTime={post.publishedAt}>
                              {formatPostDay(post.publishedAt, locale)}
                            </time>
                          </span>
                          {topic ? <span>{topic.title[locale]}</span> : null}
                        </p>
                        <h3>
                          <Link
                            className="post-card-title-link"
                            to={`/${locale}/posts/${post.slug}`}
                            ref={setCardRef(1 + offset)}
                          >
                            {typesetText(post.title, locale)}
                          </Link>
                        </h3>
                        <p className="post-subtitle">
                          {typesetText(post.subtitle, locale)}
                        </p>
                        <div className="meta meta-inline post-card-meta">
                          <span>
                            {t("ui.readTime", { count: post.readTimeMinutes })}
                          </span>
                          <PostTagList tags={post.tags} limit={3} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {ledgerGroups.length > 0 ? (
              <div className="post-ledger">
                {ledgerGroups.map((group) => {
                  const monthId = `post-ledger-${group.month}`;

                  return (
                    <div
                      key={group.month}
                      className="post-ledger-group"
                      role="group"
                      aria-labelledby={monthId}
                    >
                      <p className="post-ledger-label" id={monthId}>
                        {formatPostMonth(group.month, locale)}
                      </p>
                      <div className="post-ledger-rows">
                        {group.entries.map(({ post, index }) => (
                          <PostRow
                            key={post.slug}
                            locale={locale}
                            post={post}
                            linkRef={setCardRef(index)}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {filteredPosts.length > 0 ? (
              <div className="post-list-end">
                <p className="post-list-count">
                  {t("ui.resultCount", { count: filteredPosts.length })}
                </p>
                <Link className="post-list-more" to={`/${locale}/topics`}>
                  <span className="post-list-more-text">
                    {t("ui.allTopics")}
                  </span>
                  <ArrowIcon />
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      </main>
    </>
  );
}
