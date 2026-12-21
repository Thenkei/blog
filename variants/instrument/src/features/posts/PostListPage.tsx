import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { Trans, useTranslation } from "react-i18next";
import {
  NavigationType,
  useLocation,
  useNavigationType,
  useSearchParams,
} from "react-router-dom";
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
import { countPostsByCategory } from "./content/discovery";
import { usePostKeyboardNavigation } from "./hooks/usePostKeyboardNavigation";
import { ParallaxHero } from "../../shared/components/ParallaxHero";
import { PageMeta } from "../../shared/seo/PageMeta";
import { ChevronDownIcon, SearchIcon } from "./PostIcons";
import { PostIndexEntry, PostIndexHead } from "./PostIndexEntry";
import { PostLeadStory } from "./PostLeadStory";
import { formatPublicationYears, getMastheadFigures } from "./postIndex";
import { RocketLogbook } from "./RocketLogbook";

type PostListPageProps = {
  locale: PostLocale;
};

// Marks the changes of address made by the discovery controls themselves.
const CONTROLS_STATE = { postDiscoveryControls: true };

function isControlsNavigation(state: unknown): boolean {
  return (
    typeof state === "object" &&
    state !== null &&
    (state as { postDiscoveryControls?: unknown }).postDiscoveryControls ===
      true
  );
}

