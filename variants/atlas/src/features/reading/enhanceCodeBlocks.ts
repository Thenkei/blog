import type { LanguageFn } from "highlight.js";

type HighlightLanguageModule = {
  default: LanguageFn;
};

function languageFromClassName(block: HTMLElement): string | null {
  const languageClass = Array.from(block.classList).find((className) =>
    className.startsWith("language-"),
  );

  return languageClass?.slice("language-".length).toLowerCase() ?? null;
}

type OptionalLanguage = {
  load: () => Promise<HighlightLanguageModule>;
  /** Fence names that select this grammar, besides its own. */
  aliases?: readonly string[];
};

// Grammars only a few articles use. Each is fetched when a block on the page
// asks for it, so an article without Python does not download the Python one.
const optionalLanguages: Record<string, OptionalLanguage> = {
  python: {
    load: () => import("highlight.js/lib/languages/python"),
    aliases: ["py"],
  },
  css: {
    load: () => import("highlight.js/lib/languages/css"),
  },
  http: {
    load: () => import("highlight.js/lib/languages/http"),
  },
  xml: {
    load: () => import("highlight.js/lib/languages/xml"),
    aliases: ["html", "svg"],
  },
  hcl: {
    load: () => import("@core/reading/hclLanguage"),
    aliases: ["terraform", "tf"],
  },
};

// JSX is highlighted by the JavaScript and TypeScript grammars, which hand
// the markup to the XML one.
const JSX_LANGUAGES = new Set(["jsx", "tsx"]);

// Languages a block without a declared language may be detected as. Fixed, so
// a fence with no language renders the same whatever else is on the page.
const AUTO_DETECTED_LANGUAGES = [
  "javascript",
  "typescript",
  "sql",
  "json",
  "bash",
  "yaml",
  "handlebars",
  "plaintext",
];

function optionalLanguagesFor(blocks: HTMLElement[]): string[] {
  const requested = new Set(
    blocks
      .map(languageFromClassName)
      .filter((language): language is string => language !== null),
  );
  const needed = new Set<string>();

  for (const [name, { aliases = [] }] of Object.entries(optionalLanguages)) {
    if ([name, ...aliases].some((alias) => requested.has(alias))) {
      needed.add(name);
    }
  }
  if ([...requested].some((language) => JSX_LANGUAGES.has(language))) {
    needed.add("xml");
  }

  return [...needed];
}

async function highlightCodeBlocks(
  blocks: HTMLElement[],
  isCancelled: () => boolean,
): Promise<void> {
  if (blocks.length === 0) {
    return;
  }

  const optionalNames = optionalLanguagesFor(blocks);
  const [
    [{ default: hljs }, javascript, typescript, sql, json, bash, yaml, handlebars, plaintext],
    optionalModules,
  ] = await Promise.all([
    Promise.all([
      import("highlight.js/lib/core"),
      import("highlight.js/lib/languages/javascript") as Promise<HighlightLanguageModule>,
      import("highlight.js/lib/languages/typescript") as Promise<HighlightLanguageModule>,
      import("highlight.js/lib/languages/sql") as Promise<HighlightLanguageModule>,
      import("highlight.js/lib/languages/json") as Promise<HighlightLanguageModule>,
      import("highlight.js/lib/languages/bash") as Promise<HighlightLanguageModule>,
      import("highlight.js/lib/languages/yaml") as Promise<HighlightLanguageModule>,
      import("highlight.js/lib/languages/handlebars") as Promise<HighlightLanguageModule>,
      import("highlight.js/lib/languages/plaintext") as Promise<HighlightLanguageModule>,
    ]),
    Promise.all(
      optionalNames.flatMap((name) => {
        const language = optionalLanguages[name];
        return language ? [language.load().then((module) => ({ name, module }))] : [];
      }),
    ),
  ]);

  if (isCancelled()) {
    return;
  }

  hljs.configure({ languages: AUTO_DETECTED_LANGUAGES });
  hljs.registerLanguage("javascript", javascript.default);
  hljs.registerLanguage("js", javascript.default);
  hljs.registerLanguage("jsx", javascript.default);
  hljs.registerLanguage("typescript", typescript.default);
  hljs.registerLanguage("ts", typescript.default);
  hljs.registerLanguage("tsx", typescript.default);
  hljs.registerLanguage("sql", sql.default);
  hljs.registerLanguage("json", json.default);
  hljs.registerLanguage("bash", bash.default);
  hljs.registerLanguage("sh", bash.default);
  hljs.registerLanguage("shell", bash.default);
  hljs.registerLanguage("yaml", yaml.default);
  hljs.registerLanguage("yml", yaml.default);
  hljs.registerLanguage("handlebars", handlebars.default);
  hljs.registerLanguage("hbs", handlebars.default);
  hljs.registerLanguage("text", plaintext.default);
  hljs.registerLanguage("plaintext", plaintext.default);

  for (const { name, module } of optionalModules) {
    hljs.registerLanguage(name, module.default);
    for (const alias of optionalLanguages[name]?.aliases ?? []) {
      hljs.registerLanguage(alias, module.default);
    }
  }

  blocks.forEach((block) => {
    if (isCancelled()) {
      return;
    }

    const language = languageFromClassName(block);

    // Content can contain a language that this small client bundle does not
    // know yet. Leave it as readable source instead of making Highlight.js
    // emit a warning and falling back implicitly.
    if (language && !hljs.getLanguage(language)) {
      return;
    }

    try {
      block.removeAttribute("data-highlighted");
      hljs.highlightElement(block);
    } catch (error) {
      console.error("Failed to highlight code block", { language, error });
    }
  });
}

