import { act, render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import i18n from "../../src/i18n/config";
import { ParallaxHero } from "../../src/shared/components/ParallaxHero";
import { SpaceScene } from "../../src/shared/components/parallax/SpaceScene";
import {
  SPACE_COURSE,
  SPACE_FLYBY,
  courseAt,
} from "../../src/shared/components/parallax/spacePlate";
import {
  computeRocketVars,
  type SpaceSceneHandle,
} from "../../src/shared/components/parallax/useRocketCamera";
import type * as PlateLoader from "../../src/shared/components/parallax/loadSpacePlate";

// The plate's chunk, held back on demand, so a test can see the scene while
// its drawing is still on the way. Otherwise the real loader, untouched.
const plateChunk = vi.hoisted(() => ({ held: null as Promise<void> | null }));

vi.mock("../../src/shared/components/parallax/loadSpacePlate", async (importOriginal) => {
  const actual = await importOriginal<typeof PlateLoader>();
  return {
    ...actual,
    loadSpacePlate: () => {
      const held = plateChunk.held;
      return held ? held.then(() => actual.loadSpacePlate()) : actual.loadSpacePlate();
    },
  };
});

const LOGBOOK_LINK = "Signal detected // 3 personal transmissions";

function renderSpaceHero(path = "/en") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ParallaxHero
        themeMode="rocket"
        title="Morgan’s Blog"
        subtitle="Engineering / Running / Evolution"
        signal={LOGBOOK_LINK}
      />
    </MemoryRouter>,
  );
}

/**
 * jsdom has no layout: give the plate a box, as a browser would, so the scene
 * frames the drawing for it. Every other element measures 0 x 0.
 */
function givePlateBox(width: number, height: number) {
  return vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLElement) {
      const plate = this.classList.contains("space-plate");
      const w = plate ? width : 0;
      const h = plate ? height : 0;
      return {
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        width: w,
        height: h,
        right: w,
        bottom: h,
        toJSON: () => ({}),
      };
    });
}

