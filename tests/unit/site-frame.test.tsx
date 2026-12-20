import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import i18n from "../../src/i18n/config";
import { ArticleLoadError, PageLoadError } from "../../src/app/LoadErrorBoundary";
import { ThemeProvider } from "../../src/app/providers/ThemeProvider";
import { AboutPage } from "../../src/features/about/AboutPage";
import { NotFoundPage } from "../../src/features/not-found/NotFoundPage";
import { topics } from "../../src/features/posts/content/topics";
import { GlobalHeader } from "../../src/shared/components/GlobalHeader";
import { SiteFooter } from "../../src/shared/components/SiteFooter";
import { typesetText } from "../../src/features/posts/typesetText";

type Locale = "en" | "fr";

// The frame as the router lays it out: header, one page, footer, under a
// route that carries the locale. `appLanguage` is the language i18next holds
// when the frame is drawn: the router makes it follow the address, one effect
// after the first render.
async function renderFrame(
  locale: Locale,
  page: ReactNode = null,
  { appLanguage = locale }: { appLanguage?: Locale } = {},
) {
  localStorage.setItem("themeMode", "light");
  await i18n.changeLanguage(appLanguage);

  return render(
    <HelmetProvider>
      <ThemeProvider>
        <MemoryRouter initialEntries={[`/${locale}/about`]}>
          <Routes>
            <Route
              path="/:locale/*"
              element={
                <>
                  <GlobalHeader />
                  {page}
                  <SiteFooter />
                </>
              }
            />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    </HelmetProvider>,
  );
}