type EnhanceCodeBlocksOptions = {
  /** Accessible name of a code block that scrolls sideways. */
  scrollRegionLabel?: string | undefined;
  /**
   * Class given to the `pre` of a block whose longest line is wider than its
   * column, so the stylesheet can give it more room (the article passes
   * `article-wide`); taken back once the line fits the column again.
   */
  wideClass?: string | undefined;
};

const SCROLLING_OVERFLOW = new Set(["auto", "scroll"]);

function isScrolledSideways(element: HTMLElement): boolean {
  return (
    SCROLLING_OVERFLOW.has(window.getComputedStyle(element).overflowX) &&
    element.scrollWidth > element.clientWidth + 1
  );
}

/**
 * Width of the longest line of a block, whatever the width of its box (the
 * lines do not wrap); null where the browser lays nothing out.
 */
function longestLineWidth(code: HTMLElement): number | null {
  if (typeof document.createRange !== "function") {
    return null;
  }
  const range = document.createRange();
  if (typeof range.getBoundingClientRect !== "function") {
    return null;
  }
  range.selectNodeContents(code);
  const width = range.getBoundingClientRect().width;
  return width > 0 ? width : null;
}

/**
 * The width a block has in the column: its parent's, at most the reading
 * measure (`--measure`) when the stylesheet sets one.
 */
function columnWidth(pre: HTMLElement): number | null {
  const parent = pre.parentElement;
  if (!parent || parent.clientWidth <= 0) {
    return null;
  }
  const measure = Number.parseFloat(
    window.getComputedStyle(pre).getPropertyValue("--measure"),
  );
  return Number.isFinite(measure) && measure > 0
    ? Math.min(parent.clientWidth, measure)
    : parent.clientWidth;
}

export type ScrollEdges = "start" | "end" | "both" | null;

/** Which edges of an element that scrolls sideways have content past them. */
export function readScrollEdges(element: HTMLElement): ScrollEdges {
  const room = element.scrollWidth - element.clientWidth;
  const left = element.scrollLeft;
  const start = room > 1 && left > 1;
  const end = room > 1 && left < room - 1;
  return start && end ? "both" : start ? "start" : end ? "end" : null;
}

/** Writes what `readScrollEdges` read as `data-more`, only when it changed. */
export function writeScrollEdges(element: HTMLElement, more: ScrollEdges): void {
  if (more === null) {
    delete element.dataset.more;
  } else if (element.dataset.more !== more) {
    element.dataset.more = more;
  }
}

/**
 * Which edges of a block that scrolls sideways have code past them:
 * `data-more` is "start", "end" or "both" (the stylesheet fades those
 * edges, so a line cut by the edge shows that it goes on), and is absent
 * when the whole line is in view. Tables use the same marks
 * (`enhanceTables`).
 */
export function markScrollEdges(element: HTMLElement): void {
  writeScrollEdges(element, readScrollEdges(element));
}

