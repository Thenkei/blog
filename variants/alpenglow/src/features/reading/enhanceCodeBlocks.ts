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
};

const SCROLLING_OVERFLOW = new Set(["auto", "scroll"]);

function isScrolledSideways(element: HTMLElement): boolean {
  return (
    SCROLLING_OVERFLOW.has(window.getComputedStyle(element).overflowX) &&
    element.scrollWidth > element.clientWidth + 1
  );
}

/**
 * A line of code longer than the column scrolls sideways instead of wrapping.
 * That scroll has to be reachable without a pointer, so the element that
 * really scrolls (the `pre`, or its `code` when the stylesheet scrolls that
 * one) becomes a named, focusable group. Only while it overflows: a block
 * that fits adds no tab stop. A group and not a region: an article can hold
 * several, and each named region would be one more landmark with the same
 * name.
 */
function watchScrollableCodeBlocks(
  codeBlocks: HTMLElement[],
  label: string | undefined,
): { update: () => void; stop: () => void } {
  if (codeBlocks.length === 0) {
    return { update: () => {}, stop: () => {} };
  }

  const marked = new Set<HTMLElement>();

  const mark = (element: HTMLElement) => {
    if (marked.has(element)) {
      return;
    }
    marked.add(element);
    element.tabIndex = 0;
    if (label) {
      element.setAttribute("role", "group");
      element.setAttribute("aria-label", label);
    }
  };

  const unmark = (element: HTMLElement) => {
    if (!marked.delete(element)) {
      return;
    }
    element.removeAttribute("tabindex");
    if (label) {
      element.removeAttribute("role");
      element.removeAttribute("aria-label");
    }
  };

  const update = () => {
    for (const code of codeBlocks) {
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
      [...marked].forEach(unmark);
    },
  };
}

export function enhanceCodeBlocks(
  article: HTMLElement,
  { scrollRegionLabel }: EnhanceCodeBlocksOptions = {},
): () => void {
  let cancelled = false;
  const codeBlocks = Array.from(article.querySelectorAll<HTMLElement>("pre code"));
  const scrollWatch = watchScrollableCodeBlocks(codeBlocks, scrollRegionLabel);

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
