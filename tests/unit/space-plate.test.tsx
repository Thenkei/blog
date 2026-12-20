import { act, render, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "../../src/i18n/config";
import { ParallaxHero } from "../../src/shared/components/ParallaxHero";
import { loadSpaceHero } from "../../src/shared/components/parallax/loadSceneHeroes";
import type { ThemeMode } from "../../src/app/providers/ThemeProvider";
import {
  SPACE_FIXES,
  SPACE_FLOWN_PIECES,
  SPACE_PERIAPSIS,
} from "../../src/shared/components/parallax/spaceCourse";
import {
  CHART_EXTENT,
  cameraTransform,
  computeSpaceJourney,
  formatShipReadout,
  layerScale,
  pieceOpacity,
  planRest,
  projectToWindow,
  readoutPlacement,
  readoutShown,
  readoutSlide,
} from "../../src/shared/components/parallax/spaceJourney";

const COMPACT_QUERY = "(max-width: 900px), (max-aspect-ratio: 4 / 5)";
const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
const SIGNAL = "Signal detected // 3 personal transmissions";
/** The Logbook's three posts, in the order of the log (seriesOrder 1 to 3). */
const LOGBOOK_TITLES = [
  "Between Stars and Volcanoes",
  "Admiring SpaceX Without Joining the Fan Club",
  "HeavenCraft: When My Code Met Its First Real Players",
];
const LOGBOOK_TITLES_FR = [
  "Entre les étoiles et les volcans",
  "Admirer SpaceX sans prendre la carte du fan-club",
  "HeavenCraft : quand mon code a rencontré ses premiers vrais joueurs",
];

function heroForTheme(themeMode: ThemeMode) {
  return (
    <MemoryRouter initialEntries={["/en"]}>
      <ParallaxHero
        themeMode={themeMode}
        title="Morgan's Blog"
        subtitle="Engineering / Running / Evolution"
        kicker="A field notebook"
        cue="Scroll to fly the course"
        signal={SIGNAL}
      />
    </MemoryRouter>
  );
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

/** Gives elements of the given classes a size, as a browser's layout would (jsdom lays nothing out). */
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

/** The plate of a 1440 x 900 window, its readout, and a 1700px scroll track. */
const DESKTOP = { width: 1350, height: 770 };
const READOUT = { width: 120, height: 21 };
const DESKTOP_LAYOUT = {
  "rocket-plate-window": DESKTOP,
  "rocket-ship-readout": READOUT,
  "rocket-camera-shell": { width: 1440, height: 2536 },
  "rocket-camera-stage": { width: 1440, height: 836 },
};
const TRACK = 2536 - 836;
/** What jsdom lets the plan know: no cover is laid out, no lettering measured. */
const DESKTOP_REST = planRest(DESKTOP, { readout: READOUT });

function px(value: number): string {
  return `${value.toFixed(2)}px`;
}

function expectedFrame(progress: number, size: Box, compact: boolean, reducedMotion = false) {
  const rest = compact ? planRest(size) : DESKTOP_REST;
  const state = computeSpaceJourney(progress, size, { compact, reducedMotion, rest });
  const camera = cameraTransform(state.frame, size, layerScale(size, compact, rest));
  const ship = projectToWindow(state.ship, state.frame, size);
  return {
    state,
    ship,
    camera: `translate3d(${px(camera.x)}, ${px(camera.y)}, 0) scale(${camera.scale.toFixed(4)})`,
    shipTransform: `translate3d(${px(ship.x)}, ${px(ship.y)}, 0)`,
    hull: `rotate(${state.ship.angle.toFixed(2)}deg)`,
  };
}

function styleOf(element: Element | null | undefined) {
  return (element as HTMLElement | SVGElement | null | undefined)?.style;
}

/** The flown line lit up to the ship at `hours`, and only that: the course ahead of it stays planned. */
function expectFlownTo(container: Element, hours: number) {
  const pieces = Array.from(container.querySelectorAll(".rocket-flown-piece"));
  expect(pieces.map((piece) => styleOf(piece)?.opacity)).toEqual(
    SPACE_FLOWN_PIECES.map((piece) => String(Math.round(pieceOpacity(piece, hours) * 1000) / 1000)),
  );
  expect(pieces.filter((piece) => styleOf(piece)?.opacity === "1").length).toBeGreaterThan(SPACE_FLOWN_PIECES.length - 6);
}

/** Every inline style declaration under `root`, by element. */
function inlineStyles(root: Element): Map<Element, Record<string, string>> {
  const styles = new Map<Element, Record<string, string>>();
  for (const element of [root, ...Array.from(root.querySelectorAll("*"))]) {
    const style = styleOf(element);
    if (!style) {
      continue;
    }
    const declared: Record<string, string> = {};
    for (let index = 0; index < style.length; index += 1) {
      const name = style.item(index);
      declared[name] = style.getPropertyValue(name);
    }
    styles.set(element, declared);
  }
  return styles;
}

afterEach(async () => {
  if (matchMediaDescriptor) {
    Object.defineProperty(window, "matchMedia", matchMediaDescriptor);
  }
  vi.restoreAllMocks();
  await i18n.changeLanguage("en");
});

describe("the Space plate", () => {
  // The Space hero is a chunk of its own: loaded here before the first
  // render, as the app entry does for a reader landing in Space.
  beforeAll(async () => {
    await loadSpaceHero();
  });

  it("pins Chart II in a sticky shell, the course and the ship drawn at once and the sky fading in when its chunk arrives", async () => {
    const { container } = render(heroForTheme("rocket"));
    const shell = container.querySelector("section.rocket-camera-shell");
    expect(shell?.getAttribute("data-layout")).toBe("wide");
    const stage = shell?.querySelector(":scope > .rocket-camera-sticky > section.parallax-container.rocket-camera-stage");
    expect(stage?.getAttribute("data-hero-theme")).toBe("rocket");

    // The title block first, then the caption, then the plate.
    const children = Array.from(stage?.children ?? []).map((child) => child.className);
    expect(children).toEqual(["hero-content", "rocket-caption", "rocket-plate"]);
    const camera = stage?.querySelector(".rocket-plate > .rocket-plate-window > .rocket-camera");
    expect(camera?.getAttribute("aria-hidden")).toBe("true");

    // The course and its marks, without the sky.
    const course = camera?.querySelector("svg.rocket-course");
    expect(course).toBeTruthy();
    expect(course?.querySelectorAll(".rocket-flown-piece")).toHaveLength(SPACE_FLOWN_PIECES.length);
    const fixes = Array.from(course?.querySelectorAll("g.rocket-fix") ?? []);
    expect(fixes.map((fix) => fix.getAttribute("data-fix"))).toEqual(["1", "2", "3"]);
    expect(fixes.map((fix) => fix.querySelector("text.fix")?.textContent)).toEqual(["Log 001", "Log 002", "Log 003"]);
    expect(course?.querySelector(".rocket-periapsis-label")?.textContent).toBe("Periapsis \u00b7 1.60\u00a0R");
    expect(camera?.getAttribute("data-chart-arrival")).toBe("late");

    // The ship, at reading size over the chart, with its readout in three places.
    const ship = stage?.querySelector(".rocket-plate-window > .rocket-ship");
    expect(ship?.getAttribute("aria-hidden")).toBe("true");
    expect(ship?.querySelector('[data-artwork-source="rocket-camera-ship"] svg.rocket-ship-drawing')).toBeTruthy();
    const labels = Array.from(ship?.querySelectorAll(".rocket-ship-label") ?? []);
    expect(labels.map((label) => label.getAttribute("data-side"))).toEqual(["ahead", "behind", "below"]);
    for (const label of labels) {
      expect(label.querySelector(".rocket-ship-readout")?.textContent).toBe("T+00:00 \u00b7 6.5\u00a0R");
    }

    // The sky arrives as its own chunk.
    await waitFor(() => {
      expect(camera?.querySelector("svg.space-chart")).toBeTruthy();
    });
    const chart = camera?.querySelector("svg.space-chart");
    expect(chart?.getAttribute("aria-hidden")).toBe("true");
    expect(chart?.getAttribute("viewBox")).toBe(`${CHART_EXTENT.x} ${CHART_EXTENT.y} ${CHART_EXTENT.width} ${CHART_EXTENT.height}`);
    expect(chart?.textContent).toContain("Aldebaran");
    expect(chart?.textContent).toContain("Ecliptic");
    // Under the course: the chart comes first in the layer.
    expect(camera?.firstElementChild).toBe(chart);
  });

  it("shows a chart already loaded at once, without the late fade", () => {
    const { container } = render(heroForTheme("rocket"));
    const camera = container.querySelector(".rocket-camera");
    expect(camera?.querySelector("svg.space-chart")).toBeTruthy();
    expect(camera?.hasAttribute("data-chart-arrival")).toBe(false);
  });

  it("is decorative except for its words: the title, the signal, the caption and the legend", () => {
    const { container } = render(heroForTheme("rocket"));
    const stage = container.querySelector(".rocket-camera-stage")!;

    // One heading, and one control: the signal, to the Logbook.
    expect(within(stage as HTMLElement).getAllByRole("heading")).toHaveLength(1);
    expect(within(stage as HTMLElement).getByRole("heading", { level: 1 }).textContent).toBe("Morgan's Blog");
    const links = within(stage as HTMLElement).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute("href")).toBe("#rocket-logbook");
    expect(links[0]?.textContent).toBe(SIGNAL);
    expect(within(stage as HTMLElement).getByRole("link", { name: SIGNAL })).toBe(links[0]);
    // Set in two runs that each keep to one line: a narrow column breaks it
    // after the slashes, not between the count and its noun.
    expect(Array.from(links[0]?.querySelectorAll(".hero-signal-run") ?? []).map((run) => run.textContent)).toEqual([
      "Signal detected //",
      "3 personal transmissions",
    ]);
    expect(links[0]?.parentElement?.getAttribute("aria-live")).toBe("polite");
    const plate = stage.querySelector(".rocket-plate")!;
    expect(plate.querySelectorAll("a, button, input, select, textarea, [tabindex]")).toHaveLength(0);
    for (const layer of Array.from(plate.querySelectorAll(".rocket-plate-window > *"))) {
      expect(layer.getAttribute("aria-hidden")).toBe("true");
    }
    expect(stage.querySelector(".hero-cue")?.getAttribute("aria-hidden")).toBe("true");

    // The caption, with its plate number.
    const caption = stage.querySelector("p.rocket-caption");
    expect(caption?.querySelector("b")?.textContent).toBe("Chart II");
    expect(caption?.textContent).toBe(
      "Chart II The flyby: Taurus and Orion at epoch J2000, with the course plotted to periapsis at 1.60 planet radii.",
    );

    // The legend on the sheet: a labelled group, its key read out, the fixes' titles decorative (the Logbook lists them).
    const legend = within(plate as HTMLElement).getByRole("group", { name: "Chart legend" });
    expect(legend.textContent).toContain("Flight plan");
    expect(legend.textContent).toContain("Flyby \u00b7 1.60\u00a0R");
    expect(within(legend).getByRole("img", { name: "Star magnitudes, from 0, the brightest, to 5" })).toBeTruthy();
    expect(legend.textContent).toContain("flown");
    expect(legend.textContent).toContain("plotted");
    const fixes = legend.querySelector(".rocket-legend-fixes");
    expect(fixes?.getAttribute("aria-hidden")).toBe("true");
    const titles = Array.from(fixes?.querySelectorAll("li") ?? []);
    expect(titles.map((item) => item.getAttribute("data-fix"))).toEqual(["1", "2", "3"]);
    expect(titles.map((item) => item.querySelector(".rocket-legend-name")?.textContent)).toEqual(LOGBOOK_TITLES);
    titles.forEach((item, index) => {
      // The ring's number, and its lit face over it.
      const ring = item.querySelector(".rocket-legend-ring");
      expect(ring?.firstChild?.textContent).toBe(String(index + 1));
      expect(ring?.querySelector(".rocket-legend-ring-lit")?.textContent).toBe(String(index + 1));
    });
  });

  it("speaks French on the French home page", async () => {
    await i18n.changeLanguage("fr");
    const { container } = render(heroForTheme("rocket"));
    const stage = container.querySelector(".rocket-camera-stage")!;

    expect(stage.querySelector("p.rocket-caption")?.textContent).toBe(
      "Carte II Le survol\u00a0: le Taureau et Orion à l'époque J2000, avec la trajectoire tracée jusqu'à la périapside, à 1,60\u00a0rayon de la planète.",
    );
    expect(Array.from(stage.querySelectorAll("g.rocket-fix text.fix")).map((label) => label.textContent)).toEqual([
      "N°\u00a0001",
      "N°\u00a0002",
      "N°\u00a0003",
    ]);
    expect(stage.querySelector(".rocket-periapsis-label")?.textContent).toBe("Périapside \u00b7 1,60\u00a0R");
    expect(stage.querySelector(".rocket-ship-readout")?.textContent).toBe("T+00:00 \u00b7 6,5\u00a0R");
    const legend = within(stage as HTMLElement).getByRole("group", { name: "Légende de la carte" });
    expect(legend.textContent).toContain("Plan de vol");
    expect(legend.textContent).toContain("Survol \u00b7 1,60\u00a0R");
    expect(within(legend).getByRole("img", { name: "Magnitudes des étoiles, de 0, la plus brillante, à 5" })).toBeTruthy();
    expect(legend.textContent).toContain("parcourue");
    expect(legend.textContent).toContain("tracée");
    expect(Array.from(legend.querySelectorAll(".rocket-legend-name")).map((name) => name.textContent)).toEqual(
      LOGBOOK_TITLES_FR,
    );
    expect(stage.querySelector("svg.space-chart")?.textContent).toContain("Aldébaran");
    expect(stage.querySelector("svg.space-chart")?.textContent).toContain("Écliptique");
  });

  it("on a compact layout, sets the copy above the plate, the caption under it, the key after the scene and no readout", () => {
    matchQueries(COMPACT_QUERY);
    const { container } = render(heroForTheme("rocket"));

    const head = container.querySelector(".rocket-hero-head");
    const shell = container.querySelector(".rocket-camera-shell");
    const notes = container.querySelector(".rocket-plate-notes");
    expect(shell?.getAttribute("data-layout")).toBe("compact");
    // In reading order: the copy, the scene, the key.
    expect(head?.nextElementSibling).toBe(shell);
    expect(shell?.nextElementSibling).toBe(notes);
    expect(head?.querySelector("h1.hero-title")?.textContent).toBe("Morgan's Blog");
    expect(head?.querySelector("a.hero-signal")?.getAttribute("href")).toBe("#rocket-logbook");
    expect(shell?.querySelector(".hero-content")).toBeNull();

    const stage = shell?.querySelector(".rocket-camera-stage");
    expect(Array.from(stage?.children ?? []).map((child) => child.className)).toEqual([
      "rocket-caption",
      "rocket-plate",
      "rocket-legend rocket-legend-pinned",
    ]);
    // The ship flies without its readout, as on the comp's phone plate.
    expect(stage?.querySelector(".rocket-ship [data-artwork-source]")).toBeTruthy();
    expect(stage?.querySelectorAll(".rocket-ship-label")).toHaveLength(0);
    // The key alone after the scene (the Logbook lists the posts right below).
    expect(notes?.querySelector(".rocket-legend")?.textContent).toContain("Flight plan");
    expect(notes?.querySelector(".rocket-legend-fixes")).toBeNull();
    expect(stage?.querySelector(".rocket-plate .rocket-legend")).toBeNull();
  });

  it("paints the first frame before the page is shown, then follows the scroll with one passive listener, in transforms and opacities only", async () => {
    const restoreLayout = stubLayout(DESKTOP_LAYOUT);
    const listen = vi.spyOn(window, "addEventListener");
    try {
      const { container, unmount } = render(heroForTheme("rocket"));
      const query = (selector: string) => container.querySelector(selector);
      const scale = layerScale(DESKTOP, false, DESKTOP_REST);

      // Laid out at its closest zoom, only ever scaled down from there.
      const camera = styleOf(query(".rocket-camera"));
      expect(Number.parseFloat(camera?.width ?? "")).toBeCloseTo(CHART_EXTENT.width * scale, 2);
      expect(Number.parseFloat(camera?.height ?? "")).toBeCloseTo(CHART_EXTENT.height * scale, 2);
      const rest = expectedFrame(0, DESKTOP, false);
      expect(camera?.transform).toBe(rest.camera);
      expect(styleOf(query(".rocket-ship"))?.transform).toBe(rest.shipTransform);
      expect(styleOf(query(".rocket-ship > .rocket-ship-artwork"))?.transform).toBe(rest.hull);
      // At rest the ship stands at T+00:00, its readout hanging ahead of it.
      expect(DESKTOP_REST.startHours).toBe(0);
      expect(query(".rocket-ship-readout")?.textContent).toBe("T+00:00 \u00b7 6.5\u00a0R");
      const labels = Array.from(container.querySelectorAll(".rocket-ship-label"));
      expect(labels.map((label) => styleOf(label)?.opacity)).toEqual(["1", "0", "0"]);
      const readouts = Array.from(container.querySelectorAll(".rocket-ship-readout"));
      expect(readouts.map((readout) => styleOf(readout)?.transform)).toEqual(
        (["ahead", "behind", "below"] as const).map(
          (place) => `translate3d(${px(readoutSlide(place, rest.ship, DESKTOP, READOUT))}, 0, 0)`,
        ),
      );
      // The readout shown does not slide: it is inside the window as it hangs.
      expect(styleOf(readouts[0])?.transform).toBe("translate3d(0.00px, 0, 0)");
      // Nothing flown yet.
      const pieces = Array.from(container.querySelectorAll(".rocket-flown-piece"));
      expect(pieces.every((piece) => styleOf(piece)?.opacity === "0")).toBe(true);
      expect(Array.from(container.querySelectorAll(".rocket-fix-lit")).map((lit) => styleOf(lit)?.opacity)).toEqual(["0", "0", "0"]);
      expect(styleOf(query(".rocket-periapsis-lit"))?.opacity).toBe("0");
      expect(styleOf(query(".hero-content"))?.transform).toBe("translate3d(0, 0.00px, 0)");
      expect(styleOf(query(".hero-cue"))?.opacity).toBe("1");

      // One passive scroll listener drives it.
      const scrollListeners = listen.mock.calls.filter(([type]) => type === "scroll");
      expect(scrollListeners).toHaveLength(1);
      expect(scrollListeners[0]?.[2]).toEqual({ passive: true });

      // Two thirds down the track, one animation frame later: only transforms
      // and opacities have changed, and the words of the readout.
      const stage = query(".rocket-camera-stage")!;
      const before = inlineStyles(stage);
      const textBefore = Array.from(stage.querySelectorAll("*")).map((element) => element.childElementCount === 0 ? element.textContent : null);
      vi.spyOn(window, "scrollY", "get").mockReturnValue((TRACK * 2) / 3);
      await act(async () => {
        window.dispatchEvent(new Event("scroll"));
        await new Promise((resolve) => window.requestAnimationFrame(() => resolve(undefined)));
      });
      const later = expectedFrame(2 / 3, DESKTOP, false);
      // The camera has closed in on the ship, which has flown past the last fix.
      expect(later.camera).not.toBe(rest.camera);
      expect(later.state.ship.hours).toBeGreaterThan(SPACE_FIXES[2].hours);
      expect(later.state.ship.hours).toBeLessThan(SPACE_PERIAPSIS.hours);
      expect(camera?.transform).toBe(later.camera);
      expect(styleOf(query(".rocket-ship"))?.transform).toBe(later.shipTransform);
      expect(styleOf(query(".rocket-ship > .rocket-ship-artwork"))?.transform).toBe(later.hull);
      expect(query(".rocket-ship-readout")?.textContent).toBe(formatShipReadout(later.state.ship.hours, "en"));
      const weights = readoutPlacement(later.state.readoutSide, later.ship, DESKTOP, READOUT);
      expect(labels.map((label) => Number(styleOf(label)?.opacity))).toEqual([
        Math.round(weights.ahead * 1000) / 1000,
        Math.round(weights.behind * 1000) / 1000,
        Math.round(weights.below * 1000) / 1000,
      ]);
      // Past the turn before the last fix, the readout hangs behind the ship.
      expect(later.state.readoutSide).toBe(1);
      expect(Number(styleOf(labels[1])?.opacity)).toBeGreaterThan(0.5);
      expect(readouts.map((readout) => styleOf(readout)?.transform)).toEqual(
        (["ahead", "behind", "below"] as const).map(
          (place) => `translate3d(${px(readoutSlide(place, later.ship, DESKTOP, READOUT))}, 0, 0)`,
        ),
      );
      pieces.forEach((piece, index) => {
        expect(Number(styleOf(piece)?.opacity)).toBe(Math.round(pieceOpacity(SPACE_FLOWN_PIECES[index]!, later.state.ship.hours) * 1000) / 1000);
      });
      // The course behind the ship is drawn flown, the course ahead still plotted.
      expect(styleOf(pieces[0])?.opacity).toBe("1");
      expect(styleOf(pieces[pieces.length - 1])?.opacity).toBe("0");
      expect(Array.from(container.querySelectorAll(".rocket-fix-lit")).map((lit) => styleOf(lit)?.opacity)).toEqual(
        later.state.fixes.map((value) => String(Math.round(value * 1000) / 1000)),
      );
      expect(Array.from(container.querySelectorAll(".rocket-legend-ring-lit")).map((lit) => styleOf(lit)?.opacity)).toEqual(
        later.state.fixes.map((value) => String(Math.round(value * 1000) / 1000)),
      );
      // The title block leaves with the page, exactly as far as it has scrolled.
      expect(styleOf(query(".hero-content"))?.transform).toBe(`translate3d(0, ${px((-TRACK * 2) / 3)}, 0)`);
      expect(styleOf(query(".hero-cue"))?.opacity).toBe("0");

      const after = inlineStyles(stage);
      for (const [element, declared] of after) {
        const previous = before.get(element) ?? {};
        const changed = Object.keys({ ...previous, ...declared }).filter((name) => previous[name] !== declared[name]);
        for (const name of changed) {
          expect(["transform", "opacity"]).toContain(name);
        }
      }
      const textAfter = Array.from(stage.querySelectorAll("*")).map((element) => element.childElementCount === 0 ? element.textContent : null);
      const textChanged = Array.from(stage.querySelectorAll("*")).filter((_, index) => textBefore[index] !== textAfter[index]);
      expect(textChanged.length).toBeGreaterThan(0);
      expect(textChanged.every((element) => element.classList.contains("rocket-ship-readout"))).toBe(true);
      unmount();
    } finally {
      restoreLayout();
    }
  });

  it("hands the readout over to the periapsis mark as the ship arrives, and ends on the plate at rest with the course flown", async () => {
    const restoreLayout = stubLayout(DESKTOP_LAYOUT);
    try {
      const { container, unmount } = render(heroForTheme("rocket"));
      const query = (selector: string) => container.querySelector(selector);
      const labels = Array.from(container.querySelectorAll(".rocket-ship-label"));
      const scrollY = vi.spyOn(window, "scrollY", "get");
      const scrollTo = async (progress: number) => {
        scrollY.mockReturnValue(TRACK * progress);
        await act(async () => {
          window.dispatchEvent(new Event("scroll"));
          await new Promise((resolve) => window.requestAnimationFrame(() => resolve(undefined)));
        });
      };

      // Arriving: the readout fades as the periapsis dot fills.
      await scrollTo(0.785);
      const arriving = expectedFrame(0.785, DESKTOP, false);
      expect(arriving.state.arrival).toBeGreaterThan(0.2);
      expect(arriving.state.arrival).toBeLessThan(0.8);
      const weights = readoutPlacement(arriving.state.readoutSide, arriving.ship, DESKTOP, READOUT);
      const shown = readoutShown(arriving.state.arrival);
      expect(labels.map((label) => Number(styleOf(label)?.opacity))).toEqual(
        (["ahead", "behind", "below"] as const).map((place) => Math.round(weights[place] * shown * 1000) / 1000),
      );
      expect(Number(styleOf(labels[1])?.opacity)).toBeGreaterThan(0);
      expect(Number(styleOf(query(".rocket-periapsis-lit"))?.opacity)).toBe(Math.round(arriving.state.arrival * 1000) / 1000);

      // The end of the track: the plate at rest again, the course flown up to
      // the ship, the ship at the periapsis mark (short of it, the mark in
      // sight) and the mark clear of the readout.
      await scrollTo(1);
      const end = expectedFrame(1, DESKTOP, false);
      expect(end.camera).toBe(expectedFrame(0, DESKTOP, false).camera);
      expect(styleOf(query(".rocket-camera"))?.transform).toBe(end.camera);
      expect(styleOf(query(".rocket-ship"))?.transform).toBe(end.shipTransform);
      expect(end.state.ship.hours).toBeLessThan(SPACE_PERIAPSIS.hours);
      expect(query(".rocket-ship-readout")?.textContent).toBe(formatShipReadout(end.state.ship.hours, "en"));
      expect(labels.map((label) => styleOf(label)?.opacity)).toEqual(["0", "0", "0"]);
      expect(styleOf(query(".rocket-periapsis-lit"))?.opacity).toBe("1");
      expectFlownTo(container, end.state.ship.hours);
      expect(Array.from(container.querySelectorAll(".rocket-fix-lit")).map((lit) => styleOf(lit)?.opacity)).toEqual(["1", "1", "1"]);
      unmount();
    } finally {
      restoreLayout();
    }
  });

  it("on a phone, flies the ship across a still frame, close, with no readout to place", () => {
    matchQueries(COMPACT_QUERY);
    const phone = { width: 356, height: 622 };
    const restoreLayout = stubLayout({
      "rocket-plate-window": phone,
      "rocket-camera-shell": { width: 390, height: 1700 },
      "rocket-camera-stage": { width: 390, height: 780 },
    });
    try {
      const { container, unmount } = render(heroForTheme("rocket"));
      const start = expectedFrame(0, phone, true);
      expect(styleOf(container.querySelector(".rocket-camera"))?.transform).toBe(start.camera);
      expect(start.camera.endsWith("scale(1.0000)")).toBe(true);
      expect(styleOf(container.querySelector(".rocket-ship"))?.transform).toBe(start.shipTransform);
      unmount();
    } finally {
      restoreLayout();
    }
  });

  it("shows the reduced-motion poster: a still with the course flown, the fixes lit and the ship at the periapsis mark, and no scroll listener", () => {
    matchQueries(REDUCED_QUERY);
    const restoreLayout = stubLayout(DESKTOP_LAYOUT);
    const listen = vi.spyOn(window, "addEventListener");
    try {
      const { container, unmount } = render(heroForTheme("rocket"));
      const query = (selector: string) => container.querySelector(selector);
      const poster = expectedFrame(0, DESKTOP, false, true);

      expect(styleOf(query(".rocket-camera"))?.transform).toBe(poster.camera);
      expect(styleOf(query(".rocket-ship"))?.transform).toBe(poster.shipTransform);
      expect(poster.state.ship.hours).toBeLessThan(SPACE_PERIAPSIS.hours);
      expect(query(".rocket-ship-readout")?.textContent).toBe(formatShipReadout(poster.state.ship.hours, "en"));
      expectFlownTo(container, poster.state.ship.hours);
      expect(Array.from(container.querySelectorAll(".rocket-fix-lit")).map((lit) => styleOf(lit)?.opacity)).toEqual(["1", "1", "1"]);
      expect(styleOf(query(".rocket-periapsis-lit"))?.opacity).toBe("1");
      // The periapsis mark labels the arrival; the readout has handed over to it.
      expect(Array.from(container.querySelectorAll(".rocket-ship-label")).map((label) => styleOf(label)?.opacity)).toEqual(["0", "0", "0"]);
      expect(styleOf(query(".hero-cue"))?.opacity).toBe("0");
      expect(styleOf(query(".hero-content"))?.transform).toBe("translate3d(0, 0.00px, 0)");
      expect(listen.mock.calls.filter(([type]) => type === "scroll")).toHaveLength(0);
      unmount();
    } finally {
      restoreLayout();
    }
  });
});
