import { useEffect, type RefObject } from "react";
import { useTranslation } from "react-i18next";

type CopyLinkButtonsProps = {
  articleRef: RefObject<HTMLElement | null>;
  contentKey: string;
};

type CopyButtonOptions = {
  className: string;
  label: string;
  getValue: () => string;
  icon: "link" | "code";
};

type CopyIcon = CopyButtonOptions["icon"] | "check" | "alert";

// Line icons on the 16px grid of the other icons of the site; the stylesheet
// sizes and strokes them (`.copy-icon` in article.css).
const ICON_PATHS: Record<CopyIcon, readonly string[]> = {
  link: [
    "M7 9a2.5 2.5 0 0 0 3.54 0l2.12-2.12a2.5 2.5 0 0 0-3.54-3.54L8.06 4.4",
    "M9 7a2.5 2.5 0 0 0-3.54 0L3.34 9.12a2.5 2.5 0 0 0 3.54 3.54l1.06-1.06",
  ],
  code: ["M5.5 5.5H13V13H5.5Z", "M3 10.5V3h7.5"],
  check: ["M3 8.5 6.5 12 13 4.5"],
  alert: ["M8 2.5 14 13H2Z", "M8 6.5v3", "M8 11.25h.01"],
};

function createIcon(kind: CopyIcon): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("class", "copy-icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.dataset.copyIcon = kind;

  ICON_PATHS[kind].forEach((pathData) => {
    const element = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "path",
    );
    element.setAttribute("d", pathData);
    svg.append(element);
  });

  return svg;
}

/** The language a fenced block declares (`ts`, `sql`, ...), if it is code. */
function codeLanguageOf(block: HTMLElement): string | null {
  const code = block.querySelector("code");
  const languageClass = code
    ? Array.from(code.classList).find((name) => name.startsWith("language-"))
    : undefined;
  const language = languageClass?.slice("language-".length).toLowerCase();
  return language && language !== "text" && language !== "plaintext"
    ? language
    : null;
}

async function copyText(value: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  textarea.setAttribute("aria-hidden", "true");
  document.body.append(textarea);
  textarea.select();

  try {
    if (!document.execCommand("copy")) {
      throw new Error("The browser rejected the copy command.");
    }
  } finally {
    textarea.remove();
  }
}

function createCopyButton(
  options: CopyButtonOptions,
  copiedLabel: string,
  failedLabel: string,
  scheduleReset: (callback: () => void) => void,
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `copy-link-button ${options.className}`;
  button.setAttribute("aria-label", options.label);

  const label = document.createElement("span");
  label.className = "copy-link-button-label";
  label.textContent = options.label;
  label.setAttribute("aria-live", "polite");

  const setState = (state: "idle" | "copied" | "failed") => {
    const stateLabel = state === "copied"
      ? copiedLabel
      : state === "failed"
        ? failedLabel
        : options.label;
    const icon = state === "copied"
      ? "check"
      : state === "failed"
        ? "alert"
        : options.icon;

    label.textContent = stateLabel;
    button.setAttribute("aria-label", stateLabel);
    button.replaceChildren(createIcon(icon), label);

    if (state === "idle") delete button.dataset.copyState;
    else button.dataset.copyState = state;
  };

  setState("idle");

  button.addEventListener("click", () => {
    if (button.disabled) return;

    button.disabled = true;
    void copyText(options.getValue())
      .then(() => {
        setState("copied");
        scheduleReset(() => {
          setState("idle");
          button.disabled = false;
        });
      })
      .catch(() => {
        setState("failed");
        scheduleReset(() => {
          setState("idle");
          button.disabled = false;
        });
      });
  });

  return button;
}

function ensureUniqueId(
  target: HTMLElement,
  fallback: string,
  usedIds: Set<string>,
): string {
  const base = target.id || fallback;
  let id = base;
  let suffix = 2;

  while (
    usedIds.has(id) ||
    (document.getElementById(id) && document.getElementById(id) !== target)
  ) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }

  target.id = id;
  usedIds.add(id);
  return id;
}