function matchOnly(queries: string[]) {
  return ((query: string) => ({
    matches: queries.includes(query),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

function readout(container: HTMLElement) {
  return {
    time: container.querySelector(".space-readout-time")?.textContent ?? "",
    speed: container.querySelector(".space-readout-speed")?.textContent ?? "",
  };
}

/** "T−2.4 h" -> -2.4; closest approach ("CA") -> 0. */
function hours(time: string): number {
  const match = /^T([−+])([\d.]+)\u00a0h$/.exec(time);
  if (!match) {
    return time === "CA" ? 0 : Number.NaN;
  }
  return (match[1] === "−" ? -1 : 1) * Number(match[2]);
}

/** The ship's position in the box, from the transform the scene wrote. */
function shipPosition(container: HTMLElement) {
  const ship = container.querySelector<HTMLElement>(".space-ship");
  const match = /^translate3d\((-?[\d.]+)px, (-?[\d.]+)px, 0\) rotate\((-?[\d.]+)deg\)$/.exec(
    ship?.style.transform ?? "",
  );
  if (!match) {
    throw new Error(`ship not placed: "${ship?.style.transform ?? ""}"`);
  }
  return { x: Number(match[1]), y: Number(match[2]), heading: Number(match[3]) };
}

function received(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<HTMLElement>(".space-strip-received"),
  ).map((square) => square.style.opacity);
}

function litShares(container: HTMLElement, selector: string) {
  return Array.from(container.querySelectorAll<SVGElement>(`${selector} .space-lit-segment`)).map(
    (segment) => {
      const scale = /scale\(([\d.]+) 1\)$/.exec(segment.getAttribute("transform") ?? "");
      return {
        opacity: segment.style.opacity,
        share: scale ? Number(scale[1]) : Number.NaN,
      };
    },
  );
}

/**
 * Everything the scene shows except what the camera may change: transforms,
 * opacities and the readouts (the strip's two, the ship's reading on the
 * plate). Equal before and after a draw means a frame of scroll touches
 * nothing else.
 */
function staticSnapshot(container: HTMLElement): string {
  const scene = container.querySelector(".space-scene");
  return Array.from(scene?.querySelectorAll("*") ?? [])
    .map((element) => {
      const attributes = Array.from(element.attributes)
        .filter((attribute) => {
          if (attribute.name === "style") {
            return false;
          }
          return !(
            attribute.name === "transform" && element.classList.contains("space-lit-segment")
          );
        })
        .map((attribute) => `${attribute.name}=${attribute.value}`)
        .join(" ");
      const style = element instanceof HTMLElement || element instanceof SVGElement
        ? Array.from(element.style)
            .filter((property) => property !== "transform" && property !== "opacity")
            .map((property) => `${property}:${element.style.getPropertyValue(property)}`)
            .join(";")
        : "";
      const readout =
        element.classList.contains("space-readout-time") ||
        element.classList.contains("space-readout-speed") ||
        element.classList.contains("space-ship-tag-text");
      const text = element.children.length === 0 && !readout ? element.textContent : "";
      return `${element.tagName}[${attributes}]{${style}}${text}`;
    })
    .join("\n");
}

// The test setup's stand-in, restored after a test replaces it.
const setupMatchMedia = Object.getOwnPropertyDescriptor(window, "matchMedia")
  ?.value as typeof window.matchMedia;

afterEach(async () => {
  vi.restoreAllMocks();
  window.matchMedia = setupMatchMedia;
  await i18n.changeLanguage("en");
});

describe("the Space hero", () => {
  it("shows the copy at once, then the drawing as one described image", async () => {
    await i18n.changeLanguage("en");
    let release = () => {};
    plateChunk.held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { container } = renderSpaceHero();

    // The copy and the link never wait for the drawing's chunks: the scene's
    // component and its plate are each loaded on demand (only Space visitors
    // download them), and the scene fills the stage when it arrives.
    const stage = container.querySelector(".rocket-camera-stage");
    expect(stage?.querySelector("h1.hero-title")?.textContent).toBe("Morgan’s Blog");
    expect(stage?.querySelector(".hero-signal")?.textContent).toBe(LOGBOOK_LINK);
    expect(container.querySelector(".space-scene")).toBeNull();

    // While its plate is on the way, the scene is hidden from assistive
    // technology and not drawn.
    await waitFor(() => {
      expect(container.querySelector(".space-scene")).not.toBeNull();
    });
    const scene = container.querySelector(".space-scene");
    expect(scene?.getAttribute("aria-hidden")).toBe("true");
    expect(scene?.getAttribute("data-ready")).toBe("false");
    expect(scene?.getAttribute("role")).toBeNull();

    plateChunk.held = null;
    release();
    await waitFor(() => {
      expect(scene?.getAttribute("role")).toBe("img");
    });
    expect(scene?.getAttribute("aria-hidden")).toBeNull();
    expect(scene?.getAttribute("aria-label")).toBe(
      "Plotted drawing of a Saturn flyby: the spacecraft’s course bends 72.1° round the planet and its rings, passing 2.60 Saturn radii from its centre at 25.57 km/s, with the velocity profile underneath.",
    );
    // Its planes, its ship and its strip are hidden from assistive
    // technology, and nothing in it takes focus.
    const parts = container.querySelectorAll(".space-layer, .space-ship, .space-strip");
    expect(parts.length).toBe(6);
    parts.forEach((part) => {
      expect(part.getAttribute("aria-hidden")).toBe("true");
    });
    expect(
      container.querySelectorAll(".space-scene a, .space-scene button, .space-scene [tabindex]"),
    ).toHaveLength(0);

    // The link to the Logbook is the hero's only control, in its live slot.
    const controls = stage?.querySelectorAll("a, button, input, select, textarea, [tabindex]");
    expect(controls).toHaveLength(1);
    const link = controls?.[0];
    expect(link?.textContent).toBe(LOGBOOK_LINK);
    expect(link?.getAttribute("href")).toBe("#rocket-logbook");
    expect(link?.closest(".hero-signal-slot")?.getAttribute("aria-live")).toBe("polite");
    expect(link?.closest(".space-scene")).toBeNull();
  });

  it("describes the drawing in French, with French numbers", async () => {
    await i18n.changeLanguage("fr");
    const { container } = renderSpaceHero("/fr");

    await waitFor(() => {
      expect(container.querySelector(".space-scene")?.getAttribute("role")).toBe("img");
    });
    expect(container.querySelector(".space-scene")?.getAttribute("aria-label")).toBe(
      "Dessin technique d’un survol de Saturne\u00a0: la trajectoire du vaisseau s’infléchit de 72,1° autour de la planète et de ses anneaux, passe à 2,60 rayons saturniens de son centre à 25,57 km/s, avec le profil de vitesse en dessous.",
    );
    expect(container.querySelector(".space-strip-profile")?.textContent).toBe(
      "Profil de vitesse",
    );
  });

  it("frames the whole plate in a landscape box and opens at the comp's moment", async () => {
    givePlateBox(1440, 726);
    const { container } = renderSpaceHero();
    await waitFor(() => {
      expect(readout(container).time).not.toBe("");
    });

    const scene = container.querySelector(".space-scene");
    expect(scene?.getAttribute("data-framing")).toBe("wide");
    expect(scene?.getAttribute("data-ready")).toBe("true");
    container.querySelectorAll(".space-layer-art, .space-course").forEach((svg) => {
      expect(svg.getAttribute("viewBox")).toBe("0 0 1440 726");
    });
    // The comp's opening: T−6.9 h, 18.04 km/s, the ship where the comp
    // draws it, heading up the course.
    expect(readout(container)).toEqual({ time: "T−6.9\u00a0h", speed: "18.04\u00a0km/s" });
    const ship = shipPosition(container);
    expect(ship.x).toBeCloseTo(SPACE_FLYBY.opening.x, 0);
    expect(ship.y).toBeCloseTo(SPACE_FLYBY.opening.y, 0);
    expect(ship.heading).toBeLessThan(0);
    // Nothing flown yet in the window, nothing received, the stars at rest.
    const lit = litShares(container, ".space-route-lit");
    expect(lit.length).toBeGreaterThan(80);
    expect(lit.every((segment) => segment.opacity === "0" && segment.share === 0)).toBe(true);
    expect(received(container)).toEqual(["0", "0", "0"]);
    expect(container.querySelector<HTMLElement>(".space-layer-stars")?.style.transform).toBe(
      "translate3d(0.00px, 0.00px, 0)",
    );
    // Every mark of the comp is named.
    const names = Array.from(container.querySelectorAll(".space-scene text")).map(
      (text) => text.textContent,
    );
    for (const name of [
      "SaturnR 60\u202f268\u00a0km",
      "Closest approach2.60\u00a0R · 25.57\u00a0km/s",
      "TCM-3burn 1.9 m/s",
      "Cassini division",
      "Mimas",
      "Enceladus",
      "Tethys",
      "Canopusstar tracker ref.",
      "To Sun · Earth",
    ]) {
      expect(names).toContain(name);
    }
    // The frame of planet radii runs along the top.
    expect(container.querySelector(".space-frame")).toBeTruthy();
  });

  it("frames Saturn and the flyby in a portrait box, the ship in frame", async () => {
    givePlateBox(390, 647);
    const { container } = renderSpaceHero();
    await waitFor(() => {
      expect(readout(container).time).not.toBe("");
    });

    expect(container.querySelector(".space-scene")?.getAttribute("data-framing")).toBe(
      "compact",
    );
    // No frame on the narrow plate, and no reading beside the ship: the
    // strip reads it.
    expect(container.querySelector(".space-frame")).toBeNull();
    expect(container.querySelector(".space-ship-tag")).toBeNull();
    // The flight starts where the course enters the picture for good: later
    // than on the wide plate, before closest approach.
    const start = hours(readout(container).time);
    expect(start).toBeGreaterThan(SPACE_FLYBY.opening.t);
    expect(start).toBeLessThan(0);
    const ship = shipPosition(container);
    expect(ship.x).toBeGreaterThanOrEqual(22);
    expect(ship.x).toBeLessThanOrEqual(390 - 22);
    expect(ship.y).toBeGreaterThanOrEqual(22);
    expect(ship.y).toBeLessThanOrEqual(647 - 22);
  });

  it("shows the poster when motion is reduced: past the third transmission", async () => {
    window.matchMedia = matchOnly(["(prefers-reduced-motion: reduce)"]);
    givePlateBox(1440, 726);
    const { container } = renderSpaceHero();
    await waitFor(() => {
      expect(readout(container).time).not.toBe("");
    });

    expect(readout(container).time).toBe("T+1.7\u00a0h");
    expect(received(container)).toEqual(["1", "1", "1"]);
    // The course is drawn up to the ship, the rest of the window ahead.
    const lit = litShares(container, ".space-route-lit");
    const flown = lit.filter((segment) => segment.opacity === "1").length;
    expect(flown).toBeGreaterThan(lit.length * 0.9);
    expect(flown).toBeLessThan(lit.length);
    expect(lit.at(-1)).toEqual({ opacity: "0", share: 0 });
    // A still: the stars are not displaced.
    expect(container.querySelector<HTMLElement>(".space-layer-stars")?.style.transform).toBe(
      "translate3d(0.00px, 0.00px, 0)",
    );
  });
});

describe("the Space scene under the camera", () => {
  async function renderScene() {
    givePlateBox(1440, 726);
    const onReady = vi.fn<(scene: SpaceSceneHandle | null) => void>();
    const view = render(<SpaceScene onReady={onReady} />);
    await waitFor(() => {
      expect(onReady).toHaveBeenCalled();
    });
    const handle = onReady.mock.calls.at(-1)?.[0];
    if (!handle) {
      throw new Error("the scene did not register");
    }
    return { ...view, onReady, handle };
  }

  it("flies the ship forward with the scroll and lands at the window's end", async () => {
    const { container, handle } = await renderScene();
    const positions = [0, 0.25, 0.5, 0.75, 1].map((progress) => {
      act(() => {
        handle.draw(computeRocketVars(progress, false));
      });
      return { time: hours(readout(container).time), ship: shipPosition(container) };
    });

    positions.slice(1).forEach((position, index) => {
      const before = positions[index];
      expect(position.time).toBeGreaterThan(before?.time ?? Number.POSITIVE_INFINITY);
      expect(position.ship.x).toBeGreaterThan(before?.ship.x ?? Number.POSITIVE_INFINITY);
    });
    // At the end: T+2.0 h, the whole window flown, every transmission in.
    const end = courseAt(SPACE_COURSE, 2);
    expect(readout(container)).toEqual({ time: "T+2.0\u00a0h", speed: "22.94\u00a0km/s" });
    expect(shipPosition(container).x).toBeCloseTo(end.x, 0);
    expect(shipPosition(container).y).toBeCloseTo(end.y, 0);
    expect(received(container)).toEqual(["1", "1", "1"]);
    const lit = litShares(container, ".space-route-lit");
    expect(lit.every((segment) => segment.opacity === "1" && segment.share === 1)).toBe(true);
    // The strip's marker reaches the same moment on its time axis.
    const marker = container.querySelector<HTMLElement>(".space-strip-marker");
    expect(marker?.style.transform).toMatch(/^translate3d\(91\.667%, -?[\d.]+px, 0\)$/);
    // The stars drifted by the full, small amount.
    expect(container.querySelector<HTMLElement>(".space-layer-stars")?.style.transform).toBe(
      "translate3d(-10.00px, 4.00px, 0)",
    );
  });

  it("names closest approach on the readout", async () => {
    const { container, handle } = await renderScene();
    // The window opens at T−6.9 h and ends at T+2 h: closest approach is
    // 6.9 / 8.9 of the way; find the scroll that flies there.
    let low = 0;
    let high = 1;
    for (let step = 0; step < 40; step += 1) {
      const middle = (low + high) / 2;
      const time = -6.9 + computeRocketVars(middle, false).journey * 8.9;
      if (time < 0) {
        low = middle;
      } else {
        high = middle;
      }
    }
    act(() => {
      handle.draw(computeRocketVars(high, false));
    });

    expect(readout(container)).toEqual({ time: "CA", speed: "25.57\u00a0km/s" });
    expect(received(container)).toEqual(["1", "1", "0"]);
  });

  it("reads the ship's time and speed beside it, and hides the reading where it has no room", async () => {
    const { container, handle } = await renderScene();
    const tag = container.querySelector<HTMLElement>(".space-ship-tag");
    const above = container.querySelector<SVGTextElement>(".space-ship-tag-above");
    const below = container.querySelector<SVGTextElement>(".space-ship-tag-below");
    // One line in the plate's value type, on a halo.
    expect(above?.closest("svg")?.classList.contains("space-annotations")).toBe(true);
    expect(above?.classList.contains("space-halo")).toBe(true);

    // At rest: the comp's reading, over the course, ending at the ship; it
    // follows the ship by the same translation.
    act(() => {
      handle.draw(computeRocketVars(0, false));
    });
    expect(above?.textContent).toBe("T−6.9\u00a0h · 18.04\u00a0km/s");
    expect(above?.style.opacity).toBe("1");
    expect(below?.style.opacity).toBe("0");
    expect(above?.getAttribute("text-anchor")).toBe("end");
    expect(Number(above?.getAttribute("y"))).toBeLessThan(0);
    const ship = shipPosition(container);
    expect(tag?.style.transform).toBe(
      `translate3d(${ship.x.toFixed(1)}px, ${ship.y.toFixed(1)}px, 0)`,
    );

    // A little later the figures follow the readout.
    act(() => {
      handle.draw(computeRocketVars(0.12, false));
    });
    expect(above?.style.opacity).toBe("1");
    expect(above?.textContent).toBe(`${readout(container).time} · ${readout(container).speed}`);

    // Once the burn's label takes the place over the course, the reading
    // moves under it rather than hide, and only one place shows at a time.
    let low = 0;
    let high = 1;
    for (let step = 0; step < 40; step += 1) {
      const middle = (low + high) / 2;
      const time = -6.9 + computeRocketVars(middle, false).journey * 8.9;
      if (time < -3) {
        low = middle;
      } else {
        high = middle;
      }
    }
    act(() => {
      handle.draw(computeRocketVars(high, false));
    });
    expect(above?.style.opacity).toBe("0");
    expect(below?.style.opacity).toBe("1");
    expect(Number(below?.getAttribute("y"))).toBeGreaterThan(0);
    expect(below?.textContent).toBe(`${readout(container).time} · ${readout(container).speed}`);
    const shown = Array.from(container.querySelectorAll<SVGTextElement>(".space-ship-tag-text")).filter(
      (element) => element.style.opacity === "1",
    );
    expect(shown).toEqual([below]);

    // At the end of the flight the 1440px plate has no room for it beside
    // the ship (Enceladus, the rings, the plate's edge): it is hidden.
    act(() => {
      handle.draw(computeRocketVars(1, false));
    });
    for (const element of container.querySelectorAll<SVGTextElement>(".space-ship-tag-text")) {
      expect(element.style.opacity).toBe("0");
    }
  });

  it("changes only transforms, opacities and the readouts during scroll", async () => {
    const { container, handle } = await renderScene();
    act(() => {
      handle.draw(computeRocketVars(0.2, false));
    });
    const before = staticSnapshot(container);
    const shipBefore = shipPosition(container);

    act(() => {
      handle.draw(computeRocketVars(0.7, false));
    });

    expect(staticSnapshot(container)).toBe(before);
    expect(shipPosition(container)).not.toEqual(shipBefore);
  });

  it("unregisters from the camera when it unmounts", async () => {
    const { onReady, unmount } = await renderScene();
    const calls = onReady.mock.calls.length;

    unmount();

    expect(onReady).toHaveBeenCalledTimes(calls + 1);
    expect(onReady).toHaveBeenLastCalledWith(null);
  });
});
