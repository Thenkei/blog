import { useEffect } from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HelmetProvider } from "react-helmet-async";
import { MDXProvider } from "@mdx-js/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import "../../src/i18n/config";
import { ThemeProvider } from "../../src/app/providers/ThemeProvider";
import { AppRouter } from "../../src/app/router";
import { mdxComponents, preloadArticleFigures } from "../../src/app/mdxComponents";
import { enhanceCodeBlocks } from "../../src/features/reading/enhanceCodeBlocks";
import { getPost } from "../../src/features/posts/content";

const lazyContentTimeout = 3_000;

// The app has no back button of its own: this stands for the browser's.
const browserHistory = { back: () => {} };

function HistoryProbe() {
  const navigate = useNavigate();
  useEffect(() => {
    browserHistory.back = () => void navigate(-1);
  }, [navigate]);
  return null;
}

function renderApp(initialPath: string) {
  return render(
    <HelmetProvider>
      <ThemeProvider>
        <MDXProvider components={mdxComponents}>
          <MemoryRouter initialEntries={[initialPath]}>
            <HistoryProbe />
            <AppRouter />
          </MemoryRouter>
        </MDXProvider>
      </ThemeProvider>
    </HelmetProvider>,
  );
}

async function waitForPostHeading(name: string) {
  return waitFor(
    () => screen.getByText(name, { selector: "h2" }),
    { timeout: lazyContentTimeout },
  );
}

// A post entry is found by its hook: its link is named by the post's title,
// which no pattern can tell from any other link on the page.
async function findFirstPostCardLink(): Promise<HTMLAnchorElement> {
  return waitFor(() => {
    const link = document.querySelector<HTMLAnchorElement>(
      ".post-card .post-card-title-link",
    );
    if (!link) {
      throw new Error("No post entry has rendered yet");
    }
    return link;
  });
}

// PostPage is a lazy route with a heavy module graph (MDX, motion scenes).
// Whichever test renders a post first would otherwise pay its cold transform
// inside an assertion timeout, and React Router keeps the previous screen up
// during the transition, so a slow CI runner times out on stale UI.
beforeAll(async () => {
  // Article figures and the post list are lazy as well; warm them for the
  // same reason: a test that reaches the list from an article would
  // otherwise pay its cold transform when it runs alone.
  await Promise.all([
    import("../../src/features/posts/PostPage"),
    import("../../src/features/posts/PostListPage"),
    preloadArticleFigures(),
  ]);
}, 30_000);

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