describe("the frame of every page", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sets its strings with the index's typesetter: the typographic apostrophe, and nothing else", async () => {
    // The frame draws its strings through `typesetText`, as the index and the
    // article draw their titles: one typesetter for the whole site.
    expect(typesetText("Morgan's Blog", "en")).toBe("Morgan\u2019s Blog");
    expect(typesetText("n'a pas pu, l'atlas", "fr")).toBe("n\u2019a pas pu, l\u2019atlas");
    expect(typesetText("Le blog de Morgan", "fr")).toBe("Le blog de Morgan");
    expect(typesetText("d'affichage\u00a0: Clair", "fr")).toBe("d\u2019affichage\u00a0: Clair");

    // Drawn: the French titles of the about page, character for character.
    await renderFrame("fr", <AboutPage locale="fr" />);
    const main = screen.getByRole("main");
    expect(
      within(main)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual([
      "Systèmes wealth tech",
      "Plateformes d\u2019ingénierie",
      "Delivery natif à l\u2019IA",
    ]);
  });

  it("starts the keyboard on the skip link and gives each control of the header one stop", async () => {
    const user = userEvent.setup();
    await renderFrame("en");

    const header = screen.getByRole("banner");
    const navigation = within(header).getByRole("navigation", { name: "Primary navigation" });
    const stops = [
      within(header).getByRole("link", { name: "Skip to content" }),
      within(header).getByRole("link", { name: "Morgan\u2019s Blog" }),
      within(navigation).getByRole("link", { name: "Topics" }),
      within(navigation).getByRole("link", { name: "About" }),
      // The four themes are one stop: the checked radio.
      within(header).getByRole("radio", { name: "Light" }),
      within(header).getByRole("button", { name: "English" }),
      within(header).getByRole("button", { name: "Français" }),
    ];

    for (const stop of stops) {
      await user.tab();
      expect(stop).toHaveFocus();
    }

    // Nothing else in the header takes the focus: the next stop is past it.
    await user.tab();
    expect(header).not.toContainElement(document.activeElement as HTMLElement);
  });

  it("speaks the language of the address before the app's language has followed", async () => {
    // A French address opened in a browser set to English: i18next still
    // holds English when the header and the footer are first drawn.
    await renderFrame("fr", null, { appLanguage: "en" });
    expect(i18n.language).toBe("en");

    const header = screen.getByRole("banner");
    expect(within(header).getByRole("link", { name: "Aller au contenu" })).toBeInTheDocument();
    expect(within(header).getByRole("link", { name: "Le blog de Morgan" })).toHaveAttribute(
      "href",
      "/fr",
    );
    expect(
      within(within(header).getByRole("navigation", { name: "Navigation principale" }))
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["Thèmes", "/fr/topics"],
      ["À propos", "/fr/about"],
    ]);
    expect(
      within(within(header).getByRole("radiogroup", { name: "Apparence" }))
        .getAllByRole("radio")
        .map((radio) => radio.closest("label")?.getAttribute("title")),
    ).toEqual(["Clair", "Sombre", "Trail", "Espace"]);
    const languages = within(header).getByRole("group", { name: "Langue" });
    expect(within(languages).getByRole("button", { name: "Français" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(languages).getByRole("button", { name: "English" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByRole("navigation", { name: "Thèmes" })).toBeInTheDocument();
    expect(within(footer).getByRole("list", { name: "Ailleurs" })).toBeInTheDocument();
    expect(within(footer).getByRole("link", { name: "À propos de Morgan" })).toHaveAttribute(
      "href",
      "/fr/about",
    );
    expect(footer).toHaveTextContent(`© ${new Date().getFullYear()} Le blog de Morgan.`);
    expect(footer).toHaveTextContent("Composé en Source Serif 4 et IBM Plex Mono.");

    // The frame did not change the app's language: that is the router's work.
    expect(i18n.language).toBe("en");
  });

  it("names each theme glyph: a native radio in one group, with its name as the tooltip", async () => {
    await renderFrame("fr");

    const group = screen.getByRole("radiogroup", { name: "Apparence" });
    const radios = within(group).getAllByRole<HTMLInputElement>("radio");

    expect(radios.map((radio) => radio.value)).toEqual(["light", "dark", "mountain", "rocket"]);
    expect(new Set(radios.map((radio) => radio.name)).size).toBe(1);
    expect(radios.map((radio) => radio.closest("label")?.getAttribute("title"))).toEqual([
      "Clair",
      "Sombre",
      "Trail",
      "Espace",
    ]);
    // The glyph is decoration; the name is text, in the label.
    for (const radio of radios) {
      const label = radio.closest("label");
      expect(label?.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
      expect(label?.querySelector(".theme-switcher-label")?.textContent).toBe(
        label?.getAttribute("title"),
      );
    }
    expect(radios.filter((radio) => radio.checked).map((radio) => radio.value)).toEqual(["light"]);
  });

  it("closes the page with the colophon: the topics, where else to find the author, how it is set", async () => {
    await renderFrame("en");

    const footer = screen.getByRole("contentinfo");

    const topicLinks = within(
      within(footer).getByRole("navigation", { name: "Topics" }),
    ).getAllByRole("link");
    expect(topicLinks.map((link) => link.getAttribute("href"))).toEqual(
      topics.map((topic) => `/en/topics/${topic.slug}`),
    );
    expect(topicLinks.map((link) => link.textContent)).toEqual(
      topics.map((topic) => topic.title.en),
    );

    const elsewhere = within(within(footer).getByRole("list", { name: "Elsewhere" })).getAllByRole(
      "link",
    );
    expect(elsewhere.map((link) => link.textContent)).toEqual(["GitHub", "LinkedIn", "RSS feed"]);
    const [github, linkedin, feed] = elsewhere;
    for (const profile of [github, linkedin]) {
      expect(profile?.getAttribute("href")).toMatch(/^https:\/\//);
      expect(profile).toHaveAttribute("target", "_blank");
      expect(profile).toHaveAttribute("rel", "noopener noreferrer");
    }
    // One feed per language, served from the site's base path.
    expect(feed).toHaveAttribute("href", `${import.meta.env.BASE_URL}rss.xml`);
    expect(feed).toHaveAttribute("type", "application/rss+xml");
    expect(feed).not.toHaveAttribute("target");

    expect(within(footer).getByRole("link", { name: "About Morgan" })).toHaveAttribute(
      "href",
      "/en/about",
    );
    // The footer names the site in text: the header holds the page's only
    // link named after it.
    expect(within(footer).getByText("Morgan\u2019s Blog")).toBeInTheDocument();
    expect(within(footer).queryByRole("link", { name: "Morgan\u2019s Blog" })).toBeNull();
    expect(screen.getAllByRole("link", { name: "Morgan\u2019s Blog" })).toHaveLength(1);

    expect(footer).toHaveTextContent(`© ${new Date().getFullYear()} Morgan\u2019s Blog.`);
    expect(footer).toHaveTextContent(
      "Set in Source Serif 4 and IBM Plex Mono. Four themes: Light, Dark, Trail, Space.",
    );
  });

  it("writes the colophon in French, with the French feed", async () => {
    await renderFrame("fr");

    const footer = screen.getByRole("contentinfo");

    const topicLinks = within(
      within(footer).getByRole("navigation", { name: "Thèmes" }),
    ).getAllByRole("link");
    expect(topicLinks.map((link) => link.getAttribute("href"))).toEqual(
      topics.map((topic) => `/fr/topics/${topic.slug}`),
    );
    expect(topicLinks.map((link) => link.textContent)).toEqual(
      topics.map((topic) => topic.title.fr),
    );

    const elsewhere = within(within(footer).getByRole("list", { name: "Ailleurs" })).getAllByRole(
      "link",
    );
    expect(elsewhere.map((link) => link.textContent)).toEqual(["GitHub", "LinkedIn", "Flux RSS"]);
    expect(elsewhere[2]).toHaveAttribute("href", `${import.meta.env.BASE_URL}rss.fr.xml`);

    expect(within(footer).getByRole("link", { name: "À propos de Morgan" })).toHaveAttribute(
      "href",
      "/fr/about",
    );
    expect(footer).toHaveTextContent(`© ${new Date().getFullYear()} Le blog de Morgan.`);
    // Character for character: the typographic apostrophe, and the no-break
    // space that keeps the colon on the line of its word.
    expect(footer.querySelector(".site-footer-colophon-note")?.textContent).toBe(
      "Composé en Source Serif 4 et IBM Plex Mono. Quatre thèmes d\u2019affichage\u00a0: Clair, Sombre, Trail, Espace.",
    );
  });

  it("stands in for a page that did not load with an alert, a retry and a way home", async () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    const user = userEvent.setup();
    await renderFrame("fr", <PageLoadError />);

    const main = screen.getByRole("main");
    const alert = within(main).getByRole("alert");

    expect(
      within(alert).getByRole("heading", { level: 1, name: "Cette page ne s\u2019est pas chargée" }),
    ).toBeInTheDocument();
    expect(alert).toHaveTextContent("Une partie de la page n\u2019a pas pu être téléchargée.");
    expect(within(alert).getByRole("link", { name: "Voir tous les articles" })).toHaveAttribute(
      "href",
      "/fr",
    );
    // The plate of the interrupted course is decoration.
    expect(alert.querySelector("svg.off-course")).toHaveAttribute("data-variant", "broken");
    expect(alert.querySelector("svg.off-course")).toHaveAttribute("aria-hidden", "true");
    // The tab is named after the state, in the language of the address, and
    // the state is not indexed.
    await waitFor(() => {
      expect(document.title).toBe("Cette page ne s'est pas chargée | Le blog de Morgan");
    });
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      "content",
      expect.stringContaining("noindex"),
    );

    const retry = within(alert).getByRole("button", { name: "Recharger la page" });
    expect(retry).toHaveAttribute("type", "button");
    expect(reload).not.toHaveBeenCalled();
    await user.click(retry);
    expect(reload).toHaveBeenCalledOnce();
  });

  it("stands in for an article body that did not load, with the same retry", async () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    const user = userEvent.setup();
    await renderFrame("en", <ArticleLoadError />);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(
      "Part of the page could not be downloaded. The connection may have dropped, or the blog was updated while this tab was open.",
    );
    // The header of the article did load: no second title, no link away.
    expect(within(alert).queryByRole("heading")).toBeNull();
    expect(within(alert).queryByRole("link")).toBeNull();

    await user.click(within(alert).getByRole("button", { name: "Reload the page" }));
    expect(reload).toHaveBeenCalledOnce();
  });

  it("sets the not-found page as a title page with two ways back in", async () => {
    await renderFrame("en", <NotFoundPage locale="en" path="/en/nowhere" />);

    const main = screen.getByRole("main");

    expect(within(main).getByText("404")).toBeInTheDocument();
    expect(
      within(main).getByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeInTheDocument();
    expect(main).toHaveTextContent("This address does not match any page on the blog.");
    expect(
      within(main)
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["See all posts", "/en"],
      ["All topics", "/en/topics"],
    ]);
    // Nothing went wrong on the reader's side: this page is not an alert.
    expect(within(main).queryByRole("alert")).toBeNull();
    expect(main.querySelector("svg.off-course")).toHaveAttribute("data-variant", "lost");
    expect(main.querySelector("svg.off-course")).toHaveAttribute("aria-hidden", "true");
  });

  it("keeps the personal row of the about page for Space", async () => {
    const user = userEvent.setup();
    await renderFrame("en", <AboutPage locale="en" />);

    const main = screen.getByRole("main");
    const sectionNames = () =>
      within(main)
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent);

    expect(within(main).getByRole("heading", { level: 1, name: "About Morgan" })).toBeInTheDocument();
    expect(sectionNames()).toEqual(["Current focus", "Selected projects", "Find me"]);
    expect(within(main).queryByRole("link", { name: "Open the logbook" })).toBeNull();

    await user.click(screen.getByRole("radio", { name: "Space" }));

    expect(sectionNames()).toEqual([
      "Current focus",
      "A few more coordinates",
      "Selected projects",
      "Find me",
    ]);
    expect(within(main).getByText("Personal signal")).toBeInTheDocument();
    expect(within(main).getByRole("link", { name: "Open the logbook" })).toHaveAttribute(
      "href",
      "/en#rocket-logbook",
    );

    await user.click(screen.getByRole("radio", { name: "Trail" }));

    expect(sectionNames()).toEqual(["Current focus", "Selected projects", "Find me"]);
    expect(within(main).queryByRole("link", { name: "Open the logbook" })).toBeNull();
  });
});