/**
 * A line of code longer than the column scrolls sideways instead of wrapping.
 * That scroll has to be reachable without a pointer, so the element that
 * really scrolls (the `pre`, or its `code` when the stylesheet scrolls that
 * one) becomes a named, focusable group. Only while it overflows: a block
 * that fits adds no tab stop. A group and not a region: an article can hold
 * several, and each named region would be one more landmark with the same
 * name. The edges with code past them are marked (`markScrollEdges`) when
 * the block scrolls or changes size.
 *
 * With `wideClass`, a block whose longest line is wider than its column
 * first asks for more room; it scrolls only if the line is wider still.
 */
function watchScrollableCodeBlocks(
  codeBlocks: HTMLElement[],
  label: string | undefined,
  wideClass: string | undefined,
): { update: () => void; stop: () => void } {
  if (codeBlocks.length === 0) {
    return { update: () => {}, stop: () => {} };
  }

  const marked = new Map<HTMLElement, () => void>();
  const widened = new Set<HTMLElement>();

  const mark = (element: HTMLElement) => {
    if (!marked.has(element)) {
      const onScroll = () => markScrollEdges(element);
      marked.set(element, onScroll);
      element.addEventListener("scroll", onScroll, { passive: true });
      element.tabIndex = 0;
      if (label) {
        element.setAttribute("role", "group");
        element.setAttribute("aria-label", label);
      }
    }
    markScrollEdges(element);
  };

  const unmark = (element: HTMLElement) => {
    const onScroll = marked.get(element);
    if (!onScroll) {
      return;
    }
    marked.delete(element);
    element.removeEventListener("scroll", onScroll);
    delete element.dataset.more;
    element.removeAttribute("tabindex");
    if (label) {
      element.removeAttribute("role");
      element.removeAttribute("aria-label");
    }
  };

  // The decision reads the lines and the column, never the block's own
  // width, so widening a block cannot undo itself.
  const widen = (code: HTMLElement) => {
    const pre = code.parentElement;
    if (!wideClass || !(pre instanceof HTMLElement)) {
      return;
    }
    const line = longestLineWidth(code);
    const column = columnWidth(pre);
    if (line === null || column === null) {
      return;
    }
    if (line > column + 1) {
      widened.add(pre);
      pre.classList.add(wideClass);
    } else if (widened.delete(pre)) {
      pre.classList.remove(wideClass);
    }
  };

  const update = () => {
    for (const code of codeBlocks) {
      widen(code);
      const candidates = [code, code.parentElement].filter(
        (element): element is HTMLElement => element instanceof HTMLElement,
      );
      const scroller = candidates.find(isScrolledSideways);
      for (const candidate of candidates) {
        if (candidate === scroller) {
          mark(candidate);
        } else {
          unmark(candidate);
        }
      }
    }
  };

  update();

  let stopped = false;
  // The code font is narrower or wider than its fallback.
  void document.fonts?.ready.then(() => {
    if (!stopped) {
      update();
    }
  });

  const observer =
    typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(() => {
          if (!stopped) {
            update();
          }
        });
  if (observer) {
    for (const code of codeBlocks) {
      observer.observe(code);
      if (code.parentElement) {
        observer.observe(code.parentElement);
      }
    }
  }

  return {
    update: () => {
      if (!stopped) {
        update();
      }
    },
    stop: () => {
      stopped = true;
      observer?.disconnect();
      [...marked.keys()].forEach(unmark);
      if (wideClass) {
        widened.forEach((pre) => pre.classList.remove(wideClass));
      }
      widened.clear();
    },
  };
}

export function enhanceCodeBlocks(
  article: HTMLElement,
  { scrollRegionLabel, wideClass }: EnhanceCodeBlocksOptions = {},
): () => void {
  let cancelled = false;
  const codeBlocks = Array.from(article.querySelectorAll<HTMLElement>("pre code"));
  const scrollWatch = watchScrollableCodeBlocks(
    codeBlocks,
    scrollRegionLabel,
    wideClass,
  );

  void highlightCodeBlocks(codeBlocks, () => cancelled)
    // Highlighting gives the code a class, and the stylesheet may scroll a
    // highlighted `code` where it scrolled the `pre` before: look again at
    // which of the two scrolls. A resize would not always report it.
    .then(scrollWatch.update)
    .catch((error) => {
      if (!cancelled) {
        const message = error instanceof Error ? error.message : String(error);
        console.error("Failed to enhance article code blocks", { message });
      }
    });

  return () => {
    cancelled = true;
    scrollWatch.stop();
  };
}
