import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRef, useState } from "react";
import "../../src/i18n/config";
import {
  ThemeProvider,
  type ThemeMode,
  useTheme,
} from "../../src/app/providers/ThemeProvider";
import {
  COMPACT_READING_QUERY,
  ReadingProgressBar,
} from "../../src/features/reading/ReadingProgressBar";
import { TRAIL_BAND_TRACE } from "../../src/features/reading/MountainReadingProgress";
import { SPACE_BAND_TRACE } from "../../src/features/reading/RocketReadingProgress";
import { TableOfContents } from "../../src/features/reading/TableOfContents";
import {
  ascentAltitudeKm,
  computeTrailReadingState,
} from "../../src/features/reading/readingProgressState";
import { createReadingStore } from "../../src/features/reading/readingStore";
import { TRAIL_PROFILE } from "../../src/shared/components/parallax/mountainRoute";

const ARTICLE_TOP = 500;
const ARTICLE_HEIGHT = 2400;

function mountScrollableArticleRect(article: HTMLElement) {
  Object.defineProperty(article, "getBoundingClientRect", {
    configurable: true,
    value: () => {
      const top = ARTICLE_TOP - window.scrollY;
      return {
        top,
        bottom: top + ARTICLE_HEIGHT,
        left: 0,
        right: 900,
        width: 900,
        height: ARTICLE_HEIGHT,
        x: 0,
        y: top,
        toJSON: () => ({}),
      };
    },
  });
}

function ProgressHarness() {
  const articleRef = useRef<HTMLElement | null>(null);

  return (
    <>
      <article
        ref={(element) => {
          articleRef.current = element;
          if (element) {
            mountScrollableArticleRect(element);
          }
        }}
      >
        content
      </article>
      <ReadingProgressBar articleRef={articleRef} contentKey="post:test" />
    </>
  );
}

function renderProgress(theme: ThemeMode) {
  localStorage.setItem("themeMode", theme);
  return render(
    <ThemeProvider>
      <ProgressHarness />
    </ThemeProvider>,
  );
}

function ProgressThemeSwitchHarness() {
  const { setThemeMode } = useTheme();

  return (
    <>
      <button type="button" onClick={() => setThemeMode("mountain")}>
        Mountain
      </button>
      <ProgressHarness />
    </>
  );
}

function scrollTo(y: number) {
  window.scrollY = y;
  window.dispatchEvent(new Event("scroll"));
}

function readout(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll(".reading-band-readout .reading-band-value"),
  ).map((value) => value.textContent);
}

function carriage(container: HTMLElement) {
  return container.querySelector<HTMLElement>(".reading-band-carriage")?.style
    .transform;
}

