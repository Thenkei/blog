import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useSearchParams } from "react-router-dom";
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
import {
  formatPublicationMonth,
  getFirstPublicationDate,
  reconcileSearchField,
  revealStripLabel,
  splitHomeEntries,
} from "./homeEntries";
import { LeadStory, PostCoverCard, PostIndexRow } from "./PostEntries";
import { ParallaxHero } from "../../shared/components/ParallaxHero";
import { typeset } from "../../shared/typeset";
import { PageMeta } from "../../shared/seo/PageMeta";
import { RocketLogbook } from "./RocketLogbook";

type PostListPageProps = {
  locale: PostLocale;
};

function SearchGlyph() {
  return (
    <svg
      className="post-field-glyph"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="7" cy="7" r="4.6" />
      <path d="m10.5 10.5 3.6 3.6" />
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
  // already sets one of them, so an applied filter is never hidden. The
  // badge on its button counts what the panel holds that narrows the list,
  // which is what "Reset filters" clears: the order filters nothing and a
  // reset keeps it, so it is not counted (a badge left at 1 after a reset
  // would point at a filter nothing on screen can clear).
  const collapsedFilterCount = filters.tag === null ? 0 : 1;
  const [areFiltersOpen, setAreFiltersOpen] = useState(
    filters.tag !== null || filters.sort === "oldest",
  );
  // The search field is left to the browser, so no letter typed is lost
  // while the URL, and the list with it, follow a transition behind; a query
  // set from elsewhere is written into it (reconcileSearchField).
  const searchInput = useRef<HTMLInputElement>(null);
  const pendingQueries = useRef<string[]>([]);
  useEffect(() => {
    const input = searchInput.current;
    if (!input) {
      return;
    }
    const field = reconcileSearchField(
      { text: input.value, pending: pendingQueries.current },
      filters.query,
    );
    pendingQueries.current = [...field.pending];
    if (input.value !== field.text) {
      input.value = field.text;
    }
  }, [filters.query]);
  const filterOptionsId = useId();
  const latestTitleId = useId();
  const indexTitleId = useId();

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
  const firstPublication = useMemo(
    () => getFirstPublicationDate(posts),
    [posts],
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
  // than leaving a combination that matches nothing. The strip notes that
  // the change came from one of its own labels (see the strip below).
  const categoryTapped = useRef(false);
  const selectCategory = (category: string | null) => {
    categoryTapped.current = category !== filters.category;
    updateFilters({ category, tag: null });
  };

  // Both reset buttons go once the filters are clear, and the focus they had
  // would fall to the page. It goes to "All posts", the control that now
  // shows the state the reader asked for. On a phone the categories scroll
  // sideways and "All posts" is the first of them: the strip comes back to
  // its start if it has to, the page moves only if the bar is out of view.
  const allPostsButton = useRef<HTMLButtonElement>(null);
  const focusAfterReset = useRef(false);
  const resetFilters = () => {
    focusAfterReset.current = true;
    updateFilters({ query: "", tag: null, category: null });
  };

  const filteredPosts = useMemo(
    () => filterPosts(posts, filters),
    [posts, filters],
  );
  const hasActiveFilters = hasActiveDiscoveryFilters(filters);

  // On a phone the categories scroll sideways (home.css), and the strip can
  // stop right between two labels: while more of them wait past its right
  // edge, it says so (data-more="end"), and the stylesheet shows the edge
  // (a fade and a chevron).
  // Read again when the strip scrolls, and when it or a label changes size
  // (a resize, the web font, another language).
  const categoriesStrip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = categoriesStrip.current;
    if (!strip) {
      return;
    }

    const update = () => {
      const more = strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 1;
      if ((strip.dataset.more === "end") !== more) {
        if (more) {
          strip.dataset.more = "end";
        } else {
          delete strip.dataset.more;
        }
      }
    };

    // The browser scrolls a focused label into the strip only when part of
    // it is outside; one under the edge stays there. The keyboard's label is
    // brought clear of the edge (the strip's scroll-padding). Not a tapped
    // one: moving the strip under the finger would take the tap elsewhere.
    const reveal = (event: FocusEvent) => {
      const label = event.target;
      if (
        label instanceof HTMLElement &&
        label !== strip &&
        strip.scrollWidth > strip.clientWidth &&
        label.matches(":focus-visible")
      ) {
        label.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    };

    // A category pressed from anywhere but the strip (a shared link, a
    // reload, Back from an article, the reset) would otherwise wait past the
    // edge, the strip starting at its beginning: the strip's own offset is
    // set so the pressed label shows clear of the edge, and the page does not
    // move. The label is held there while the labels settle (the web font, a
    // resize), until the reader scrolls the strip. A tapped label stays
    // where the finger left it.
    let held: number | null = null;
    const showPressed = () => {
      const label = strip.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (label && strip.scrollWidth > strip.clientWidth) {
        const style = getComputedStyle(strip);
        const box = strip.getBoundingClientRect();
        const labelBox = label.getBoundingClientRect();
        const labelStart =
          labelBox.left - box.left - strip.clientLeft + strip.scrollLeft;
        const target = Math.max(
          0,
          Math.min(
            revealStripLabel({
              scrollLeft: strip.scrollLeft,
              width: strip.clientWidth,
              paddingStart: parseFloat(style.scrollPaddingLeft) || 0,
              paddingEnd: parseFloat(style.scrollPaddingRight) || 0,
              labelStart,
              labelEnd: labelStart + labelBox.width,
            }),
            strip.scrollWidth - strip.clientWidth,
          ),
        );
        if (Math.abs(target - strip.scrollLeft) > 0.5) {
          strip.scrollLeft = target;
        }
      }
      held = strip.scrollLeft;
    };
    const onScroll = () => {
      if (held !== null && Math.abs(strip.scrollLeft - held) > 1) {
        held = null;
      }
      update();
    };
    const onResize = () => {
      if (held !== null) {
        showPressed();
      }
      update();
    };

    if (categoryTapped.current) {
      categoryTapped.current = false;
    } else {
      showPressed();
    }
    update();
    strip.addEventListener("scroll", onScroll, { passive: true });
    strip.addEventListener("focusin", reveal);
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(onResize);
    observer?.observe(strip);
    for (const label of strip.children) {
      observer?.observe(label);
    }

    return () => {
      strip.removeEventListener("scroll", onScroll);
      strip.removeEventListener("focusin", reveal);
      observer?.disconnect();
    };
  }, [locale, filters.category]);

  useEffect(() => {
    if (hasActiveFilters || !focusAfterReset.current) {
      return;
    }
    focusAfterReset.current = false;
    const focused = document.activeElement;
    const button = allPostsButton.current;
    if (button && (focused === null || focused === document.body)) {
      button.focus({ preventScroll: true });
      button.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [hasActiveFilters]);
  // The lead story stays above the controls whatever the filters, so they
  // never move; the list under them starts after it only in the default state.
  const entries = useMemo(
    () =>
      splitHomeEntries({
        posts,
        matches: filteredPosts,
        leadStandsFirst: showsFeaturedPost(filters),
      }),
    [posts, filteredPosts, filters],
  );

  // `j` / `k` follow the page from top to bottom: the Logbook (Space only),
  // the lead story, the cover cards, the index rows.
  const leadIndex = rocketPosts.length;
  const firstCardIndex = leadIndex + (entries.lead ? 1 : 0);
  const firstRowIndex = firstCardIndex + entries.cards.length;
  const { registerCard } = usePostKeyboardNavigation({
    enabled: true,
    count: firstRowIndex + entries.rows.length,
  });

  const isSceneHero = appliedTheme === "mountain" || appliedTheme === "rocket";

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
        title={typeset(t("header.title"))}
        subtitle={typeset(t("ui.heroTagline"))}
        intro={
          <>
            <p className="simple-hero-summary">
              {typeset(t("about.summary"))}
            </p>
            {firstPublication ? (
              <p className="simple-hero-count">
                {t("ui.mastheadCount", {
                  count: posts.length,
                  date: formatPublicationMonth(firstPublication, locale),
                })}
              </p>
            ) : null}
          </>
        }
        signal={
          appliedTheme === "rocket" && rocketPosts.length > 0
            ? t("ui.rocketSignal", { count: rocketPosts.length })
            : undefined
        }
      />

      <main
        className={`blog-content home-page${isSceneHero ? " home-page-after-scene" : ""}`}
        id="main-content"
        tabIndex={-1}
      >
        <RocketLogbook
          locale={locale}
          posts={rocketPosts}
          linkRef={(index, element) => registerCard(index)(element)}
        />

        {entries.lead ? (
          <div className="container home-lead">
            <LeadStory
              post={entries.lead}
              locale={locale}
              linkRef={registerCard(leadIndex)}
              // Under the masthead its picture is the largest paint of the
              // first screen; under a hero scene it is screens below.
              priority={!isSceneHero}
            />
          </div>
        ) : null}

        <section
          className="home-discovery"
          id={POST_LIST_ANCHOR}
          aria-labelledby={latestTitleId}
        >
          <div
            className={`container home-discovery-inner${entries.total === 0 ? " is-empty" : ""}`}
          >
            <div className="discovery-head">
              <h2 className="discovery-title" id={latestTitleId}>
                {t("ui.latestPosts")}
              </h2>
              <div className="post-results">
                <p className="post-result-count" role="status">
                  {t("ui.resultCount", { count: entries.total })}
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
              className="post-controls"
              role="group"
              aria-label={t("ui.discovery")}
            >
              <div
                ref={categoriesStrip}
                className="post-categories"
                role="group"
                aria-label={t("ui.browseCategories")}
              >
                <button
                  ref={allPostsButton}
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
                {/* On a phone, the strip's right edge while more categories
                    wait past it: a fade and a chevron (home.css). */}
                <span className="post-categories-edge" aria-hidden="true" />
              </div>

              <div className="post-filters">
                <label className="post-field post-field-search">
                  <SearchGlyph />
                  <span className="visually-hidden">{t("ui.search")}</span>
                  <input
                    className="post-control-input"
                    type="search"
                    enterKeyHint="search"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    ref={searchInput}
                    defaultValue={filters.query}
                    onChange={(event) => {
                      const { value } = event.target;
                      pendingQueries.current.push(value);
                      updateFilters({ query: value });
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
                  className={`post-filter-options${areFiltersOpen ? " is-open" : ""}`}
                  id={filterOptionsId}
                >
                  <label className="post-field post-field-select post-field-tag">
                    <span className="post-field-label">{t("ui.tagField")}</span>
                    <select
                      className="post-control-select"
                      aria-label={t("ui.filterByTag")}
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

                  <label className="post-field post-field-select post-field-sort">
                    <span className="post-field-label">{t("ui.sortField")}</span>
                    <select
                      className="post-control-select"
                      aria-label={t("ui.sortBy")}
                      value={filters.sort}
                      onChange={(event) => {
                        updateFilters({
                          sort:
                            event.target.value === "oldest" ? "oldest" : "newest",
                        });
                      }}
                    >
                      <option value="newest">{typeset(t("ui.sortNewest"))}</option>
                      <option value="oldest">{typeset(t("ui.sortOldest"))}</option>
                    </select>
                  </label>
                </div>
              </div>
            </div>

            {entries.total === 0 ? (
              <div className="post-empty">
                <p className="post-empty-text">
                  {typeset(t("ui.noResults"))}
                </p>
                <button
                  className="post-empty-reset"
                  type="button"
                  onClick={resetFilters}
                >
                  {t("ui.resetFilters")}
                </button>
              </div>
            ) : null}

            {entries.cards.length > 0 ? (
              <div className="post-grid">
                {entries.cards.map((post, index) => (
                  <PostCoverCard
                    key={post.slug}
                    post={post}
                    locale={locale}
                    linkRef={registerCard(firstCardIndex + index)}
                  />
                ))}
              </div>
            ) : null}
          </div>
        </section>

        {entries.rows.length > 0 ? (
          <section className="home-index" aria-labelledby={indexTitleId}>
            <div className="container">
              <div className="post-index-head">
                <h2 className="post-index-title" id={indexTitleId}>
                  {filters.sort === "oldest"
                    ? t("ui.laterPosts")
                    : t("ui.earlierPosts")}
                </h2>
                <p className="post-index-range">
                  {t("ui.indexRange", {
                    from: entries.firstRowPosition,
                    to: entries.total,
                    count: entries.total,
                  })}
                </p>
              </div>
              <div className="post-index-list">
                {entries.rows.map((post, index) => (
                  <PostIndexRow
                    key={post.slug}
                    post={post}
                    locale={locale}
                    linkRef={registerCard(firstRowIndex + index)}
                  />
                ))}
              </div>
            </div>
          </section>
        ) : null}
      </main>
    </>
  );
}