export function PostListPage({ locale }: PostListPageProps) {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const scrollArrival = useScrollArrival();
  const { appliedTheme, themeMode } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(
    () => readDiscoveryFilters(searchParams),
    [searchParams],
  );
  // The controls keep their own state. The router applies a change of
  // address in a transition, which a busy page (the Space scene) can hold
  // back for a moment: controls that showed the address would show the old
  // value meanwhile, the field would drop the keys typed in that time, and a
  // second change made before the first had landed would start from the old
  // address and undo it. The address, the list and the count follow the
  // controls; a change of address made anywhere else (a link, the history)
  // replaces their state. An entry of the history keeps the mark of the
  // controls that wrote it, so a step back or forward to it is not theirs:
  // there the address wins too.
  const navigationType = useNavigationType();
  const [controls, setControls] = useState(filters);
  // Tag and sort sit in a collapsible panel on phones. Open it when the
  // address sets one of them, on arrival or later, so an applied filter is
  // never hidden.
  const [areFiltersOpen, setAreFiltersOpen] = useState(
    filters.tag !== null || filters.sort === "oldest",
  );
  const [controlsLocation, setControlsLocation] = useState(location.key);
  if (controlsLocation !== location.key) {
    setControlsLocation(location.key);
    if (
      navigationType === NavigationType.Pop ||
      !isControlsNavigation(location.state)
    ) {
      setControls(filters);
      if (filters.tag !== null || filters.sort === "oldest") {
        setAreFiltersOpen(true);
      }
    }
  }
  // The latest state, for a change that comes before React has rendered the
  // one made just before it.
  const latestControlsRef = useRef(controls);
  useLayoutEffect(() => {
    latestControlsRef.current = controls;
  }, [controls]);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const allPostsRef = useRef<HTMLButtonElement>(null);
  // How many filters the collapsed panel holds, shown on its button.
  const collapsedFilterCount =
    (controls.tag === null ? 0 : 1) + (controls.sort === "oldest" ? 1 : 0);
  const filterOptionsId = useId();
  const indexTitleId = useId();

  const posts = useMemo(() => getPostSummaries(locale, "public"), [locale]);
  // The lead story is the newest post, whatever the filters: it sits above
  // the controls, so it must not change while the reader types.
  const leadPost = useMemo(
    () => filterPosts(posts, defaultDiscoveryFilters)[0] ?? null,
    [posts],
  );
  const categoryCounts = useMemo(() => countPostsByCategory(posts), [posts]);
  const languages = useMemo(
    () => Object.keys(i18n.options.resources ?? {}),
    [i18n.options.resources],
  );
  const figures = useMemo(() => {
    const counts = getMastheadFigures(posts, languages);
    return [
      { label: t("home.figurePosts"), value: counts.posts },
      { label: t("home.figureTopics"), value: counts.topics },
      { label: t("home.figureLanguages"), value: counts.languages },
    ];
  }, [posts, languages, t]);
  // Only offer tags that exist in the selected category. The applied tag stays
  // listed even when a shared URL combines it with another category.
  const tags = useMemo(() => {
    const available = collectPostTags(
      filterPosts(posts, {
        ...defaultDiscoveryFilters,
        category: controls.category,
      }),
      locale,
    );
    return controls.tag === null || available.includes(controls.tag)
      ? available
      : [controls.tag, ...available];
  }, [posts, controls.category, controls.tag, locale]);
  // What sets the width of each select: every option it can ever hold, one
  // per line. The width then depends neither on the value chosen nor on the
  // category, so a choice never moves the controls.
  const tagSizer = useMemo(
    () =>
      [
        ...new Set([
          t("ui.allTags"),
          ...[...collectPostTags(posts, locale), ...tags].map((tag) =>
            getPostTagLabel(tag, locale),
          ),
        ]),
      ].join("\n"),
    [posts, tags, locale, t],
  );
  const sortSizer = `${t("ui.sortNewest")}\n${t("ui.sortOldest")}`;
  const rocketPosts = useMemo(
    () =>
      appliedTheme === "rocket"
        ? getThemeExclusivePostSummaries(locale, "rocket")
        : [],
    [appliedTheme, locale],
  );

  // On phones the categories scroll sideways. The selected one is brought
  // into view, flush with the column, so an applied category is never
  // hidden past the end of its row; only the row moves, never the page.
  // At once when the page opens, smoothly after a tap.
  const categoriesRef = useRef<HTMLDivElement>(null);
  const hasPlacedCategoriesRef = useRef(false);
  useEffect(() => {
    const row = categoriesRef.current;
    const first = row?.firstElementChild;
    const selected = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    const isFirstPlacement = !hasPlacedCategoriesRef.current;
    hasPlacedCategoriesRef.current = true;
    if (!row || !first || !selected || row.scrollWidth <= row.clientWidth) {
      return;
    }
    // The column's edge: where the first category stands when the row is
    // at its start.
    const start = first.getBoundingClientRect().left + row.scrollLeft;
    const end = row.getBoundingClientRect().right;
    const box = selected.getBoundingClientRect();
    if (box.left >= start - 1 && box.right <= end + 1) {
      return;
    }
    const reduceMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    row.scrollTo({
      left: row.scrollLeft + box.left - start,
      behavior: isFirstPlacement || reduceMotion ? "auto" : "smooth",
    });
  }, [controls.category]);

  // A category reached from the keyboard comes wholly into view, its focus
  // ring included, by the least scroll of its row: browsers leave a button
  // that is partly hidden (under the Filters button, past the column's
  // edge) where it is. A tap is placed by the effect above.
  const revealFocusedCategory = (event: ReactFocusEvent<HTMLDivElement>) => {
    const row = event.currentTarget;
    const target = event.target;
    const first = row.firstElementChild;
    if (target === row || !first || !target.matches(":focus-visible")) {
      return;
    }
    const start = first.getBoundingClientRect().left + row.scrollLeft;
    const end = row.getBoundingClientRect().right;
    const box = target.getBoundingClientRect();
    if (box.left < start - 1) {
      row.scrollLeft += box.left - start;
    } else if (box.right > end + 1) {
      row.scrollLeft += box.right - end;
    }
  };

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

  // Every change starts from the latest state of the controls, not from the
  // address on screen, which may not show the change made just before.
  const updateFilters = (patch: Partial<PostDiscoveryFilters>) => {
    const next = { ...latestControlsRef.current, ...patch };
    latestControlsRef.current = next;
    setControls(next);
    setSearchParams(writeDiscoveryFilters(searchParams, next), {
      replace: true,
      state: CONTROLS_STATE,
    });
  };

  // A tag is picked inside a category, so changing category clears it rather
  // than leaving a combination that matches nothing.
  const selectCategory = (category: string | null) => {
    updateFilters({ category, tag: null });
  };

  // Both reset buttons go with the filters they clear, so the focus moves to
  // a control that stays. From the keyboard, the search field, ready for a
  // new search. From a pointer, "All posts", which the reset has just
  // selected: a field would bring up a phone's on-screen keyboard. The page
  // does not move while the controls are in view; when the field is under
  // the header or out of the window, it comes just into view. (The category
  // row is left to place itself, as after any change of category.)
  const resetFilters = (event: ReactMouseEvent<HTMLButtonElement>) => {
    updateFilters({ query: "", tag: null, category: null });
    const field = searchInputRef.current;
    field?.scrollIntoView({ block: "nearest" });
    const control = event.detail === 0 ? field : allPostsRef.current;
    control?.focus({ preventScroll: true });
  };

  const filteredPosts = useMemo(
    () => filterPosts(posts, filters),
    [posts, filters],
  );
  const hasActiveFilters = hasActiveDiscoveryFilters(filters);
  // On the untouched list the lead story is not repeated below it. Once the
  // reader filters or reverses the order, the list holds every match, the
  // lead post included.
  const listedPosts =
    showsFeaturedPost(filters) && leadPost
      ? filteredPosts.filter((post) => post.slug !== leadPost.slug)
      : filteredPosts;
  const years = formatPublicationYears(filteredPosts);

  // `j` / `k` follow the page from top to bottom: the Logbook entries, the
  // lead story, then the rows.
  const leadIndex = rocketPosts.length;
  const firstRowIndex = leadIndex + (leadPost ? 1 : 0);
  const { registerCard } = usePostKeyboardNavigation({
    enabled: true,
    count: firstRowIndex + listedPosts.length,
  });

  return (
    <>
      <PageMeta
        title={t("header.title")}
        description={t("header.subtitle")}
        path={`/${locale}`}
        type="website"
      />
      {/* The nameplate is set with the typographic apostrophe; the site's
          name (header, document title, metadata) keeps the plain one. */}
      <ParallaxHero
        themeMode={themeMode}
        title={t("home.nameplate")}
        subtitle={t("header.subtitle")}
        about={t("about.summary")}
        figures={figures}
        signal={
          appliedTheme === "rocket" && rocketPosts.length > 0 ? (
            // Two unbreakable halves: when the link wraps, it breaks after
            // "//", and the count stays with its noun.
            <Trans
              i18nKey="ui.rocketSignal"
              values={{ count: rocketPosts.length }}
              components={{
                lead: <span className="hero-signal-lead" />,
                count: <span className="hero-signal-count" />,
              }}
            />
          ) : undefined
        }
      />

      <main className="blog-content home-content" id="main-content" tabIndex={-1}>
        <div className="container">
          <RocketLogbook
            locale={locale}
            posts={rocketPosts}
            linkRef={registerCard}
          />
          {leadPost ? (
            <PostLeadStory
              post={leadPost}
              locale={locale}
              linkRef={(element) => registerCard(leadIndex, element)}
            />
          ) : null}

          <section
            className="post-index"
            id={POST_LIST_ANCHOR}
            aria-labelledby={indexTitleId}
          >
            <div className="post-index-heading">
              <h2 className="post-index-title" id={indexTitleId}>
                {t("ui.latestPosts")}
              </h2>
              <div className="post-readout">
                <p className="post-result-count" role="status">
                  {t("ui.resultCount", { count: filteredPosts.length })}
                </p>
                {/* When nothing matches, the empty state offers the reset
                    next to its sentence: one is enough. */}
                {hasActiveFilters && filteredPosts.length > 0 ? (
                  <button
                    className="post-reset-filters"
                    type="button"
                    onClick={resetFilters}
                  >
                    {t("ui.resetFilters")}
                  </button>
                ) : null}
              </div>
              <label className="post-search">
                <SearchIcon className="post-search-icon" />
                <span className="visually-hidden">{t("ui.search")}</span>
                <input
                  ref={searchInputRef}
                  className="post-search-input"
                  type="search"
                  enterKeyHint="search"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={controls.query}
                  onChange={(event) => {
                    updateFilters({ query: event.target.value });
                  }}
                  placeholder={t("ui.searchPlaceholder")}
                />
              </label>
            </div>

            <div className="post-bar">
              <div
                ref={categoriesRef}
                className="post-categories"
                role="group"
                aria-label={t("ui.browseCategories")}
                onFocus={revealFocusedCategory}
              >
                <button
                  ref={allPostsRef}
                  className="post-category"
                  type="button"
                  aria-pressed={controls.category === null}
                  onClick={() => selectCategory(null)}
                >
                  <span className="post-category-name" data-label={t("ui.allCategories")}>
                    {t("ui.allCategories")}
                  </span>
                  <span className="post-category-count" aria-hidden="true">
                    {posts.length}
                  </span>
                </button>
                {postCategories.map((category) => (
                  <button
                    key={category.slug}
                    className="post-category"
                    type="button"
                    aria-pressed={controls.category === category.slug}
                    onClick={() => selectCategory(category.slug)}
                  >
                    <span className="post-category-name" data-label={category.title[locale]}>
                      {category.title[locale]}
                    </span>
                    <span className="post-category-count" aria-hidden="true">
                      {categoryCounts[category.slug]}
                    </span>
                  </button>
                ))}
              </div>
              <button
                className="post-filter-toggle"
                type="button"
                aria-expanded={areFiltersOpen}
                aria-controls={filterOptionsId}
                onClick={() => setAreFiltersOpen((open) => !open)}
              >
                {t("ui.filters")}
                {/* Always there, one figure wide: the button keeps its width
                    when a count appears, and the categories theirs. */}
                <span className="post-filter-count" aria-hidden="true">
                  {collapsedFilterCount > 0 ? collapsedFilterCount : null}
                </span>
                <ChevronDownIcon className="post-filter-toggle-chevron" />
              </button>
              <div
                className={`post-filter-options${areFiltersOpen ? " open" : ""}`}
                id={filterOptionsId}
              >
                <label className="post-select">
                  <span className="post-select-label">{t("home.tagLabel")}</span>
                  <span className="post-select-control">
                    <select
                      aria-label={t("ui.filterByTag")}
                      value={controls.tag ?? "all"}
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
                    <span className="post-select-sizer" aria-hidden="true">
                      {tagSizer}
                    </span>
                    <ChevronDownIcon className="post-select-chevron" />
                  </span>
                </label>
                <label className="post-select">
                  <span className="post-select-label">{t("home.sortLabel")}</span>
                  <span className="post-select-control">
                    <select
                      aria-label={t("ui.sortBy")}
                      value={controls.sort}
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
                    <span className="post-select-sizer" aria-hidden="true">
                      {sortSizer}
                    </span>
                    <ChevronDownIcon className="post-select-chevron" />
                  </span>
                </label>
              </div>
            </div>

            <div className="post-list">
              {filteredPosts.length === 0 ? (
                <div className="post-empty">
                  <p className="post-empty-text">{t("ui.noResults")}</p>
                  <button
                    className="post-empty-reset"
                    type="button"
                    onClick={resetFilters}
                  >
                    {t("ui.resetFilters")}
                  </button>
                </div>
              ) : listedPosts.length > 0 ? (
                <>
                  <PostIndexHead />
                  {listedPosts.map((post, index) => (
                    <PostIndexEntry
                      key={post.slug}
                      post={post}
                      locale={locale}
                      linkRef={(element) =>
                        registerCard(firstRowIndex + index, element)
                      }
                    />
                  ))}
                  {/* The count line that closes the list: measured data only. */}
                  <p className="post-index-foot meta meta-inline">
                    <span>{t("ui.resultCount", { count: filteredPosts.length })}</span>
                    {years ? <span>{years}</span> : null}
                  </p>
                </>
              ) : null}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