describe("ReadingProgressBar", () => {
  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      writable: true,
      value: 1000,
    });
    Object.defineProperty(window, "scrollY", {
      configurable: true,
      writable: true,
      value: 0,
    });
  });

  it("renders a minimal percentage progress variant for light theme", () => {
    const { container } = renderProgress("light");
    expect(container.querySelector(".clean-progress-light")).toHaveAttribute(
      "role",
      "progressbar",
    );
    expect(container.querySelector(".clean-progress-label")).toHaveTextContent(
      "Reading 0%",
    );
  });

  it("renders a minimal percentage progress variant for dark theme", () => {
    const { container } = renderProgress("dark");
    expect(container.querySelector(".clean-progress-dark")).toHaveAttribute(
      "role",
      "progressbar",
    );
  });

  it("names the ruler with its hidden label and grows its line with reading", async () => {
    const { container } = renderProgress("light");
    const ruler = container.querySelector(".clean-progress-light");
    const label = container.querySelector(".clean-progress-label");
    const fill = container.querySelector<HTMLElement>(".reading-ruler-fill");

    expect(ruler).toHaveAttribute("aria-labelledby", label?.id);
    expect(label).toHaveClass("visually-hidden");
    expect(fill?.style.transform).toBe("scaleX(0.0000)");

    scrollTo(1200);
    await waitFor(() => {
      expect(ruler).toHaveAttribute("aria-valuenow", "50");
    });
    expect(label).toHaveTextContent("Reading 50%");
    expect(fill?.style.transform).toBe("scaleX(0.5000)");
    // No band in Light: nothing moves the page down under the header.
    expect(container.querySelector(".reading-band")).toBeNull();
  });

  it("renders the Trail band and follows the reader back up the route", async () => {
    const { container } = renderProgress("mountain");
    const mountainProgress = container.querySelector(".mountain-progress");

    expect(mountainProgress).toHaveClass("reading-band");
    expect(container.querySelector(".clean-progress")).toBeNull();

    scrollTo(1200);
    await waitFor(() => {
      expect(mountainProgress).toHaveAttribute("aria-valuenow", "50");
    });
    scrollTo(700);
    await waitFor(() => {
      expect(mountainProgress).toHaveAttribute("aria-valuenow", "22");
    });
    // (700 - 300) / 1800 of 12.38 km: back down to 2.8 km.
    expect(readout(container)[0]).toBe("2.8\u00a0km");
    expect(carriage(container)).toBe("translate3d(22.222%, 0, 0)");
  });

  it("draws the Trail band from the home plate's elevation profile", () => {
    const { container } = renderProgress("mountain");
    const track = container.querySelector(".reading-band-track");

    expect(track).toHaveAttribute("aria-hidden", "true");
    const plan = track?.querySelector(".reading-band-trace");
    const lit = track?.querySelector(".reading-band-trace-lit");
    // The lit trace and the plan are the same path, so they cannot diverge.
    expect(lit?.getAttribute("d")).toBe(plan?.getAttribute("d"));
    expect(plan?.getAttribute("d")).toBe(TRAIL_BAND_TRACE);
    // One vertex per sample of the profile, from the start of the route.
    expect(TRAIL_BAND_TRACE.match(/[ML]/g)).toHaveLength(TRAIL_PROFILE.length);
    expect(TRAIL_BAND_TRACE.startsWith("M0.0 ")).toBe(true);
    expect(TRAIL_BAND_TRACE.includes("L1000.0 9.00")).toBe(true);

    expect(container.querySelector(".reading-band-end-label")?.textContent).toBe(
      "Col de l’Aube · 2483\u00a0m",
    );
    const marker = container.querySelector(".reading-band-lift .mountain-marker");
    expect(marker?.querySelector(".mountain-marker-ring")).toBeTruthy();
    expect(marker?.querySelector(".mountain-marker-dot")).toBeTruthy();
  });

  it("exposes semantic Mountain progress and marks the summit at the end", async () => {
    const { container } = renderProgress("mountain");
    const mountainProgress = container.querySelector(".mountain-progress");

    expect(mountainProgress).toHaveAttribute("role", "progressbar");
    expect(mountainProgress).toHaveAttribute("aria-valuemin", "0");
    expect(mountainProgress).toHaveAttribute("aria-valuemax", "100");
    expect(mountainProgress).toHaveAttribute("aria-valuenow", "0");
    expect(mountainProgress).toHaveAttribute("data-summit", "false");
    expect(container.querySelector(".mountain-progress-label")).toHaveTextContent(
      "Reading 0%",
    );
    expect(mountainProgress?.getAttribute("aria-labelledby")).toBe(
      container.querySelector(".mountain-progress-label")?.id,
    );

    window.scrollY = 2100;
    window.dispatchEvent(new Event("scroll"));
    await waitFor(() => {
      expect(mountainProgress).toHaveAttribute("aria-valuenow", "100");
    });
    expect(mountainProgress).toHaveAttribute("data-summit", "true");
  });

  it("moves the Trail marker linearly with reading, from the start to the pass", async () => {
    const { container } = renderProgress("mountain");
    const mountainProgress = container.querySelector(".mountain-progress");

    expect(carriage(container)).toBe("translate3d(0.000%, 0, 0)");
    expect(readout(container)).toEqual(["0.0\u00a0km", "1180\u00a0m"]);

    scrollTo(1200);
    await waitFor(() => {
      expect(mountainProgress).toHaveAttribute("aria-valuenow", "50");
    });
    const halfway = computeTrailReadingState(50);
    expect(carriage(container)).toBe("translate3d(50.000%, 0, 0)");
    expect(readout(container)).toEqual([
      "6.2\u00a0km",
      `${Math.round(halfway.altitude)}\u00a0m`,
    ]);

    scrollTo(2100);
    await waitFor(() => {
      expect(mountainProgress).toHaveAttribute("aria-valuenow", "100");
    });
    expect(carriage(container)).toBe("translate3d(100.000%, 0, 0)");
    expect(readout(container)).toEqual(["12.4\u00a0km", "2483\u00a0m"]);
  });

  it("keeps the Trail marker at the start while the reader is above the text", async () => {
    const { container } = renderProgress("mountain");
    const lift = container.querySelector<HTMLElement>(".reading-band-lift");
    const atStart = lift?.style.transform;

    scrollTo(200);
    await waitFor(() => {
      expect(readout(container)).toEqual(["0.0\u00a0km", "1180\u00a0m"]);
    });
    expect(carriage(container)).toBe("translate3d(0.000%, 0, 0)");
    // Lifted to the start of the profile, 1180 m: 29.33 in the plot, 4px down.
    expect(atStart).toBe("translate3d(0, 33.33px, 0)");
    expect(lift?.style.transform).toBe(atStart);
  });

  it("reuses the cinematic ship and exposes semantic Rocket progress", () => {
    const { container } = renderProgress("rocket");
    const rocketProgress = container.querySelector(".rocket-progress");
    const progressLabel = container.querySelector(".rocket-progress-label");

    expect(rocketProgress).toHaveAttribute("role", "progressbar");
    expect(rocketProgress).toHaveAttribute("aria-valuenow", "0");
    expect(rocketProgress).toHaveAttribute(
      "aria-labelledby",
      progressLabel?.id,
    );
    expect(rocketProgress).toHaveAttribute("data-flight-phase", "ignition");
    expect(rocketProgress).toHaveAttribute("data-orbiting", "false");
    expect(rocketProgress).toHaveAttribute("data-started", "false");
    expect(rocketProgress).toHaveAttribute("data-launch-sequence", "0");
    // No liftoff before the reader leaves the pad.
    expect(container.querySelector(".rocket-progress-launch-effects")).toBeNull();
    // The ship of the home plate, riding the band.
    expect(
      container.querySelector(".reading-band-lift .space-ship-marker"),
    ).toBeTruthy();
    expect(
      container.querySelector(".reading-band-trace")?.getAttribute("d"),
    ).toBe(SPACE_BAND_TRACE);
    expect(
      container.querySelector(".reading-band-trace-lit")?.getAttribute("d"),
    ).toBe(SPACE_BAND_TRACE);
    expect(container.querySelector(".reading-band-end-label")?.textContent).toBe(
      "Orbit · 200\u00a0km",
    );
    expect(readout(container)).toEqual(["T+00:00", "0\u00a0km"]);
    expect(container.querySelector(".rocket-body")).toBeNull();
  });

  it("emits one launch burst per departure from the launch point", async () => {
    const { container } = renderProgress("rocket");
    const rocketProgress = container.querySelector(".rocket-progress");

    expect(rocketProgress).toHaveAttribute("data-launch-sequence", "0");

    window.scrollY = 1200;
    window.dispatchEvent(new Event("scroll"));

    await waitFor(() => {
      expect(rocketProgress).toHaveAttribute("data-launch-sequence", "1");
    });
    const firstBurst = container.querySelector(
      ".rocket-progress-launch-effects",
    );
    expect(firstBurst).toHaveAttribute("data-launch-sequence", "1");

    window.scrollY = 1650;
    window.dispatchEvent(new Event("scroll"));
    await waitFor(() => {
      expect(rocketProgress).toHaveAttribute("aria-valuenow", "75");
    });
    expect(rocketProgress).toHaveAttribute("data-launch-sequence", "1");
    expect(
      container.querySelector(".rocket-progress-launch-effects"),
    ).toBe(firstBurst);

    window.scrollY = 200;
    window.dispatchEvent(new Event("scroll"));
    await waitFor(() => {
      expect(rocketProgress).toHaveAttribute("aria-valuenow", "0");
    });
    expect(rocketProgress).toHaveAttribute("data-launch-sequence", "1");

    window.scrollY = 1200;
    window.dispatchEvent(new Event("scroll"));
    await waitFor(() => {
      expect(rocketProgress).toHaveAttribute("data-launch-sequence", "2");
    });
    expect(
      container.querySelector(".rocket-progress-launch-effects"),
    ).not.toBe(firstBurst);
  });

  it("does not fake a launch when Rocket mounts mid-article", async () => {
    window.scrollY = 1200;
    const { container } = renderProgress("rocket");
    const rocketProgress = container.querySelector(".rocket-progress");

    await waitFor(() => {
      expect(rocketProgress).toHaveAttribute("aria-valuenow", "50");
    });
    expect(rocketProgress).toHaveAttribute("data-started", "true");
    expect(rocketProgress).toHaveAttribute("data-launch-sequence", "0");
  });

  it("keeps the ship's travel linear while the altitude follows the ascent", async () => {
    const { container } = renderProgress("rocket");
    const rocketProgress = container.querySelector<HTMLElement>(
      ".rocket-progress",
    );

    expect(rocketProgress).toBeTruthy();

    scrollTo(600);
    await waitFor(() => {
      expect(rocketProgress).toHaveAttribute("aria-valuenow", "17");
    });
    expect(carriage(container)).toBe("translate3d(16.667%, 0, 0)");
    expect(readout(container)).toEqual([
      "T+01:27",
      `${Math.round(ascentAltitudeKm(1 / 6))}\u00a0km`,
    ]);

    scrollTo(1200);
    await waitFor(() => {
      expect(rocketProgress).toHaveAttribute("aria-valuenow", "50");
    });
    // Twice the reading, twice the distance along the band.
    expect(carriage(container)).toBe("translate3d(50.000%, 0, 0)");
    expect(rocketProgress).toHaveAttribute("data-flight-phase", "boost");
    expect(readout(container)).toEqual([
      "T+04:20",
      `${Math.round(ascentAltitudeKm(0.5))}\u00a0km`,
    ]);
  });

  it("enters orbit only at completion and exits when scrolling back", async () => {
    const { container } = renderProgress("rocket");
    const rocketProgress = container.querySelector(".rocket-progress");
    const endLabel = container.querySelector(".reading-band-end-label");

    window.scrollY = 2098;
    window.dispatchEvent(new Event("scroll"));

    await waitFor(() => {
      expect(rocketProgress).toHaveAttribute("data-flight-phase", "approach");
    });
    expect(rocketProgress).toHaveAttribute("data-orbiting", "false");
    expect(endLabel).toHaveAttribute("data-current", "false");

    window.scrollY = 2100;
    window.dispatchEvent(new Event("scroll"));

    await waitFor(() => {
      expect(rocketProgress).toHaveAttribute("data-orbiting", "true");
    });
    expect(rocketProgress).toHaveAttribute("data-flight-phase", "orbit");
    expect(endLabel).toHaveAttribute("data-current", "true");

    window.scrollY = 1650;
    window.dispatchEvent(new Event("scroll"));

    await waitFor(() => {
      expect(rocketProgress).toHaveAttribute("data-orbiting", "false");
    });
    expect(rocketProgress).toHaveAttribute("data-flight-phase", "approach");
  });

  it("removes Rocket-only artwork when the theme changes", async () => {
    localStorage.setItem("themeMode", "rocket");
    const { container, getByRole } = render(
      <ThemeProvider>
        <ProgressThemeSwitchHarness />
      </ThemeProvider>,
    );

    expect(container.querySelector(".space-ship-marker")).toBeTruthy();
    fireEvent.click(getByRole("button", { name: "Mountain" }));

    await waitFor(() => {
      expect(container.querySelector(".rocket-progress")).toBeNull();
    });
    expect(container.querySelector(".mountain-progress")).toBeTruthy();
    expect(container.querySelector(".space-ship-marker")).toBeNull();
    expect(container.querySelector(".rocket-progress-launch-effects")).toBeNull();
  });

  it("cancels a pending progress frame when unmounted", () => {
    const requestFrame = vi
      .spyOn(window, "requestAnimationFrame")
      .mockReturnValue(41);
    const cancelFrame = vi
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation(() => undefined);

    try {
      const { unmount } = renderProgress("rocket");

      window.scrollY = 1200;
      window.dispatchEvent(new Event("scroll"));
      expect(requestFrame).toHaveBeenCalledTimes(1);

      unmount();
      expect(cancelFrame).toHaveBeenCalledWith(41);
    } finally {
      requestFrame.mockRestore();
      cancelFrame.mockRestore();
    }
  });

  it("exposes a stable completion mode when reduced motion is preferred", async () => {
    const originalMatchMedia = window.matchMedia.bind(window);
    const removeEventListener = vi.fn();

    window.matchMedia = vi.fn((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    }));

    try {
      const { container, unmount } = renderProgress("rocket");
      const rocketProgress = container.querySelector(".rocket-progress");

      expect(rocketProgress).toHaveAttribute("data-reduced-motion", "true");

      // A departure is still counted, but nothing is sent off the pad.
      scrollTo(1200);
      await waitFor(() => {
        expect(rocketProgress).toHaveAttribute("data-launch-sequence", "1");
      });
      expect(
        container.querySelector(".rocket-progress-launch-effects"),
      ).toBeNull();

      window.scrollY = 2100;
      window.dispatchEvent(new Event("scroll"));
      await waitFor(() => {
        expect(rocketProgress).toHaveAttribute("data-orbiting", "true");
      });

      unmount();
      expect(removeEventListener).toHaveBeenCalledWith(
        "change",
        expect.any(Function),
      );
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  describe("on a phone", () => {
    // A matchMedia whose compact-layout answer can change, as on rotation.
    function installCompactViewport(initiallyCompact: boolean) {
      const originalMatchMedia = window.matchMedia.bind(window);
      const listeners = new Set<() => void>();
      let compact = initiallyCompact;

      window.matchMedia = vi.fn((query: string) => ({
        get matches() {
          return query === COMPACT_READING_QUERY && compact;
        },
        media: query,
        onchange: null,
        addEventListener: (_type: string, listener: () => void) => {
          if (query === COMPACT_READING_QUERY) listeners.add(listener);
        },
        removeEventListener: (_type: string, listener: () => void) => {
          listeners.delete(listener);
        },
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(() => false),
      })) as unknown as typeof window.matchMedia;

      return {
        setCompact(next: boolean) {
          compact = next;
          act(() => listeners.forEach((listener) => listener()));
        },
        restore() {
          window.matchMedia = originalMatchMedia;
        },
      };
    }

    it.each(["mountain", "rocket"] as const)(
      "renders the ruler, not the %s band",
      async (theme) => {
        const viewport = installCompactViewport(true);
        const addEventListener = vi.spyOn(window, "addEventListener");

        try {
          const { container } = renderProgress(theme);

          // The band is not rendered at all.
          expect(container.querySelector(".reading-band")).toBeNull();
          expect(container.querySelector(`.${theme}-progress`)).toBeNull();
          // The thin line takes its place, and is the only progress bar.
          const bars = container.querySelectorAll('[role="progressbar"]');
          expect(bars).toHaveLength(1);
          expect(bars[0]).toHaveClass("clean-progress", `clean-progress-${theme}`);
          expect(
            addEventListener.mock.calls.filter(([type]) => type === "scroll"),
          ).toHaveLength(1);

          scrollTo(1200);
          await waitFor(() => {
            expect(bars[0]).toHaveAttribute("aria-valuenow", "50");
          });
        } finally {
          addEventListener.mockRestore();
          viewport.restore();
        }
      },
    );

    it("keeps the thin line of the light theme", () => {
      const viewport = installCompactViewport(true);

      try {
        const { container } = renderProgress("light");
        expect(container.querySelector(".clean-progress")).toBeInTheDocument();
      } finally {
        viewport.restore();
      }
    });

    it("brings the band back at the current position when the viewport widens", async () => {
      const viewport = installCompactViewport(true);

      try {
        const { container } = renderProgress("rocket");
        expect(container.querySelector(".rocket-progress")).toBeNull();

        // Halfway through the article (progress runs from 300 to 2100).
        window.scrollY = 1200;
        viewport.setCompact(false);

        await waitFor(() => {
          const rocketProgress = container.querySelector(".rocket-progress");
          expect(rocketProgress).toHaveAttribute("aria-valuenow", "50");
          // Appearing mid-article is not a departure: no launch burst.
          expect(rocketProgress).toHaveAttribute("data-launch-sequence", "0");
        });

        viewport.setCompact(true);
        expect(container.querySelector(".rocket-progress")).toBeNull();
      } finally {
        viewport.restore();
      }
    });
  });

  describe("with sections", () => {
    // Text from 500 to 2900; sections open at 500, 1300 and 2200. With no
    // header nor band in the harness, a section opens when its heading
    // crosses 32px. The last one is short: the end waits until it has
    // opened (2168) and a fifth of the window more, 2368.
    const HEADINGS = [500, 1300, 2200];
    const START = 300;
    const END = 2368;
    const markAt = (top: number) => ((top - 32 - START) / (END - START)) * 100;

    let scrollHeight: PropertyDescriptor | undefined;

    beforeEach(() => {
      scrollHeight = Object.getOwnPropertyDescriptor(
        document.documentElement,
        "scrollHeight",
      );
      Object.defineProperty(document.documentElement, "scrollHeight", {
        configurable: true,
        value: 4000,
      });
    });

    afterEach(() => {
      if (scrollHeight) {
        Object.defineProperty(document.documentElement, "scrollHeight", scrollHeight);
      } else {
        delete (document.documentElement as { scrollHeight?: number }).scrollHeight;
      }
    });

    function placeAt(element: HTMLElement, documentTop: number, height: number) {
      Object.defineProperty(element, "getBoundingClientRect", {
        configurable: true,
        value: () => {
          const top = documentTop - window.scrollY;
          return { top, bottom: top + height, left: 0, right: 900, width: 900, height, x: 0, y: top, toJSON: () => ({}) };
        },
      });
    }

    type Outline = { titles: string[]; tops: number[] };

    function SectionsHarness({ ownNumbers = false, outline }: { ownNumbers?: boolean; outline?: Outline | undefined }) {
      const articleRef = useRef<HTMLElement | null>(null);
      const [store] = useState(createReadingStore);
      const titles = outline?.titles ?? (ownNumbers
        ? ["0. Setup", "1. Polling", "2. Streams"]
        : ["Polling", "Streams", "Lessons"]);
      const tops = outline?.tops ?? HEADINGS;

      return (
        <>
          <ReadingProgressBar articleRef={articleRef} contentKey="post:sections" store={store} />
          <article ref={articleRef}>
            <TableOfContents articleRef={articleRef} contentKey="post:sections" store={store} />
            <div
              className="post-document"
              data-section-numbers={ownNumbers ? "own" : undefined}
              ref={(element) => {
                if (element) {
                  placeAt(element, ARTICLE_TOP, ARTICLE_HEIGHT);
                  element.querySelectorAll<HTMLElement>(":scope > h2").forEach((heading, index) => {
                    placeAt(heading, tops[index] ?? 0, 40);
                  });
                }
              }}
            >
              {titles.map((title) => (
                <h2 key={title}>{title}</h2>
              ))}
              <h2 aria-hidden="true"> </h2>
            </div>
          </article>
        </>
      );
    }

    function renderSections(theme: ThemeMode, ownNumbers = false, outline?: Outline) {
      localStorage.setItem("themeMode", theme);
      return render(
        <ThemeProvider>
          <SectionsHarness ownNumbers={ownNumbers} outline={outline} />
        </ThemeProvider>,
      );
    }

    it("places one mark per section where its heading opens it", () => {
      const { container } = renderSections("light");
      const marks = Array.from(
        container.querySelectorAll<HTMLElement>(".reading-ruler-mark:not(.reading-ruler-end)"),
      );

      // An empty h2 is not a section.
      expect(marks).toHaveLength(3);
      marks.forEach((mark, index) => {
        expect(Number.parseFloat(mark.style.left)).toBeCloseTo(markAt(HEADINGS[index] ?? 0), 6);
      });
      expect(
        Array.from(container.querySelectorAll(".reading-ruler-number")).map(
          (number) => number.textContent,
        ),
      ).toEqual(["01", "02", "03"]);
    });

    it("marks the section being read on the instrument and in the contents list", async () => {
      const { container, getByRole } = renderSections("mountain");
      const band = container.querySelector(".mountain-progress");
      const currentNumber = () =>
        container.querySelector('.reading-band-number[data-current="true"]')?.textContent;
      const currentLink = () =>
        container.querySelector('.toc-link[aria-current="location"]')?.textContent;

      // Before the first heading, the first section.
      expect(currentNumber()).toBe("01");
      await waitFor(() => {
        expect(currentLink()).toBe("01Polling");
      });

      // The second heading crosses the line at 1268.
      scrollTo(1267);
      await waitFor(() => {
        expect(band).toHaveAttribute("aria-valuenow", String(Math.round(((1267 - START) / (END - START)) * 100)));
      });
      expect(currentNumber()).toBe("01");

      scrollTo(1268);
      await waitFor(() => {
        expect(currentNumber()).toBe("02");
      });
      expect(currentLink()).toBe("02Streams");
      expect(
        container.querySelectorAll('.reading-band-mark[data-current="true"]'),
      ).toHaveLength(1);

      // At the end, the last section and the end of the route.
      scrollTo(END);
      await waitFor(() => {
        expect(currentNumber()).toBe("03");
      });
      expect(currentLink()).toBe("03Lessons");
      expect(band).toHaveAttribute("data-summit", "true");
      expect(getByRole("button", { name: "Table of Contents" })).toHaveAttribute(
        "aria-expanded",
        "false",
      );
    });

    it("prints the author's own numbers when the headings carry them", () => {
      const { container } = renderSections("dark", true);

      // "0. Setup" is section 00, not 01: the mark agrees with its heading.
      expect(
        Array.from(container.querySelectorAll(".reading-ruler-number")).map(
          (number) => number.textContent,
        ),
      ).toEqual(["00", "01", "02"]);
    });

    it("leaves the sections the author did not number without a number", async () => {
      // An outline numbered only in its middle, as some posts write it.
      const outline: Outline = {
        titles: ["Introduction", "1. Polling", "2. Streams", "3. Lessons", "Conclusion"],
        tops: [500, 900, 1300, 1800, 2200],
      };
      const ruler = renderSections("light", true, outline);
      const ticks = Array.from(
        ruler.container.querySelectorAll<HTMLElement>(".reading-ruler-mark:not(.reading-ruler-end)"),
      );
      // Every section keeps its tick, where its heading opens it.
      expect(ticks).toHaveLength(5);
      ticks.forEach((tick, index) => {
        expect(Number.parseFloat(tick.style.left)).toBeCloseTo(markAt(outline.tops[index] ?? 0), 6);
      });
      // Only the numbered ones carry a number, the author's own, at their own
      // tick: no second "01" for the introduction, no gap before the last.
      const numbers = Array.from(ruler.container.querySelectorAll<HTMLElement>(".reading-ruler-number"));
      expect(numbers.map((number) => number.textContent)).toEqual(["01", "02", "03"]);
      numbers.forEach((number, index) => {
        expect(Number(number.dataset.at)).toBeCloseTo(markAt(outline.tops[index + 1] ?? 0), 6);
      });
      // The contents list prints no number either: the headings carry them.
      expect(ruler.container.querySelector(".toc")).toHaveClass("toc-unnumbered");
      expect(ruler.container.querySelector(".toc-number")).toBeNull();
      ruler.unmount();

      // The band agrees: no number while the introduction is read, the
      // author's "01" once the first numbered heading opens its section.
      const band = renderSections("mountain", true, outline);
      const numbered = () =>
        Array.from(band.container.querySelectorAll(".reading-band-number:not(.reading-band-end-label)")).map(
          (number) => number.textContent,
        );
      const currentNumber = () =>
        band.container.querySelector('.reading-band-number[data-current="true"]:not(.reading-band-end-label)')?.textContent;
      expect(numbered()).toEqual(["01", "02", "03"]);
      expect(band.container.querySelectorAll(".reading-band-mark:not(.reading-band-end)")).toHaveLength(5);
      expect(band.container.querySelector('.reading-band-mark[data-current="true"]')).toBe(
        band.container.querySelectorAll(".reading-band-mark")[0],
      );
      expect(currentNumber()).toBeUndefined();

      scrollTo(900 - 32);
      await waitFor(() => {
        expect(currentNumber()).toBe("01");
      });
      scrollTo(END);
      await waitFor(() => {
        expect(band.container.querySelector('.reading-band-mark[data-current="true"]')).toBe(
          band.container.querySelectorAll(".reading-band-mark")[4],
        );
      });
      expect(currentNumber()).toBeUndefined();
    });
  });
});
