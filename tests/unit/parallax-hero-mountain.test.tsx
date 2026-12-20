import { act, render, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import "../../src/i18n/config";
import { ParallaxHero } from "../../src/shared/components/ParallaxHero";
import type { ThemeMode } from "../../src/app/providers/ThemeProvider";
import {
  MAP_EXTENT,
  ROUTE_SEGMENTS,
  RUNNER_START,
  altitudeAt,
  cameraTransform,
  compactScale,
  computeTrailJourney,
  formatReadout,
  layerScale,
  profileX,
  profileY,
  projectToWindow,
  routePointAt,
} from "../../src/shared/components/parallax/trailJourney";
import { chooseScaleBar } from "../../src/shared/components/parallax/useMultiplaneCamera";
import {
  getLoadedSpaceHero,
  getLoadedTrailHero,
  loadSpaceHero,
  loadTrailHero,
} from "../../src/shared/components/parallax/loadSceneHeroes";
import {
  TRAIL_CHECKPOINTS,
  TRAIL_LENGTH,
  TRAIL_SHEET,
  TRAIL_SUNRISE,
} from "../../src/shared/components/parallax/trailRoute";

/** The Trail plate is compact in more windows than the Space one: under 6:5, and 520px tall or less. */
const TRAIL_COMPACT_QUERY = "(max-width: 900px), (max-aspect-ratio: 6 / 5), (max-height: 520px)";
const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

function heroForTheme(themeMode: ThemeMode, cue?: string) {
  return (
    <MemoryRouter initialEntries={["/en"]}>
      <ParallaxHero
        themeMode={themeMode}
        title="Morgan's Blog"
        subtitle="Engineering / Running / Evolution"
        cue={cue}
      />
    </MemoryRouter>
  );
}

function renderHero(themeMode: ThemeMode, cue?: string) {
  return render(heroForTheme(themeMode, cue));
}

const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");

/** Makes the given media queries match (and no other). */
function matchQueries(...queries: string[]) {
  window.matchMedia = (query: string) =>
    ({
      matches: queries.includes(query),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

type Box = { width: number; height: number };

/**
 * Gives elements of the given classes a size, as a browser's layout would
 * (jsdom lays nothing out, so the plate otherwise keeps its static defaults).
 */
function stubLayout(sizes: Record<string, Box>): () => void {
  const undo: (() => void)[] = [];
  const sizeOf = (element: Element): Box | undefined =>
    Object.entries(sizes).find(([className]) => element.classList.contains(className))?.[1];
  const define = (name: string, read: (box: Box) => number) => {
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, name);
    Object.defineProperty(HTMLElement.prototype, name, {
      configurable: true,
      get(this: HTMLElement) {
        const box = sizeOf(this);
        if (box) {
          return read(box);
        }
        return original?.get ? (original.get.call(this) as number) : 0;
      },
    });
    undo.push(() => {
      if (original) {
        Object.defineProperty(HTMLElement.prototype, name, original);
      } else {
        delete (HTMLElement.prototype as unknown as Record<string, unknown>)[name];
      }
    });
  };
  define("clientWidth", (box) => box.width);
  define("clientHeight", (box) => box.height);
  define("offsetWidth", (box) => box.width);
  define("offsetHeight", (box) => box.height);
  return () => undo.reverse().forEach((step) => step());
}

/** The plate of a 1440 x 900 window: its size, the readout's, a 1200px scroll track. */
const DESKTOP = { width: 1350, height: 770 };
const DESKTOP_LAYOUT = {
  "mountain-plate-window": DESKTOP,
  "mountain-runner-readout": { width: 179, height: 21 },
  "mountain-camera-shell": { width: 1440, height: 2000 },
  "mountain-camera-stage": { width: 1440, height: 800 },
};
const TRACK = 2000 - 800;

function px(value: number): string {
  return `${value.toFixed(2)}px`;
}

function expectedCamera(progress: number) {
  const state = computeTrailJourney(progress, DESKTOP, { compact: false, reducedMotion: false });
  const camera = cameraTransform(state.frame, DESKTOP, layerScale(DESKTOP, false));
  const runner = projectToWindow(routePointAt(state.distance), state.frame, DESKTOP);
  return {
    state,
    camera: `translate3d(${px(camera.x)}, ${px(camera.y)}, 0) scale(${camera.scale.toFixed(4)})`,
    runner: `translate3d(${px(runner.x)}, ${px(runner.y)}, 0)`,
    ...expectedScaleBar(DESKTOP.width / state.frame.span),
  };
}

/** The legend's scale bar at a scale of the map: the longest length that fits, its bar and its end moved to fit. */
function expectedScaleBar(pixelsPerUnit: number) {
  const metres = chooseScaleBar(pixelsPerUnit);
  const ratio = ((metres * TRAIL_SHEET.unitsPerKm) / 1000) * pixelsPerUnit / 100;
  return {
    scaleLabel: `${metres}\u00a0m`,
    scaleBar: `scaleX(${ratio.toFixed(4)})`,
    scaleEnd: `translateX(${((ratio - 1) * 100).toFixed(2)}px)`,
  };
}

function styleOf(element: Element | null | undefined) {
  return (element as HTMLElement | SVGElement | null | undefined)?.style;
}

afterEach(() => {
  if (matchMediaDescriptor) {
    Object.defineProperty(window, "matchMedia", matchMediaDescriptor);
  }
  vi.restoreAllMocks();
});

describe("the Trail and Space heroes, chunks of their own", () => {
  it("are not downloaded for light and dark; a scene sets its stage at once and its plate when the chunk arrives", async () => {
    renderHero("light").unmount();
    renderHero("dark").unmount();
    expect(getLoadedTrailHero()).toBeNull();
    expect(getLoadedSpaceHero()).toBeNull();

    const { container, unmount } = renderHero("mountain", "Scroll to set off");
    // At once: the shell, the stage and the title block, so the page below
    // does not move when the plate comes.
    const stage = container.querySelector(".mountain-camera-shell > .mountain-camera-sticky > .mountain-camera-stage");
    expect(stage?.querySelector("h1.hero-title")).toHaveTextContent("Morgan's Blog");
    expect(container.querySelector(".mountain-plate")).toBeNull();
    // Then the plate, under the same title block; Space stays unloaded.
    await waitFor(() => {
      expect(container.querySelector(".mountain-camera-stage .mountain-plate")).toBeTruthy();
    });
    expect(container.querySelectorAll("h1.hero-title")).toHaveLength(1);
    expect(getLoadedTrailHero()).not.toBeNull();
    expect(getLoadedSpaceHero()).toBeNull();
    unmount();
  });
});

describe("ParallaxHero themed cameras", () => {
  // The scene heroes are chunks of their own: loaded here before the first
  // render, as the app entry does for a reader landing in that theme.
  beforeAll(async () => {
    await Promise.all([loadTrailHero(), loadSpaceHero()]);
  });

  it("renders simple static hero for light theme", () => {
    const { container } = renderHero("light");

    expect(container.querySelector(".simple-theme-hero")).toBeTruthy();
    expect(container.querySelector(".mountain-camera-shell")).toBeFalsy();
    expect(container.querySelector(".rocket-camera-shell")).toBeFalsy();
  });

  it("renders simple static hero for dark theme", () => {
    const { container } = renderHero("dark");

    expect(container.querySelector(".simple-theme-hero")).toBeTruthy();
    expect(container.querySelector(".mountain-camera-shell")).toBeFalsy();
    expect(container.querySelector(".rocket-camera-shell")).toBeFalsy();
  });

  it("pins the Trail plate in a sticky shell, the title first and the only heading", () => {
    const { container, getAllByRole } = renderHero("mountain", "Scroll to set off");

    const shell = container.querySelector(".mountain-camera-shell");
    const stage = shell?.querySelector(".mountain-camera-sticky > .mountain-camera-stage");
    expect(shell?.getAttribute("data-layout")).toBe("wide");
    expect(stage?.getAttribute("data-hero-theme")).toBe("mountain");
    // The title never waits for the scene, which loads on demand.
    const headings = getAllByRole("heading");
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveClass("hero-title");
    expect(headings[0]?.tagName).toBe("H1");
    expect(headings[0]?.textContent).toBe("Morgan's Blog");
    // Wide, the copy is the plate's title block, read before the plate.
    const copy = stage?.querySelector(":scope > .hero-content");
    const plate = stage?.querySelector(":scope > .mountain-plate");
    expect(copy?.contains(headings[0]!)).toBe(true);
    expect(plate).toBeTruthy();
    expect(copy!.compareDocumentPosition(plate!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelector(".mountain-hero-head")).toBeFalsy();
    expect(container.querySelector(".mountain-plate-notes")).toBeFalsy();
  });

  it("draws the route, its marks and the runner on the plate, above the map that loads on demand", async () => {
    const { container } = renderHero("mountain");
    const camera = container.querySelector(".mountain-plate > .mountain-plate-window > .mountain-camera");
    const journey = camera?.querySelector(":scope > svg.mountain-trail-journey");

    // Before the map arrives: the route, cut into pieces that light up as the
    // runner walks, the start, the two numbered checkpoints, the pass and its flag.
    expect(journey?.querySelector(".m-route-plan")).toBeTruthy();
    expect(journey?.querySelectorAll(".mountain-route-line > .mountain-route-segment")).toHaveLength(ROUTE_SEGMENTS.length);
    expect(journey?.querySelector(".m-start")).toBeTruthy();
    const checkpoints = journey?.querySelectorAll(".mountain-checkpoint");
    expect(checkpoints).toHaveLength(2);
    checkpoints?.forEach((checkpoint, index) => {
      expect(checkpoint.getAttribute("data-checkpoint")).toBe(String(index + 1));
      expect(checkpoint.querySelector(".mountain-checkpoint-lit")).toBeTruthy();
    });
    expect(journey?.querySelector(".mountain-pass .mountain-pass-lit")).toBeTruthy();
    expect(journey?.querySelector(".mountain-pass .m-pennant")).toBeTruthy();

    // The runner stays at reading size above the camera, with its readout.
    const runner = container.querySelector(".mountain-plate-window > .mountain-cinematic-runner");
    expect(runner?.querySelector(".mountain-runner-mark")).toBeTruthy();
    expect(runner?.querySelector(".mountain-runner-leader")).toBeTruthy();
    expect(runner?.querySelector(".mountain-runner-readout")?.textContent).toBe(
      formatReadout(RUNNER_START.wide * TRAIL_LENGTH, "en"),
    );

    // The map, then the three sunrise bands that lift, under the route.
    await waitFor(() => {
      expect(camera?.querySelector(":scope > svg.mountain-map")).toBeTruthy();
    });
    const layers = Array.from(camera!.querySelectorAll(":scope > svg, :scope > .mountain-shades > svg"));
    expect(layers.map((layer) => layer.getAttribute("class"))).toEqual([
      "mountain-map",
      "mountain-shade",
      "mountain-shade",
      "mountain-shade",
      "mountain-trail-journey",
    ]);
    // One coordinate system: the map's, bleed included, so nothing drifts apart.
    const viewBox = `${MAP_EXTENT.x} ${MAP_EXTENT.y} ${MAP_EXTENT.width} ${MAP_EXTENT.height}`;
    layers.forEach((layer) => {
      expect(layer.getAttribute("viewBox")).toBe(viewBox);
    });
    // Each band a drawing of its own (its fade is its layer's opacity), in
    // the order the sun lifts them.
    const bands = camera!.querySelectorAll(":scope > .mountain-shades > svg.mountain-shade");
    expect(Array.from(bands).map((band) => band.getAttribute("data-until"))).toEqual(
      TRAIL_SUNRISE.slice(0, -1).map((band) => band.time),
    );
    expect(Array.from(bands).map((band) => band.getAttribute("data-shade"))).toEqual(["0", "1", "2"]);
    expect(camera!.querySelectorAll(".mountain-map text").length).toBeGreaterThan(20);
  });

  it("shows a map already loaded at once, without the late fade", async () => {
    const first = renderHero("mountain");
    await waitFor(() => {
      expect(first.container.querySelector("svg.mountain-map")).toBeTruthy();
    });
    first.unmount();

    const { container } = renderHero("mountain");
    expect(container.querySelector(".mountain-camera > svg.mountain-map")).toBeTruthy();
    expect(container.querySelector(".mountain-camera")?.hasAttribute("data-map-arrival")).toBe(false);
  });

  it("is decorative except for its words: the title, the caption and the legend", async () => {
    const { container } = renderHero("mountain", "Scroll to set off");
    await waitFor(() => {
      expect(container.querySelector("svg.mountain-map")).toBeTruthy();
    });

    expect(container.querySelector(".mountain-camera")?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector(".mountain-cinematic-runner")?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector(".hero-cue")?.getAttribute("aria-hidden")).toBe("true");

    // The caption says what the plate shows, and comes before it.
    const caption = container.querySelector(".mountain-camera-stage > p.mountain-caption");
    expect(caption?.querySelector("b")?.textContent).toBe("Plate I");
    expect(caption?.textContent).toContain("The way up: Localhost to Release Pass, 7.7\u00a0km and 1,233\u00a0m of climb.");
    expect(caption?.textContent).toContain("from 06:10 to 08:40.");
    expect(caption!.compareDocumentPosition(container.querySelector(".mountain-plate")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    // The legend lies on the plate: the profile, named, and the checkpoints with their numbers.
    const legend = within(container.querySelector<HTMLElement>(".mountain-plate")!).getByRole("group", { name: "Map legend" });
    expect(within(legend).getByRole("img", { name: /^Elevation profile of the route, from Localhost to Release Pass/ })).toBeTruthy();
    const rows = Array.from(legend.querySelectorAll(".mountain-legend-list > li"));
    expect(rows.map((row) => row.querySelector(".mountain-legend-name")?.textContent)).toEqual(
      TRAIL_CHECKPOINTS.map((checkpoint) => checkpoint.name),
    );
    expect(rows[1]?.querySelector(".readout")?.textContent).toBe("km\u00a02.5 \u00b7 1705\u00a0m");
    expect(legend.querySelector(".mountain-legend-foot .readout")?.textContent).toBe("Contours every 20\u00a0m");
    // Nothing else in the scene speaks: the only image is the profile.
    expect(within(container.querySelector<HTMLElement>(".mountain-camera-shell")!).getAllByRole("img")).toHaveLength(1);
  });

  it("on a compact layout, sets the copy above the plate, the profile under it and the key after the scene", () => {
    matchQueries(TRAIL_COMPACT_QUERY);
    const { container } = renderHero("mountain", "Scroll to set off");

    const head = container.querySelector(".mountain-hero-head");
    const shell = container.querySelector(".mountain-camera-shell");
    const notes = container.querySelector(".mountain-plate-notes");
    expect(shell?.getAttribute("data-layout")).toBe("compact");
    expect(head?.querySelector(".hero-content > h1.hero-title")?.textContent).toBe("Morgan's Blog");
    expect(head?.querySelector(".hero-cue")).toBeTruthy();
    expect(head!.compareDocumentPosition(shell!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(shell!.compareDocumentPosition(notes!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(shell?.querySelector(".hero-content")).toBeFalsy();

    // Pinned with the plate: the caption, the plate (without its legend), the profile.
    const stage = shell!.querySelector(".mountain-camera-stage")!;
    expect(Array.from(stage.children).map((child) => child.classList[0])).toEqual([
      "mountain-caption",
      "mountain-plate",
      "mountain-legend",
    ]);
    expect(stage.querySelector(".mountain-plate .mountain-legend")).toBeFalsy();
    const pinned = stage.querySelector(".mountain-legend-pinned");
    expect(pinned?.getAttribute("aria-label")).toBe("Map legend");
    expect(pinned?.querySelector(".mountain-legend-graph svg[role='img']")).toBeTruthy();
    expect(pinned?.querySelector(".mountain-legend-key")).toBeFalsy();

    // After the scene: the checkpoints, the scale and the contours, as text.
    expect(notes?.querySelector(".mountain-legend-key .mountain-legend-list")?.children).toHaveLength(TRAIL_CHECKPOINTS.length);
    expect(notes?.querySelector(".mountain-legend-key .mountain-scalebar")).toBeTruthy();
    expect(notes?.querySelector(".mountain-legend-graph")).toBeFalsy();

    // The runner starts below Data Lake, where the compact plate opens.
    expect(stage.querySelector(".mountain-runner-readout")?.textContent).toBe(
      formatReadout(RUNNER_START.compact * TRAIL_LENGTH, "en"),
    );
  });

  it("paints the first frame before the page is shown, then follows the scroll with one passive listener and one frame", async () => {
    const restoreLayout = stubLayout(DESKTOP_LAYOUT);
    const listen = vi.spyOn(window, "addEventListener");
    try {
      const { container, unmount } = renderHero("mountain", "Scroll to set off");
      await waitFor(() => {
        expect(container.querySelector("svg.mountain-map")).toBeTruthy();
      });
      const query = (selector: string) => container.querySelector(selector);
      const scale = layerScale(DESKTOP, false);

      // Laid out at its closest zoom (to the hundredth of a pixel: the
      // style drops trailing zeros); at rest, the whole sheet.
      const camera = styleOf(query(".mountain-camera"));
      expect(camera?.width).toMatch(/^\d+(\.\d{1,2})?px$/);
      expect(Number.parseFloat(camera?.width ?? "")).toBeCloseTo(MAP_EXTENT.width * scale, 2);
      expect(Number.parseFloat(camera?.height ?? "")).toBeCloseTo(MAP_EXTENT.height * scale, 2);
      const rest = expectedCamera(0);
      expect(camera?.transform).toBe(rest.camera);
      expect(styleOf(query(".mountain-cinematic-runner"))?.transform).toBe(rest.runner);
      expect(query(".mountain-runner-readout")?.textContent).toBe(formatReadout(rest.state.distance, "en"));
      expect(styleOf(query(".mountain-runner-readout"))?.transform).toMatch(/^translate\(-?\d+\.\d\dpx, -?\d+\.\d\dpx\)$/);
      expect(styleOf(query(".mountain-runner-leader"))?.transform).toMatch(/^(translateY\(18px\) )?scaleY\(-?\d\.\d{4}\)$/);
      expect(styleOf(query(".hero-content"))?.transform).toBe("translate3d(0, 0.00px, 0)");
      expect(styleOf(query(".hero-cue"))?.opacity).toBe("1");
      const segments = Array.from(container.querySelectorAll(".mountain-route-segment"));
      expect(styleOf(segments[0])?.opacity).toBe("1");
      expect(styleOf(segments.at(-1))?.opacity).toBe("0");
      expect(Array.from(container.querySelectorAll(".mountain-checkpoint-lit")).map((lit) => styleOf(lit)?.opacity)).toEqual(["0", "0"]);
      expect(styleOf(query(".mountain-pass-lit"))?.opacity).toBe("0");
      expect(Array.from(container.querySelectorAll(".mountain-shade")).map((band) => styleOf(band)?.opacity)).toEqual(["1", "1", "1"]);
      // The scale bar at the camera's scale: as long as fits, its end moved to fit.
      expect(query(".mountain-scalebar-end")?.textContent).toBe(rest.scaleLabel);
      expect(styleOf(query(".mountain-scalebar-bar"))?.transform).toBe(rest.scaleBar);
      expect(styleOf(query(".mountain-scalebar-end"))?.transform).toBe(rest.scaleEnd);

      // One passive scroll listener drives it.
      const scrollListeners = listen.mock.calls.filter(([type]) => type === "scroll");
      expect(scrollListeners).toHaveLength(1);
      expect(scrollListeners[0]?.[2]).toEqual({ passive: true });

      // Half way down the track: one animation frame later, the plate shows progress 0.5.
      vi.spyOn(window, "scrollY", "get").mockReturnValue(TRACK / 2);
      await act(async () => {
        window.dispatchEvent(new Event("scroll"));
        await new Promise((resolve) => window.requestAnimationFrame(() => resolve(undefined)));
      });
      const middle = expectedCamera(0.5);
      expect(camera?.transform).toBe(middle.camera);
      expect(styleOf(query(".mountain-cinematic-runner"))?.transform).toBe(middle.runner);
      expect(query(".mountain-runner-readout")?.textContent).toBe(formatReadout(middle.state.distance, "en"));
      // The title leaves with the page, exactly as far as the page has scrolled.
      expect(styleOf(query(".hero-content"))?.transform).toBe(`translate3d(0, ${px(-TRACK / 2)}, 0)`);
      expect(styleOf(query(".hero-cue"))?.opacity).toBe("0");
      expect(styleOf(query(".mountain-legend-runner"))?.transform).toBe(
        `translate(${profileX(middle.state.distance).toFixed(2)}px, ${profileY(altitudeAt(middle.state.distance)).toFixed(2)}px)`,
      );
      expect(Array.from(container.querySelectorAll(".mountain-checkpoint-lit")).map((lit) => styleOf(lit)?.opacity)).toEqual(["1", "0"]);
      // Closer in, a shorter length: the bar never shrinks to its 0.
      expect(middle.scaleLabel).not.toBe(rest.scaleLabel);
      expect(query(".mountain-scalebar-end")?.textContent).toBe(middle.scaleLabel);
      expect(styleOf(query(".mountain-scalebar-bar"))?.transform).toBe(middle.scaleBar);
      expect(styleOf(query(".mountain-scalebar-end"))?.transform).toBe(middle.scaleEnd);
      unmount();
    } finally {
      restoreLayout();
    }
  });

  it("on a phone, marks the runner alone and plans no readout; the scale bar after the scene keeps the plate's scale", async () => {
    matchQueries(TRAIL_COMPACT_QUERY);
    // The plate of a 390 x 844 phone; scene-trail.css hides the readout there.
    const phone = { width: 356, height: 498 };
    const restoreLayout = stubLayout({
      "mountain-plate-window": phone,
      "mountain-runner-readout": { width: 0, height: 0 },
      "mountain-camera-shell": { width: 390, height: 1600 },
      "mountain-camera-stage": { width: 390, height: 748 },
    });
    try {
      const { container, unmount } = renderHero("mountain", "Scroll to set off");
      await waitFor(() => {
        expect(container.querySelector("svg.mountain-map")).toBeTruthy();
      });
      const query = (selector: string) => container.querySelector(selector);
      const state = computeTrailJourney(0, phone, { compact: true, reducedMotion: false });
      const runner = projectToWindow(routePointAt(state.distance), state.frame, phone);

      expect(styleOf(query(".mountain-cinematic-runner"))?.transform).toBe(`translate3d(${px(runner.x)}, ${px(runner.y)}, 0)`);
      // Neither placed nor rewritten: the readout keeps its first words.
      expect(styleOf(query(".mountain-runner-readout"))?.transform).toBe("");
      expect(styleOf(query(".mountain-runner-leader"))?.transform).toBe("");
      expect(query(".mountain-runner-readout")?.textContent).toBe(formatReadout(RUNNER_START.compact * TRAIL_LENGTH, "en"));
      // The scale bar of the notes after the scene, at the plate's scale.
      const notes = container.querySelector(".mountain-plate-notes")!;
      const bar = expectedScaleBar(compactScale(phone));
      expect(notes.querySelector(".mountain-scalebar-end")?.textContent).toBe(bar.scaleLabel);
      expect(styleOf(notes.querySelector(".mountain-scalebar-bar"))?.transform).toBe(bar.scaleBar);
      unmount();
    } finally {
      restoreLayout();
    }
  });

  it("shows the reduced-motion poster: a still, with no scroll listener", async () => {
    matchQueries(REDUCED_QUERY);
    const restoreLayout = stubLayout(DESKTOP_LAYOUT);
    const listen = vi.spyOn(window, "addEventListener");
    try {
      const { container, unmount } = renderHero("mountain", "Scroll to set off");
      await waitFor(() => {
        expect(container.querySelector("svg.mountain-map")).toBeTruthy();
      });
      const query = (selector: string) => container.querySelector(selector);

      expect(query(".mountain-runner-readout")?.textContent).toBe("07:29 \u00b7 km\u00a05.5 \u00b7 2253\u00a0m");
      expect(styleOf(query(".hero-cue"))?.opacity).toBe("0");
      expect(styleOf(query(".hero-content"))?.transform).toBe("translate3d(0, 0.00px, 0)");
      expect(Array.from(container.querySelectorAll(".mountain-checkpoint-lit")).map((lit) => styleOf(lit)?.opacity)).toEqual(["1", "0"]);
      expect(Array.from(container.querySelectorAll(".mountain-shade")).map((band) => styleOf(band)?.opacity)).toEqual(["0", "0", "1"]);
      expect(styleOf(query(".mountain-pass-lit"))?.opacity).toBe("0");
      expect(listen.mock.calls.filter(([type]) => type === "scroll")).toHaveLength(0);
      unmount();
    } finally {
      restoreLayout();
    }
  });

  it("renders sticky rocket camera shell with its chart plate: the course and the chart under the camera, the ship and the legend", async () => {
    const { container } = renderHero("rocket");

    const shell = container.querySelector(".rocket-camera-shell");
    expect(shell?.getAttribute("data-layout")).toBe("wide");
    const stage = shell?.querySelector(":scope > .rocket-camera-sticky > .rocket-camera-stage");
    expect(stage?.getAttribute("data-hero-theme")).toBe("rocket");
    const plateWindow = stage?.querySelector(".rocket-plate > .rocket-plate-window");
    const camera = plateWindow?.querySelector(":scope > .rocket-camera");
    expect(camera?.querySelector(":scope > svg.rocket-course")).toBeTruthy();
    expect(plateWindow?.querySelector(":scope > .rocket-ship")).toBeTruthy();
    expect(stage?.querySelector(".rocket-plate > .rocket-legend")).toBeTruthy();
    // The star chart arrives with its own chunk, under the camera too.
    await waitFor(() => {
      expect(camera?.querySelector(":scope > svg.space-chart")).toBeTruthy();
    });
    // The layers of the old scene are gone.
    for (const old of [
      ".rocket-layer-space",
      ".rocket-layer-planet",
      ".rocket-layer-asteroids",
      ".rocket-layer-ship",
      ".rocket-flight-journey",
      ".rocket-flight-line",
      ".rocket-arrival",
    ]) {
      expect(container.querySelector(old)).toBeFalsy();
    }
  });

  it("keeps a stable hook order while switching between every hero mode", () => {
    const { container, rerender } = renderHero("light");

    rerender(heroForTheme("mountain"));
    expect(container.querySelector(".mountain-camera-stage")).toBeTruthy();

    rerender(heroForTheme("rocket"));
    expect(container.querySelector(".rocket-camera-stage")).toBeTruthy();

    rerender(heroForTheme("dark"));
    expect(container.querySelector(".simple-theme-hero")).toBeTruthy();
  });
});