function buildSectionUrl(id: string): string {
  const url = new URL(window.location.href);
  url.hash = id;
  return url.toString();
}

function getCurrentHashId(): string {
  const encodedHash = window.location.hash.slice(1);

  try {
    return decodeURIComponent(encodedHash);
  } catch {
    return encodedHash;
  }
}

export function CopyLinkButtons({ articleRef, contentKey }: CopyLinkButtonsProps) {
  const { t } = useTranslation();

  useEffect(() => {
    // The text of the article only, not the headings of its end (next
    // recommended, related posts), and nothing while the text loads or when
    // it could not be loaded.
    const contentRoot = articleRef.current?.querySelector<HTMLElement>(
      ".post-document:not(.post-load-error)",
    );
    if (!contentRoot) return;

    const timers = new Set<number>();
    const scheduleReset = (callback: () => void) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        callback();
      }, 1400);
      timers.add(timer);
    };

    const usedIds = new Set<string>();
    const originalHeadingAriaLabels = new Map<HTMLElement, string | null>();
    const addedCodeBlockClass = new Set<HTMLElement>();
    const headings = Array.from(contentRoot.querySelectorAll<HTMLElement>("h2"));
    headings.forEach((heading, index) => {
      const id = ensureUniqueId(heading, `section-${index + 1}`, usedIds);
      originalHeadingAriaLabels.set(
        heading,
        heading.getAttribute("aria-label"),
      );
      heading.setAttribute("aria-label", heading.textContent?.trim() ?? "");
      heading.classList.add("copy-link-heading");

      const button = createCopyButton(
        {
          className: "copy-section-button",
          label: t("ui.copyLink"),
          icon: "link",
          getValue: () => buildSectionUrl(id),
        },
        t("ui.copied"),
        t("ui.copyFailed"),
        scheduleReset,
      );
      button.dataset.copyTargetId = id;
      heading.append(button);
    });

    const linkedHeading = headings.find((heading) => heading.id === getCurrentHashId());
    linkedHeading?.scrollIntoView({ block: "start" });

    const codeBlocks = Array.from(contentRoot.querySelectorAll<HTMLElement>("pre"));
    const labelledCodeBlocks = new Set<HTMLElement>();
    codeBlocks.forEach((block) => {
      if (!block.classList.contains("copy-code-block")) {
        block.classList.add("copy-code-block");
        addedCodeBlockClass.add(block);
      }

      // The head of the block names the language beside its copy button.
      const language = codeLanguageOf(block);
      if (language && !block.dataset.codeLanguage) {
        block.dataset.codeLanguage = language;
        labelledCodeBlocks.add(block);
      }

      const button = createCopyButton(
        {
          className: "copy-code-button",
          label: t("ui.copyCode"),
          icon: "code",
          getValue: () => block.querySelector("code")?.textContent ?? "",
        },
        t("ui.copied"),
        t("ui.copyFailed"),
        scheduleReset,
      );
      // Before the code: the button sits in the head row above it, and the
      // Tab key follows what the reader sees.
      block.prepend(button);
    });

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      contentRoot.querySelectorAll(".copy-link-button").forEach((button) => button.remove());
      contentRoot.querySelectorAll(".copy-link-heading").forEach((heading) => {
        heading.classList.remove("copy-link-heading");
      });
      originalHeadingAriaLabels.forEach((ariaLabel, heading) => {
        if (ariaLabel === null) heading.removeAttribute("aria-label");
        else heading.setAttribute("aria-label", ariaLabel);
      });
      addedCodeBlockClass.forEach((block) => {
        block.classList.remove("copy-code-block");
      });
      labelledCodeBlocks.forEach((block) => {
        delete block.dataset.codeLanguage;
      });
    };
  }, [articleRef, contentKey, t]);

  return null;
}