describe("routing and UX", () => {
  async function selectTheme(
    user: ReturnType<typeof userEvent.setup>,
    themeName: string,
  ) {
    await user.click(screen.getByRole("radio", { name: themeName }));
  }

  it("resolves /en route", async () => {
    renderApp("/en");
    expect(
      await screen.findByRole("heading", { level: 2, name: "Index" }),
    ).toBeInTheDocument();
  });

  it("redirects legacy ?post query to canonical post route", async () => {
    renderApp("/en?post=postgresql-unique-nulls");
    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: /ON CONFLICT DO UPDATE with nullable columns/i },
        { timeout: lazyContentTimeout },
      ),
    ).toBeInTheDocument();
    expect(await waitForPostHeading("The Plot Twist")).toBeInTheDocument();
  });

  it("updates post content and table of contents on locale switch", async () => {
    renderApp("/en/posts/postgresql-unique-nulls");

    expect(await waitForPostHeading("The Plot Twist")).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Français" }));

    expect(await waitForPostHeading("Le dénouement")).toBeInTheDocument();
    expect(
      await screen.findByRole("link", { name: "Le dénouement" }),
    ).toBeInTheDocument();
  });

  it("supports keyboard navigation on post list", async () => {
    renderApp("/en");
    await screen.findByRole("heading", { level: 2, name: "Index" });

    const firstPostCard = await findFirstPostCardLink();
    // The link's name is the title a reader sees, and nothing else: the
    // heading that holds it must read as the bare title.
    const expectedPostTitle = firstPostCard.textContent ?? "";
    expect(expectedPostTitle.length).toBeGreaterThan(0);
    expect(firstPostCard).toHaveAccessibleName(expectedPostTitle);
    expect(firstPostCard.closest("h3")).toHaveTextContent(expectedPostTitle, {
      normalizeWhitespace: true,
    });

    window.scrollTo = vi.fn();
    const user = userEvent.setup();
    await user.keyboard("j");
    await user.keyboard("{Enter}");

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: expectedPostTitle,
      }),
    ).toBeInTheDocument();
  });

  it("makes the title the card's only link, and opens the post from it", async () => {
    renderApp("/en");
    const user = userEvent.setup();

    const cardLink = await screen.findByRole("link", {
      name: "2017: When We Built the Future of Eyewear in Less Than a Second",
    });

    // The title is the card's link; the stylesheet stretches it over the card.
    expect(cardLink).toHaveClass("post-card-title-link");
    const card = cardLink.closest<HTMLElement>(".post-card");
    expect(card).not.toBeNull();
    expect(card?.tagName).not.toBe("A");
    expect(within(card!).getAllByRole("link")).toEqual([cardLink]);
    expect(within(card!).getByRole("list", { name: "Tags" })).toBeInTheDocument();

    await user.click(cardLink);

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: /2017: When We Built the Future of Eyewear in Less Than a Second/i,
      }),
    ).toBeInTheDocument();
  });

  it("keeps every post entry to one link named by its title, with decorative art", async () => {
    // Each entry is a block with one link, its title; the stylesheet
    // stretches that link over the entry. Covers and drawings repeat the
    // title, so they are decoration and never an image with a name.
    const expectEntries = (container: ParentNode, where: string) => {
      const cards = [...container.querySelectorAll<HTMLElement>(".post-card")];
      expect(cards.length, where).toBeGreaterThan(0);
      for (const card of cards) {
        expect(card.tagName, where).not.toBe("A");
        const links = within(card).getAllByRole("link");
        expect(links, where).toHaveLength(1);
        // The title is the heading that holds the link: an entry may carry a
        // heading of its own above it, such as the label of a lead story.
        const heading = links[0]!.closest("h2, h3");
        expect(heading, where).not.toBeNull();
        expect(card, where).toContainElement(heading as HTMLElement);
        const title = heading?.textContent?.trim() ?? "";
        expect(title.length, where).toBeGreaterThan(0);
        expect(links[0], where).toHaveAccessibleName(title);
        expect(within(card).queryAllByRole("img"), where).toEqual([]);
      }
    };

    localStorage.setItem("themeMode", "rocket");
    const home = renderApp("/en");
    await findFirstPostCardLink();
    const logbook = await screen.findByRole("region", { name: /logbook/i });
    expectEntries(home.container, "home");
    expectEntries(logbook, "logbook");
    home.unmount();

    const topic = renderApp("/en/topics/architecture");
    await screen.findByRole("heading", { level: 1, name: "Architecture" });
    expectEntries(topic.container, "topic page");
  });

  it("filters posts with local search", async () => {
    renderApp("/en");
    const user = userEvent.setup();

    const input = await screen.findByPlaceholderText(
      /Title, summary, or tag/i,
    );
    await user.type(input, "BullMQ");

    await waitFor(() => {
      expect(
        screen.getByText(/Idempotency and Debounce in BullMQ/i),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/From Smart to Sport: Why I Traded My Apple Watch/i),
      ).not.toBeInTheDocument();
    });
  });

  it("hydrates discovery filters from a shareable query string", async () => {
    renderApp("/en?q=BullMQ&sort=oldest");

    expect(
      await screen.findByText(/Idempotency and Debounce in BullMQ/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/From Smart to Sport: Why I Traded My Apple Watch/i),
    ).not.toBeInTheDocument();
    expect(screen.getByDisplayValue("Oldest first")).toBeInTheDocument();
  });

  it("features the latest post once, above the controls, and lists every match when filtering", async () => {
    const view = renderApp("/en");
    const featured = await screen.findByRole("heading", { level: 2, name: "Latest entry" });
    const featuredCard = featured.closest(".post-card");
    expect(featuredCard).toHaveClass("post-card-featured");
    const featuredHref = featuredCard?.querySelector("a")?.getAttribute("href");
    expect(featuredHref).toMatch(/^\/en\/posts\//);
    expect(view.container.querySelectorAll(`a[href="${featuredHref}"]`)).toHaveLength(1);
    // The lead story stands before the controls, so filtering never moves them.
    expect(
      featuredCard!.compareDocumentPosition(screen.getByRole("searchbox")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    // The index lists every other post, as many entries as the count says.
    const index = screen.getByRole("heading", { level: 2, name: "Index" }).closest("section")!;
    const listedEntries = () => index.querySelectorAll(".post-card").length;
    const countedEntries = () =>
      Number(/^(\d+) entr/.exec(within(index).getByRole("status").textContent ?? "")?.[1]);
    expect(countedEntries()).toBeGreaterThan(1);
    expect(listedEntries()).toBe(countedEntries() - 1);

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Trail running" }));
    // The lead story stays where it was; the index holds every match.
    expect(screen.getByRole("heading", { level: 2, name: "Latest entry" })).toBe(featured);
    expect(listedEntries()).toBe(countedEntries());
    expect(
      within(index).getByText(/From Smart to Sport: Why I Traded My Apple Watch/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Your Back Office Is a Product/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "All posts" }));
    expect(view.container.querySelectorAll(`a[href="${featuredHref}"]`)).toHaveLength(1);
    expect(listedEntries()).toBe(countedEntries() - 1);
  });

  it("keeps category filters across languages and groups localized tag aliases", async () => {
    renderApp("/fr?category=running&tag=course");
    expect(await screen.findByRole("button", { name: "Trail", pressed: true })).toBeInTheDocument();
    // One entry per subject, labelled in the reader's language.
    expect(screen.getByDisplayValue("course")).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "running" })).not.toBeInTheDocument();
    expect(screen.getByText(/Pourquoi j'ai remplacé mon Apple Watch/i)).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "English" }));
    expect(await screen.findByRole("button", { name: "Trail running", pressed: true })).toBeInTheDocument();
    expect(screen.getByDisplayValue("running")).toBeInTheDocument();
    expect(screen.getByText(/From Smart to Sport: Why I Traded My Apple Watch/i)).toBeInTheDocument();
  });

  it("only offers the tags of the selected category", async () => {
    renderApp("/en?category=running");
    await screen.findByRole("button", { name: "Trail running", pressed: true });

    expect(screen.getByRole("option", { name: "gear" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "postgresql" })).not.toBeInTheDocument();
  });

  it("counts the results and resets every filter at once", async () => {
    renderApp("/en?q=zzzz-no-match&category=ai&sort=oldest");

    expect(await screen.findByRole("status")).toHaveTextContent(/^0 entries$/);
    expect(screen.getByText("No entry matches your current filters.")).toBeInTheDocument();
    // An applied sort opens the mobile filter panel so it is never hidden.
    expect(screen.getByRole("button", { name: /Filters/ })).toHaveAttribute("aria-expanded", "true");

    const user = userEvent.setup();
    // One in the results header, one next to the empty-state message.
    const resetButtons = screen.getAllByRole("button", { name: "Reset filters" });
    expect(resetButtons).toHaveLength(2);
    await user.click(resetButtons[0]!);

    expect(screen.getByRole("button", { name: "All posts", pressed: true })).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Reset filters" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/^[1-9]\d* entries, oldest first$/);
    // Reset clears what narrows the list; the chosen order is kept.
    expect(screen.getByDisplayValue("Oldest first")).toBeInTheDocument();
  });

  it("keeps every letter typed in the search field while the address catches up", async () => {
    renderApp("/en");
    const searchbox = await screen.findByRole<HTMLInputElement>("searchbox");
    const word = "postgres";
    const prefixes = [...word].map((_, index) => word.slice(0, index + 1));
    // The router commits each new address in a transition. The keys go in
    // one act(), so none of those commits lands between two of them, as when
    // a reader types faster than the page renders; the field is read right
    // after each key. The native setter makes React see a typed value.
    const valueProperty = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!;
    const shown: string[] = [];
    act(() => {
      for (const prefix of prefixes) {
        valueProperty.set?.call(searchbox, prefix);
        searchbox.dispatchEvent(new Event("input", { bubbles: true }));
        shown.push(searchbox.value);
      }
    });
    expect(shown).toEqual(prefixes);

    // Then the address and the list follow the field.
    expect(searchbox).toHaveValue(word);
    expect(screen.getByRole("status")).toHaveTextContent(/^[1-9]\d* entr/);
    expect(
      screen.getByRole("link", { name: /ON CONFLICT DO UPDATE with nullable columns/i }),
    ).toBeInTheDocument();

    // A change that does not come from the field still reaches it.
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Reset filters" }));
    expect(searchbox).toHaveValue("");
    await user.type(searchbox, "bullmq");
    expect(searchbox).toHaveValue("bullmq");
    expect(screen.getByText(/Idempotency and Debounce in BullMQ/i)).toBeInTheDocument();
  });

  it("renders durable topic and about pages", async () => {
    const topicView = renderApp("/en/topics/architecture");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Architecture" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Idempotency and Debounce in BullMQ/i),
    ).toBeInTheDocument();
    const topicCards = topicView.container.querySelectorAll(".post-card");
    expect(topicCards.length).toBeGreaterThan(0);
    expect(
      [...topicCards].every((card) => card.querySelector(".post-card-body")),
    ).toBe(true);

    topicView.unmount();
    renderApp("/en/about");
    expect(
      await screen.findByRole("heading", { level: 1, name: "About Morgan" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "GitHub" })).toHaveLength(2);
  });

  it("adds completion and copy controls to post pages", async () => {
    renderApp("/en/posts/jobify-workers-queues-nestjs");
    expect(
      await screen.findByRole("heading", { level: 2, name: "Next recommended" }),
    ).toBeInTheDocument();
    expect((await screen.findAllByRole("button", { name: "Copy link" })).length).toBeGreaterThan(0);
    expect((await screen.findAllByRole("button", { name: "Copy code" })).length).toBeGreaterThan(0);
  });

  it("recommends other posts than the entries on either side of a series article", async () => {
    // Its next entry is also its closest related post.
    renderApp("/en/posts/nodejs-stream-backpressure-history-export");
    const recommendedHeading = await screen.findByRole(
      "heading",
      { level: 2, name: "Next recommended" },
      { timeout: lazyContentTimeout },
    );
    const hrefs = (element: HTMLElement) =>
      within(element)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"));

    const series = hrefs(screen.getByRole("navigation", { name: "Post navigation" }));
    const recommended = hrefs(recommendedHeading.closest("section")!);
    const related = hrefs(
      screen.getByRole("heading", { level: 2, name: "More related posts" }).closest("section")!,
    ).filter((href) => href?.includes("/posts/"));
    expect(series.length).toBeGreaterThan(0);
    expect(recommended.length).toBeGreaterThan(0);
    for (const href of [...recommended, ...related]) {
      expect(series).not.toContain(href);
    }
  });

  it("introduces an article with its subtitle and links each tag to the filtered list", async () => {
    renderApp("/fr/posts/coros-apex-4");

    const heading = await screen.findByRole("heading", { level: 1 });
    const header = heading.closest("header");
    expect(header).not.toBeNull();
    const subtitle = header!.querySelector(".post-hero-subtitle");
    // The article's own subtitle, in the language of the route.
    expect(subtitle?.textContent?.trim()).toBe(
      getPost("fr", "coros-apex-4", "public")?.subtitle,
    );
    expect(subtitle?.textContent).not.toBe(heading.textContent);

    const tags = within(header!).getByRole("list", { name: "Tags" });
    const tagLinks = within(tags).getAllByRole("link");
    expect(tagLinks.length).toBeGreaterThan(0);
    for (const link of tagLinks) {
      // The active locale, the canonical form of the tag as its filter, and
      // the anchor of the list.
      expect(link.getAttribute("href")).toMatch(/^\/fr\?tag=[a-z0-9%-]+#posts$/);
    }

    // "course" is how the French article spells the canonical "running".
    const running = within(tags).getByRole("link", { name: "course" });
    expect(running).toHaveAttribute("href", "/fr?tag=running#posts");

    const user = userEvent.setup();
    await user.click(running);
    expect(
      await screen.findByRole("heading", { level: 2, name: "Index" }),
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue("course")).toBeInTheDocument();
  });

  it("opens the list itself from a tag, and returns the reader where they were on back", async () => {
    // Record what this test scrolls into view, apart from the stub the setup
    // file shares with every other test.
    const sharedStub = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "scrollIntoView",
    );
    const scrolledIntoView: Element[] = [];
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      ...sharedStub,
      value: function (this: HTMLElement) {
        scrolledIntoView.push(this);
      },
    });
    const listScrolls = () =>
      scrolledIntoView.filter((element) => element.id === "posts").length;

    try {
      renderApp("/en/posts/coros-apex-4");
      const heading = await screen.findByRole("heading", { level: 1 });
      const tags = within(heading.closest("header")!).getByRole("list", {
        name: "Tags",
      });
      const user = userEvent.setup();
      await user.click(within(tags).getByRole("link", { name: "running" }));

      // The reader lands on the list and its controls, not on the hero above.
      const index = await screen.findByRole("heading", { level: 2, name: "Index" });
      const list = document.getElementById("posts");
      expect(list).toContainElement(index);
      await waitFor(() => expect(listScrolls()).toBe(1));

      // Away to an article and back: the scroll manager restores the
      // position, and the list must not pull the reader to its top again.
      Object.defineProperty(window, "scrollY", { configurable: true, value: 2400 });
      window.dispatchEvent(new Event("scroll"));
      await new Promise((resolve) => window.requestAnimationFrame(resolve));
      await user.click(await findFirstPostCardLink());
      await screen.findByRole("heading", { level: 1 });
      await waitFor(() => expect(document.getElementById("posts")).toBeNull());

      act(() => {
        browserHistory.back();
      });
      expect(
        await screen.findByRole("heading", { level: 2, name: "Index" }),
      ).toBeInTheDocument();
      await findFirstPostCardLink();
      expect(listScrolls()).toBe(1);
    } finally {
      Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
      if (sharedStub) {
        Object.defineProperty(HTMLElement.prototype, "scrollIntoView", sharedStub);
      }
    }
  });

  it("names each language by its own name and treats the code as its abbreviation", async () => {
    renderApp("/en");
    const languages = await screen.findByRole("group", { name: "Language" });
    const english = within(languages).getByRole("button", { name: "English" });
    const french = within(languages).getByRole("button", { name: "Français" });

    expect(english).toHaveAttribute("aria-pressed", "true");
    expect(french).toHaveAttribute("aria-pressed", "false");
    // The name is real content, not an aria-label laid over other text.
    expect(english).not.toHaveAttribute("aria-label");
    expect(english.querySelector(".lang-name")?.textContent).toBe("English");
    expect(english.querySelector(".lang-code")).toHaveAttribute("aria-hidden", "true");
    expect(french.querySelector(".lang-code")?.textContent).toBe("FR");
  });

  it("renders accessible article media figures", async () => {
    renderApp("/en/posts/engineering-documents-age-poorly");

    await screen.findByRole("heading", {
      level: 1,
      name: "Your Engineering Documents Have an Expiry Date",
    });

    expect(
      await screen.findByRole("figure", {
        // The bespoke scene replaces the generic storyboard once its chunk loads.
        name: /review when something changes/i,
      }),
    ).toBeInTheDocument();
  });

  it("highlights supported code fences after the article is ready", async () => {
    renderApp("/en/posts/jobify-workers-queues-nestjs");

    await screen.findByRole("heading", {
      level: 1,
      name: "Jobify over BullMQ: a production pattern for jobs, workers, and queues (with NestJS)",
    });

    await waitFor(() => {
      expect(
        document.querySelector("pre code.language-typescript .hljs-keyword"),
      ).toBeInTheDocument();
    });
  });

  it("highlights YAML and Handlebars fences used by older posts", async () => {
    const article = document.createElement("article");
    article.innerHTML = `
      <pre><code class="language-yaml">jobs:\n  test:\n    runs-on: ubuntu-latest</code></pre>
      <pre><code class="language-handlebars">{{#if enabled}}active{{/if}}</code></pre>
    `;
    document.body.append(article);
    const stopEnhancing = enhanceCodeBlocks(article);

    try {
      await waitFor(() => {
        expect(article.querySelector("pre code.language-yaml")).toHaveAttribute(
          "data-highlighted",
          "yes",
        );
        expect(
          article.querySelector("pre code.language-handlebars"),
        ).toHaveAttribute("data-highlighted", "yes");
      });
    } finally {
      stopEnhancing();
      article.remove();
    }
  });

  it("supports four explicit themes and keeps selection across navigation", async () => {
    renderApp("/en");
    const user = userEvent.setup();

    const themes = await screen.findByRole("radiogroup", { name: "Appearance" });
    expect(
      within(themes)
        .getAllByRole("radio")
        .map((option) => option.getAttribute("value")),
    ).toEqual(["light", "dark", "mountain", "rocket"]);
    expect(within(themes).getByRole("radio", { name: "Light" })).toBeInTheDocument();
    expect(within(themes).getByRole("radio", { name: "Dark" })).toBeInTheDocument();
    expect(within(themes).getByRole("radio", { name: "Trail" })).toBeInTheDocument();
    expect(within(themes).getByRole("radio", { name: "Space" })).toBeInTheDocument();
    // Always exactly one theme is selected.
    expect(
      within(themes)
        .getAllByRole("radio")
        .filter((option) => (option as HTMLInputElement).checked),
    ).toHaveLength(1);

    await user.click(within(themes).getByRole("radio", { name: "Trail" }));
    expect(document.documentElement).toHaveAttribute("data-theme", "mountain");
    expect(localStorage.getItem("themeMode")).toBe("mountain");
    // The home page is a lazy route, and the Trail hero a chunk of its own:
    // on a cold start either may still be loading.
    await waitFor(() => {
      expect(document.querySelector(".mountain-camera-shell .mountain-plate")).toBeTruthy();
    });
    // The Trail hero: the plate on its sticky stage, the map hidden from
    // assistive technology, the site title its heading, the legend in words.
    const trailHero = document.querySelector<HTMLElement>(".mountain-camera-shell")!;
    expect(document.querySelectorAll(".mountain-camera-shell")).toHaveLength(1);
    expect(trailHero.querySelector(".mountain-camera-sticky .mountain-plate-window > .mountain-camera")).toHaveAttribute("aria-hidden", "true");
    expect(trailHero.querySelector("h1.hero-title")).toHaveTextContent("Morgan\u2019s Blog");
    expect(within(trailHero).getByRole("group", { name: "Map legend" })).toBeInTheDocument();

    const cardLink = await screen.findByRole("link", {
      name: "2017: When We Built the Future of Eyewear in Less Than a Second",
    });
    await user.click(cardLink);

    expect(document.documentElement).toHaveAttribute("data-theme", "mountain");
    expect(screen.getByRole("radio", { name: "Trail" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Light" })).not.toBeChecked();
  });

  it("offers the themes inline, as one radio group driven by the arrow keys", async () => {
    localStorage.setItem("themeMode", "light");
    renderApp("/en");
    const user = userEvent.setup();
    const themes = await screen.findByRole("radiogroup", { name: "Appearance" });
    const options = within(themes).getAllByRole("radio");

    // No trigger to open, no popover to dismiss.
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Appearance/i })).not.toBeInTheDocument();
    expect(new Set(options.map((option) => option.getAttribute("name"))).size).toBe(1);

    // The group is a single tab stop, entered on the selected theme.
    options[0]!.focus();
    expect(options[0]).toBeChecked();

    await user.keyboard("{ArrowRight}");
    expect(options[1]).toHaveFocus();
    expect(options[1]).toBeChecked();
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");

    await user.keyboard("{ArrowLeft}");
    await user.keyboard("{ArrowLeft}");
    // From the first option, the previous one is the last.
    expect(options[3]).toHaveFocus();
    expect(document.documentElement).toHaveAttribute("data-theme", "rocket");
    expect(localStorage.getItem("themeMode")).toBe("rocket");

    // A radio does nothing with a letter: `j` still enters the post list.
    await findFirstPostCardLink();
    await user.keyboard("j");
    expect(document.activeElement).toHaveClass("post-card-title-link");
  });

  it("makes the theme group one tab stop, held together by a shared name", async () => {
    localStorage.setItem("themeMode", "dark");
    renderApp("/en");
    const user = userEvent.setup();
    const themes = await screen.findByRole("radiogroup", { name: "Appearance" });
    const options = within(themes).getAllByRole("radio");

    // Without a shared, non-empty name the four inputs would be four groups
    // of one: four tab stops, and arrow keys that go nowhere.
    const names = new Set(options.map((option) => option.getAttribute("name")));
    expect(names.size).toBe(1);
    expect([...names][0]).toBeTruthy();

    // Tab enters the group on the selected theme, and the next Tab leaves it.
    const dark = within(themes).getByRole("radio", { name: "Dark" });
    let presses = 0;
    while (document.activeElement !== dark && presses < 40) {
      await user.tab();
      presses += 1;
    }
    expect(dark).toHaveFocus();
    await user.tab();
    expect(themes).not.toContainElement(document.activeElement as HTMLElement);
  });

  it("does not leave the focus on a theme chosen with the pointer", async () => {
    localStorage.setItem("themeMode", "light");
    renderApp("/en");
    const user = userEvent.setup();
    const themes = await screen.findByRole("radiogroup", { name: "Appearance" });
    const trail = within(themes).getByRole("radio", { name: "Trail" });

    await user.click(trail);
    expect(trail).toBeChecked();
    expect(document.documentElement).toHaveAttribute("data-theme", "mountain");
    // With the focus left on the radio, the arrow key a reader presses next
    // to scroll the page would select the neighbouring theme.
    expect(themes).not.toContainElement(document.activeElement as HTMLElement);
    await user.keyboard("{ArrowDown}");
    expect(trail).toBeChecked();
    expect(document.documentElement).toHaveAttribute("data-theme", "mountain");

    // And the list shortcut still answers.
    await findFirstPostCardLink();
    await user.keyboard("j");
    expect(document.activeElement).toHaveClass("post-card-title-link");

    // Chosen from the keyboard, a radio keeps the focus as radios do.
    trail.focus();
    await user.keyboard("{ArrowRight}");
    const space = within(themes).getByRole("radio", { name: "Space" });
    expect(space).toBeChecked();
    expect(space).toHaveFocus();
  });

  it("renders simple hero on home for light and dark themes", async () => {
    renderApp("/en");
    const user = userEvent.setup();

    await screen.findByRole("radiogroup", { name: "Appearance" });
    await selectTheme(user, "Light");
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(document.querySelector(".simple-theme-hero")).toBeTruthy();

    await selectTheme(user, "Dark");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(document.querySelector(".simple-theme-hero")).toBeTruthy();
  });

  it("renders rocket camera shell on home when rocket theme is selected", async () => {
    renderApp("/en");
    const user = userEvent.setup();

    await screen.findByRole("radiogroup", { name: "Appearance" });
    await selectTheme(user, "Space");

    expect(document.documentElement).toHaveAttribute("data-theme", "rocket");
    expect(document.querySelector(".rocket-camera-shell")).toBeTruthy();
  });

  it("reveals the personal logbook only inside the Rocket theme", async () => {
    renderApp("/en");
    const user = userEvent.setup();

    await screen.findByRole("heading", { level: 2, name: "Index" });
    expect(screen.queryByRole("heading", { name: "Logbook" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Signal detected/i }),
    ).not.toBeInTheDocument();

    await selectTheme(user, "Space");

    expect(
      await screen.findByRole("link", {
        name: "Signal detected // 3 personal transmissions",
      }),
    ).toHaveAttribute("href", "#rocket-logbook");
    const logbookHeading = screen.getByRole("heading", { level: 2, name: "Logbook" });
    const logbook = logbookHeading.closest<HTMLElement>("section");
    expect(logbook).toHaveAttribute("id", "rocket-logbook");
    // The entry's link is named by the title alone; its log line is read
    // once, as text of the entry, not repeated inside the link's name.
    const transmissionLink = screen.getByRole("link", {
      name: /^Between Stars and Volcanoes/i,
    });
    expect(transmissionLink).toHaveClass("post-card-title-link");
    expect(transmissionLink).not.toHaveAccessibleName(/Log 001/);
    const transmission = transmissionLink.closest<HTMLElement>(".post-card");
    expect(logbook).toContainElement(transmission);
    expect(within(transmission!).getByText("Log 001")).toBeInTheDocument();
    // The Logbook says once, in its margin, that its entries are visible only here.
    expect(within(logbook!).getByText(/visible only here/i)).toBeInTheDocument();
  });

  it("treats a Rocket transmission as absent outside Rocket", async () => {
    renderApp("/en/posts/stars-volcanoes-childhood-curiosity");

    expect(
      await screen.findByRole("heading", { level: 2, name: "Index" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Between Stars and Volcanoes" }),
    ).not.toBeInTheDocument();
  });

  it("keeps a Space transmission on screen when the reader changes theme", async () => {
    localStorage.setItem("themeMode", "rocket");
    renderApp("/en/posts/stars-volcanoes-childhood-curiosity");
    const user = userEvent.setup();

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Between Stars and Volcanoes",
      }),
    ).toBeInTheDocument();
    const section = await waitForPostHeading("Looking up");
    const robots = () => document.head.querySelector('meta[name="robots"]');
    await waitFor(() => {
      expect(robots()).toHaveAttribute("content", "noindex,nofollow,noarchive");
    });

    // The theme control is a group of radios: an arrow key selects the next
    // theme. From Space, the last one, it wraps to Light. Unloading the page
    // under that key would be a change of context on input.
    const themes = screen.getByRole("radiogroup", { name: "Appearance" });
    within(themes).getByRole("radio", { name: "Space" }).focus();
    await user.keyboard("{ArrowRight}");

    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(within(themes).getByRole("radio", { name: "Light" })).toHaveFocus();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Between Stars and Volcanoes",
      }),
    ).toBeInTheDocument();
    // The same node: the article was kept, not loaded again.
    expect(section).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: "Index" })).not.toBeInTheDocument();
    expect(robots()).toHaveAttribute("content", "noindex,nofollow,noarchive");

    // Outside Space the article stops pointing to the other transmissions.
    const article = screen.getByRole("article");
    const hrefs = within(article)
      .queryAllByRole("link")
      .map((link) => link.getAttribute("href") ?? "");
    for (const slug of [
      "spacex-engineering-ambivalence",
      "heavencraft-first-systems",
    ]) {
      expect(hrefs.filter((href) => href.endsWith(`/posts/${slug}`))).toEqual([]);
    }

    // Back in Space, they are offered again.
    await user.keyboard("{ArrowLeft}");
    expect(document.documentElement).toHaveAttribute("data-theme", "rocket");
    expect(section).toBeInTheDocument();
    await waitFor(() => {
      expect(
        within(screen.getByRole("article"))
          .getAllByRole("link")
          .some((link) =>
            /\/posts\/(spacex-engineering-ambivalence|heavencraft-first-systems)$/.test(
              link.getAttribute("href") ?? "",
            ),
          ),
      ).toBe(true);
    });
  });

  it("does not open a Space transmission from another article outside Space", async () => {
    // Access is decided per article when it is opened: having read one
    // transmission in Space does not unlock the address of another one.
    localStorage.setItem("themeMode", "rocket");
    const view = renderApp("/en/posts/stars-volcanoes-childhood-curiosity");
    const user = userEvent.setup();
    expect(await waitForPostHeading("Looking up")).toBeInTheDocument();

    await selectTheme(user, "Light");
    expect(
      screen.getByRole("heading", { level: 1, name: "Between Stars and Volcanoes" }),
    ).toBeInTheDocument();
    view.unmount();

    renderApp("/en/posts/spacex-engineering-ambivalence");
    expect(
      await screen.findByRole("heading", { level: 2, name: "Index" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("does not mount a public article again when the reader passes through Space", async () => {
    localStorage.setItem("themeMode", "mountain");
    renderApp("/en/posts/jobify-workers-queues-nestjs");
    const user = userEvent.setup();

    const copyButtons = await screen.findAllByRole("button", { name: "Copy code" });
    expect(copyButtons.length).toBeGreaterThan(0);
    const firstBlock = copyButtons[0]!.closest("pre") ?? copyButtons[0]!.parentElement;
    expect(firstBlock).not.toBeNull();

    // Trail, then Space, then Light: Space reads posts with another access
    // scope, which used to swap the article for a new, unenhanced copy.
    const themes = screen.getByRole("radiogroup", { name: "Appearance" });
    within(themes).getByRole("radio", { name: "Trail" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(document.documentElement).toHaveAttribute("data-theme", "rocket");
    await user.keyboard("{ArrowRight}");
    expect(document.documentElement).toHaveAttribute("data-theme", "light");

    expect(firstBlock).toBeInTheDocument();
    expect(copyButtons[0]).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Copy code" })).toHaveLength(
      copyButtons.length,
    );
  });

  it("shows a tag as text when no public post carries it", async () => {
    localStorage.setItem("themeMode", "rocket");
    renderApp("/en/posts/stars-volcanoes-childhood-curiosity");

    const heading = await screen.findByRole("heading", {
      level: 1,
      name: "Between Stars and Volcanoes",
    });
    const tags = within(heading.closest("header")!).getByRole("list", {
      name: "Tags",
    });
    // Every tag of the article is listed.
    expect(
      within(tags).getAllByRole("listitem").map((item) => item.textContent),
    ).toEqual(["personal", "astronomy", "space", "volcanoes", "science"]);
    // "astronomy" exists on this transmission only: the list page, which
    // filters public posts, would answer "0 entries".
    expect(within(tags).queryByRole("link", { name: "astronomy" })).not.toBeInTheDocument();
    expect(within(tags).getByText("astronomy")).toHaveClass("post-hero-tag-plain");
    // A tag public posts share still opens the filtered list.
    for (const link of within(tags).queryAllByRole("link")) {
      expect(link.getAttribute("href")).toMatch(/^\/en\?tag=[a-z0-9%-]+#posts$/);
    }
  });

  it("preserves the active locale switch inside the Rocket logbook", async () => {
    localStorage.setItem("themeMode", "rocket");
    renderApp("/fr/posts/heavencraft-first-systems");
    const user = userEvent.setup();

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: /HeavenCraft : quand mon code/i,
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "English" }));

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: /HeavenCraft: When My Code Met Its First Real Players/i,
      }),
    ).toBeInTheDocument();
  });

  it("keeps global header links on the active French locale", async () => {
    renderApp("/fr");

    const navigation = await screen.findByRole("navigation", {
      name: "Navigation principale",
    });
    expect(within(navigation).getByRole("link", { name: "Thèmes" })).toHaveAttribute(
      "href",
      "/fr/topics",
    );
    expect(within(navigation).getByRole("link", { name: "À propos" })).toHaveAttribute(
      "href",
      "/fr/about",
    );
    expect(screen.getByRole("link", { name: "Le blog de Morgan" })).toHaveAttribute(
      "href",
      "/fr",
    );
  });

  it("keeps the French shell on the topics index", async () => {
    renderApp("/fr/topics");

    const navigation = await screen.findByRole("navigation", {
      name: "Navigation principale",
    });
    expect(within(navigation).getByRole("link", { name: "Thèmes" })).toHaveAttribute(
      "href",
      "/fr/topics",
    );
    expect(screen.getByRole("link", { name: "Le blog de Morgan" })).toHaveAttribute(
      "href",
      "/fr",
    );
    const themes = screen.getByRole("radiogroup", { name: "Apparence" });
    expect(
      within(themes)
        .getAllByRole("radio")
        .map((option) => (option as HTMLInputElement).labels?.[0]?.textContent),
    ).toEqual(["Clair", "Sombre", "Trail", "Espace"]);
  });

  it("shows a not-found page for an address that matches nothing", async () => {
    renderApp("/en/posts/this-post-does-not-exist");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /See all posts/ })).toHaveAttribute(
      "href",
      "/en",
    );
    // A miss must not be indexed under the address that produced it.
    await waitFor(() => {
      expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
        "content",
        "noindex,nofollow,noarchive",
      );
    });
  });

  it("keeps the header and the language on an unknown section", async () => {
    renderApp("/fr/nowhere");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Page introuvable" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Navigation principale" }),
    ).toBeInTheDocument();
  });

  it("adds the missing locale to an address instead of dropping it", async () => {
    renderApp("/about");

    expect(
      await screen.findByRole("heading", { level: 1, name: /About Morgan|À propos de Morgan/ }),
    ).toBeInTheDocument();
  });

  it("sets the document language from the route", async () => {
    renderApp("/fr/about");
    await screen.findByRole("heading", { level: 1, name: "À propos de Morgan" });
    await waitFor(() => expect(document.documentElement).toHaveAttribute("lang", "fr"));

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "English" }));

    await screen.findByRole("heading", { level: 1, name: "About Morgan" });
    await waitFor(() => expect(document.documentElement).toHaveAttribute("lang", "en"));
    expect(screen.getByRole("button", { name: "English" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("titles the home page with the site name once", async () => {
    renderApp("/en");
    await screen.findByRole("heading", { level: 2, name: "Index" });

    await waitFor(() => expect(document.title).toBe("Morgan's Blog"));
  });

  it("marks the current section in the primary navigation", async () => {
    renderApp("/en/topics");

    const navigation = await screen.findByRole("navigation", {
      name: "Primary navigation",
    });
    expect(within(navigation).getByRole("link", { name: "Topics" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(navigation).getByRole("link", { name: "About" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("offers a skip link to the page content", async () => {
    renderApp("/en/about");
    await screen.findByRole("heading", { level: 1, name: "About Morgan" });

    const user = userEvent.setup();
    await user.click(screen.getByRole("link", { name: "Skip to content" }));

    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("does not let a hovered card capture Enter pressed on another control", async () => {
    renderApp("/en");
    const firstPostCard = await findFirstPostCardLink();

    const user = userEvent.setup();
    await user.hover(firstPostCard);
    const navigation = screen.getByRole("navigation", { name: "Primary navigation" });
    within(navigation).getByRole("link", { name: "Topics" }).focus();
    await user.keyboard("{Enter}");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Topics" }),
    ).toBeInTheDocument();
  });

  it("opens and closes the table of contents from the keyboard", async () => {
    renderApp("/en/posts/postgresql-unique-nulls");
    await waitForPostHeading("The Plot Twist");

    const user = userEvent.setup();
    const toggle = await screen.findByRole("button", { name: "Table of Contents" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    toggle.focus();
    await user.keyboard("{Enter}");
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    await user.keyboard("{Escape}");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();

    await user.click(toggle);
    await user.click(screen.getByRole("link", { name: "The Plot Twist" }));
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("routes links between posts inside the app, in the active locale", async () => {
    renderApp("/fr/posts/idempotency-debounce-jobify-bullmq");

    // Written as "../posts/<slug>" in the article source.
    const internalLinks = await waitFor(
      () => {
        const links = within(screen.getByRole("article"))
          .getAllByRole("link")
          .filter(
            (link) =>
              link.getAttribute("href") === "/fr/posts/jobify-workers-queues-nestjs" &&
              !link.className,
          );
        expect(links.length).toBeGreaterThan(0);
        return links;
      },
      { timeout: lazyContentTimeout },
    );

    for (const link of internalLinks) {
      expect(link).not.toHaveAttribute("target");
    }
  });

  it("marks external article links as leaving the site", async () => {
    renderApp("/en/posts/postgresql-unique-nulls");
    await waitForPostHeading("The Plot Twist");

    const external = screen.getByRole("link", { name: "Unique Nulls Not Distinct" });
    expect(external).toHaveAttribute("target", "_blank");
    expect(external).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("names a code block that scrolls sideways in the language of the page", async () => {
    // jsdom lays nothing out: make every pre scroll sideways, as a long line
    // does on a phone.
    const style = document.createElement("style");
    style.textContent = "pre { overflow-x: auto; }";
    document.head.append(style);
    const geometry = (wide: number) =>
      function (this: HTMLElement) {
        return this.tagName === "PRE" ? wide : 0;
      };
    Object.defineProperty(HTMLElement.prototype, "scrollWidth", {
      configurable: true,
      get: geometry(900),
    });
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: geometry(320),
    });

    try {
      renderApp("/en/posts/jobify-workers-queues-nestjs");
      const english = await screen.findAllByRole("group", {
        name: "Code, scrolls sideways",
      });
      expect(english.length).toBeGreaterThan(0);
      for (const block of english) {
        expect(block.tagName).toBe("PRE");
        expect(block).toHaveAttribute("tabindex", "0");
      }

      const user = userEvent.setup();
      await user.click(screen.getByRole("button", { name: "Français" }));
      const french = await screen.findAllByRole("group", {
        name: "Code, défile horizontalement",
      });
      expect(french.length).toBe(english.length);
      expect(
        screen.queryAllByRole("group", { name: "Code, scrolls sideways" }),
      ).toEqual([]);
    } finally {
      style.remove();
      // Back to the getters jsdom defines on Element.prototype.
      Reflect.deleteProperty(HTMLElement.prototype, "scrollWidth");
      Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
    }
  });

  it("wraps article tables in a scroller that is a focusable, named group while they overflow", async () => {
    // jsdom lays nothing out: make every table wider than its wrapper, as a
    // wide table is on a phone.
    const geometry = (wide: number) =>
      function (this: HTMLElement) {
        return this.classList.contains("article-table-wrap") ? wide : 0;
      };
    Object.defineProperty(HTMLElement.prototype, "scrollWidth", {
      configurable: true,
      get: geometry(900),
    });
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: geometry(320),
    });

    try {
      renderApp("/en/posts/idempotency-debounce-jobify-bullmq");

      const wrappers = await screen.findAllByRole(
        "group",
        { name: "Table, scrolls sideways" },
        { timeout: lazyContentTimeout },
      );
      expect(wrappers).toHaveLength(document.querySelectorAll(".post-document table").length);
      for (const wrapper of wrappers) {
        expect(wrapper).toHaveClass("article-table-wrap");
        expect(wrapper).toHaveAttribute("tabindex", "0");
        expect(within(wrapper).getByRole("table")).toBeInTheDocument();
      }
      // Several tables in one article must not add as many landmarks.
      expect(
        screen.queryByRole("region", { name: "Table, scrolls sideways" }),
      ).not.toBeInTheDocument();
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, "scrollWidth");
      Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
    }
  });

  it("gives a table whose words do not fit the text column the wide measure of a figure", async () => {
    // The text column and the wrapper are 465px wide (761px window); the
    // table's narrowest layout needs 511px, and fits the wide measure.
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get(this: HTMLElement) {
        return this.matches(".post-document, .article-table-wrap") ? 465 : 0;
      },
    });
    Object.defineProperty(HTMLTableElement.prototype, "getBoundingClientRect", {
      configurable: true,
      value(this: HTMLTableElement) {
        const width = this.style.width === "min-content" ? 511 : 465;
        return { x: 0, y: 0, top: 0, left: 0, bottom: 0, right: width, width, height: 0 } as DOMRect;
      },
    });

    try {
      renderApp("/en/posts/idempotency-debounce-jobify-bullmq");

      const tables = await screen.findAllByRole("table", {}, { timeout: lazyContentTimeout });
      for (const table of tables) {
        expect(table.parentElement).toHaveClass("article-table-wrap", "article-wide");
        // The measurement leaves the table's own width alone.
        expect(table.style.width).toBe("");
      }
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
      Reflect.deleteProperty(HTMLTableElement.prototype, "getBoundingClientRect");
    }
  });

  it("adds no tab stop and no name for a table that fits its column", async () => {
    renderApp("/en/posts/idempotency-debounce-jobify-bullmq");

    const tables = await screen.findAllByRole("table", {}, { timeout: lazyContentTimeout });
    for (const table of tables) {
      const wrapper = table.parentElement;
      expect(wrapper).toHaveClass("article-table-wrap");
      expect(wrapper).not.toHaveClass("article-wide");
      expect(wrapper).not.toHaveAttribute("tabindex");
      expect(wrapper).not.toHaveAttribute("role");
      expect(wrapper).not.toHaveAttribute("aria-label");
    }
    expect(
      screen.queryByRole("group", { name: "Table, scrolls sideways" }),
    ).not.toBeInTheDocument();
  });
});
