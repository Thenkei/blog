import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../../src/i18n/config";
import { ParallaxHero } from "../../src/shared/components/ParallaxHero";
import { SpaceScene } from "../../src/shared/components/parallax/SpaceScene";
import { SPACE_COURSE } from "../../src/shared/components/parallax/spaceCourse";
import {
  SPACE_LOW_QUERY,
  SPACE_PORTRAIT_QUERY,
  SPACE_VIEW_BOXES,
  type SceneClearing,
} from "../../src/shared/components/parallax/spaceFraming";
import { SPACE_SCENE_GEOMETRY } from "../../src/shared/components/parallax/spaceSceneGeometry";
import {
  computeRocketVars,
  formatPlaneTransform,
  formatShipTransform,
  locateShip,
  type StageFrame,
} from "../../src/shared/components/parallax/useRocketCamera";

const SIGNAL = "Signal detected // 3 personal transmissions";

function renderSpaceHero() {
  return render(
    <MemoryRouter initialEntries={["/en"]}>
      <ParallaxHero
        themeMode="rocket"
        title="Morgan's Blog"
        subtitle="Engineering, running, evolution"
        signal={SIGNAL}
      />
    </MemoryRouter>,
  );
}

async function renderSpaceScene() {
  const view = renderSpaceHero();
  await waitFor(() => {
    expect(view.container.querySelectorAll(".rocket-layer")).toHaveLength(3);
  });
  return view;
}

const defaultMatchMedia = window.matchMedia.bind(window);

/** Lets the given media queries match, on top of the test setup's mock. */
function matchMediaQueries(...queries: string[]) {
  window.matchMedia = (query: string) => ({
    ...defaultMatchMedia(query),
    matches: queries.includes(query) || defaultMatchMedia(query).matches,
  });
}

afterEach(() => {
  window.matchMedia = defaultMatchMedia;
});

/** The faint and mid stars a scene draws: one `M x y h0` per dot. */
function drawnDots(container: HTMLElement): { x: number; y: number }[] {
  return Array.from(container.querySelectorAll(".rocket-stars g path")).flatMap((path) =>
    Array.from((path.getAttribute("d") ?? "").matchAll(/M(-?[\d.]+) (-?[\d.]+)h0/g), (match) => ({
      x: Number(match[1]),
      y: Number(match[2]),
    })),
  );
}

/** The stage as jsdom lays it out: no size, so no drop either. */
const UNLAID_STAGE: StageFrame = { framing: "wide", width: 0, height: 0, drop: 0 };

/** The three elements the camera writes on, every frame. */
function movingParts(container: HTMLElement) {
  return {
    stage: container.querySelector<HTMLElement>(".rocket-camera-stage"),
    planet: container.querySelector<HTMLElement>(".rocket-layer-planet"),
    flight: container.querySelector<HTMLElement>(".rocket-layer-flight"),
    ship: container.querySelector<SVGGElement>(".rocket-ship"),
  };
}

const ALL_DOTS =
  [...SPACE_SCENE_GEOMETRY.stars.faint, ...SPACE_SCENE_GEOMETRY.stars.mid].reduce(
    (sum, group) => sum + group.length,
    0,
  ) / 2;

describe("Space hero", () => {
  it("renders the pinned stage with the copy first and three planes once loaded", async () => {
    const { container } = renderSpaceHero();
    const stage = container.querySelector(
      ".rocket-camera-shell > .rocket-camera-sticky > .rocket-camera-stage",
    );

    expect(stage).toBeTruthy();
    // The title never waits for the scene, which loads on demand.
    expect(stage?.querySelector(".hero-content > h1.hero-title")?.textContent).toBe(
      "Morgan's Blog",
    );
    await waitFor(() => {
      expect(container.querySelectorAll(".rocket-layer")).toHaveLength(3);
    });
    const layers = Array.from(container.querySelectorAll(".rocket-layer"));
    expect(layers.map((layer) => layer.classList[1])).toEqual([
      "rocket-layer-stars",
      "rocket-layer-planet",
      "rocket-layer-flight",
    ]);
    // The planes come before the copy, which stays above them.
    expect(layers.every((layer) => layer.parentElement === stage)).toBe(true);
    expect(stage?.lastElementChild?.classList.contains("hero-content")).toBe(true);
    // Neither the old relief pattern nor the old asteroid plane remain.
    expect(container.querySelector(".topographic-field")).toBeFalsy();
    expect(container.querySelector(".rocket-layer-asteroids")).toBeFalsy();
  });

  it("puts each scroll-driven element on its own hook", async () => {
    const { container } = await renderSpaceScene();
    const stars = container.querySelector(".rocket-layer-stars");
    const planet = container.querySelector(".rocket-layer-planet");
    const flight = container.querySelector(".rocket-layer-flight");

    // The stars do not move: a sky and a clipped field under the header.
    expect(stars?.querySelector(":scope > svg.rocket-sky")).toBeTruthy();
    expect(stars?.querySelector(":scope > .rocket-stars > svg")).toBeTruthy();
    // The planet, its rings and the moon's dotted orbit are one plane.
    expect(planet?.querySelector(".rocket-orbit")).toBeTruthy();
    // The course, its wake, its checkpoints, the lit orbit and the ship
    // share the planet's units on a plane of their own.
    expect(flight?.querySelector(".rocket-route-bed")).toBeTruthy();
    expect(flight?.querySelector(".rocket-arrival")).toBeTruthy();
    expect(flight?.querySelector(".rocket-ship .rocket-ship-hull")).toBeTruthy();
    expect(flight?.querySelector(".rocket-ship .rocket-ship-exhaust-main")).toBeTruthy();

    // All planes look at the same part of the scene.
    const viewBoxes = Array.from(container.querySelectorAll(".rocket-layer svg")).map((svg) =>
      svg.getAttribute("viewBox"),
    );
    expect(viewBoxes).toHaveLength(4);
    expect(new Set(viewBoxes)).toEqual(new Set([SPACE_VIEW_BOXES.wide]));
  });

  it("lights the wake piece by piece and fills each checkpoint once passed", async () => {
    const { container } = await renderSpaceScene();
    const wake = container.querySelector<SVGGElement>(".rocket-wake");
    const pieces = Array.from(wake?.querySelectorAll<SVGPathElement>("path") ?? []);

    expect(wake?.style.getPropertyValue("--piece-share")).toBe(
      String(SPACE_SCENE_GEOMETRY.wakeShare),
    );
    expect(pieces).toHaveLength(SPACE_SCENE_GEOMETRY.wake.length);
    expect(pieces.length).toBeGreaterThan(100);
    const starts = pieces.map((piece) => Number(piece.style.getPropertyValue("--piece-at")));
    starts.slice(1).forEach((start, index) => {
      expect(start).toBeGreaterThan(starts[index]!);
    });
    expect(starts[starts.length - 1]).toBeLessThan(1);

    const checkpoints = Array.from(
      container.querySelectorAll<SVGGElement>(".rocket-checkpoint"),
    );
    expect(
      checkpoints.map((checkpoint) => Number(checkpoint.style.getPropertyValue("--checkpoint-at"))),
    ).toEqual(SPACE_SCENE_GEOMETRY.checkpoints.map((checkpoint) => checkpoint.at));
    checkpoints.forEach((checkpoint) => {
      expect(checkpoint.querySelector(".rocket-checkpoint-ring")).toBeTruthy();
      expect(checkpoint.querySelector(".rocket-checkpoint-core")).toBeTruthy();
    });
  });

  it("writes the first frame of the flight on the moving planes before any scroll", async () => {
    const { container } = await renderSpaceScene();
    const { stage, planet, flight, ship } = movingParts(container);
    const start = computeRocketVars(0, "wide");
    // Without layout (jsdom) the whole course is the visible one.
    const pose = locateShip(SPACE_COURSE, 0, start.routeProgress, "wide");
    const transform = formatPlaneTransform(start.sink, UNLAID_STAGE);

    expect(stage?.getAttribute("data-framing")).toBe("wide");
    // One transform for both planes: the course cannot drift off the planet.
    expect(transform).toBe("translate3d(0, 0.00px, 0)");
    expect(planet?.style.transform).toBe(transform);
    expect(flight?.style.transform).toBe(transform);
    // The flight plane alone carries the ship's place and the arrival.
    expect(flight?.style.getPropertyValue("--rocket-route")).toBe(
      pose.routeFraction.toFixed(4),
    );
    expect(flight?.style.getPropertyValue("--rocket-arrival")).toBe("0.000");
    expect(ship?.getAttribute("transform")).toBe(formatShipTransform(pose));
    // Nothing per frame on the stage or the planet: a custom property there
    // would reach the gradients of the sky and the planet, and have them
    // painted again on every frame.
    expect(stage?.getAttribute("style") ?? "").not.toMatch(/--rocket-/);
    expect(planet?.getAttribute("style") ?? "").not.toMatch(/--rocket-/);
    expect(container.querySelector(".rocket-layer-stars")?.getAttribute("style") ?? "").toBe(
      "",
    );
  });

  it("draws the poster frame once when the reader prefers reduced motion", async () => {
    matchMediaQueries("(prefers-reduced-motion: reduce)");
    const { container } = await renderSpaceScene();
    const { stage, planet, flight, ship } = movingParts(container);
    const poster = computeRocketVars(0, "wide", true);
    const pose = locateShip(SPACE_COURSE, 0, poster.routeProgress, "wide");

    expect(flight?.style.getPropertyValue("--rocket-route")).toBe(
      pose.routeFraction.toFixed(4),
    );
    // The ship has passed the first checkpoint; the camera is at rest.
    expect(Number(flight?.style.getPropertyValue("--rocket-route"))).toBeGreaterThan(
      SPACE_SCENE_GEOMETRY.checkpoints[0].at,
    );
    expect(planet?.style.transform).toBe("translate3d(0, 0.00px, 0)");
    expect(flight?.style.transform).toBe("translate3d(0, 0.00px, 0)");
    expect(flight?.style.getPropertyValue("--rocket-arrival")).toBe("0.000");
    expect(ship?.getAttribute("transform")).toBe(formatShipTransform(pose));
    expect(stage?.getAttribute("style") ?? "").not.toMatch(/--rocket-/);
  });

  it("is decorative: every plane is hidden, the signal link is the only control", async () => {
    const { container } = await renderSpaceScene();
    const stage = container.querySelector<HTMLElement>(".rocket-camera-stage");

    container.querySelectorAll(".rocket-layer").forEach((layer) => {
      expect(layer.getAttribute("aria-hidden")).toBe("true");
    });
    container.querySelectorAll(".rocket-layer svg").forEach((svg) => {
      expect(svg.getAttribute("focusable")).toBe("false");
    });
    const controls = stage?.querySelectorAll("a, button, input, select, textarea, [tabindex]");
    expect(controls).toHaveLength(1);
    const signal = controls?.[0];
    expect(signal?.getAttribute("href")).toBe("#rocket-logbook");
    expect(signal?.textContent).toBe(SIGNAL);
    expect(signal?.closest(".hero-signal-slot")?.getAttribute("aria-live")).toBe("polite");
  });

  it("keeps the count with its noun, so a wrapping link breaks after the slashes", async () => {
    const { container } = await renderSpaceScene();
    const signal = container.querySelector<HTMLAnchorElement>(".rocket-camera-stage .hero-signal");
    const words = signal?.querySelector(".hero-signal-text");

    // The words after " // " are one unit (scene-space.css keeps it on one
    // line on phones); the link's name is the whole sentence, unchanged.
    expect(words?.querySelectorAll(".hero-signal-tail")).toHaveLength(1);
    expect(words?.querySelector(".hero-signal-tail")?.textContent).toBe(
      "3 personal transmissions",
    );
    expect(words?.firstChild?.textContent).toBe("Signal detected // ");
    expect(signal).toHaveAccessibleName(SIGNAL);
  });

  it("uses no filter, mask or clip anywhere in the scene", async () => {
    const { container } = await renderSpaceScene();
    const scene = Array.from(container.querySelectorAll(".rocket-layer"));

    for (const layer of scene) {
      expect(layer.querySelectorAll("filter, mask, clipPath, pattern, image")).toHaveLength(0);
      expect(layer.querySelectorAll("[filter], [mask], [clip-path]")).toHaveLength(0);
    }
  });

  it("switches to the portrait crop on upright screens", async () => {
    matchMediaQueries(SPACE_PORTRAIT_QUERY);
    const { container } = await renderSpaceScene();
    const stage = container.querySelector<HTMLElement>(".rocket-camera-stage");

    expect(stage?.getAttribute("data-framing")).toBe("portrait");
    const viewBoxes = Array.from(container.querySelectorAll(".rocket-layer svg")).map((svg) =>
      svg.getAttribute("viewBox"),
    );
    expect(new Set(viewBoxes)).toEqual(new Set([SPACE_VIEW_BOXES.portrait]));
    // The ship is drawn larger where the crop shows the scene smaller.
    expect(container.querySelector(".rocket-ship")?.getAttribute("transform")).toContain(
      "scale(1.440)",
    );
  });

  it("switches to the low crop in short windows", async () => {
    matchMediaQueries(SPACE_LOW_QUERY);
    const { container } = await renderSpaceScene();

    expect(
      container.querySelector(".rocket-camera-stage")?.getAttribute("data-framing"),
    ).toBe("low");
    expect(container.querySelector(".rocket-layer svg")?.getAttribute("viewBox")).toBe(
      SPACE_VIEW_BOXES.low,
    );
  });
});

describe("Space scene stars", () => {
  it("draws every star of the field when nothing is to be kept clear", () => {
    const { container } = render(<SpaceScene framing="wide" />);

    expect(drawnDots(container)).toHaveLength(ALL_DOTS);
    expect(container.querySelectorAll(".rocket-stars circle")).toHaveLength(
      SPACE_SCENE_GEOMETRY.stars.bright.length,
    );
  });

  it("leaves out the stars in the clearings around the copy, and only those", () => {
    const clearing: SceneClearing = [267, 124, 1093, 496];
    const { container } = render(<SpaceScene framing="wide" clearings={[clearing]} />);
    const [left, top, right, bottom] = clearing;
    const inside = ({ x, y }: { x: number; y: number }) =>
      x > left && x < right && y > top && y < bottom;
    const dots = drawnDots(container);
    const field = [...SPACE_SCENE_GEOMETRY.stars.faint, ...SPACE_SCENE_GEOMETRY.stars.mid]
      .flatMap((group) => Array.from({ length: group.length / 2 }, (_, index) => ({
        x: group[index * 2]!,
        y: group[index * 2 + 1]!,
      })));

    expect(dots.some(inside)).toBe(false);
    expect(field.some(inside)).toBe(true);
    expect(dots).toHaveLength(field.filter((dot) => !inside(dot)).length);
  });

  it("keeps a bright star's spikes out of a clearing too", () => {
    const spiked = SPACE_SCENE_GEOMETRY.stars.bright.find((star) => star.kind === "spiked")!;
    // A clearing that ends 10 units left of the star: its spike reaches 15.
    const clearing: SceneClearing = [spiked.x - 200, spiked.y - 50, spiked.x - 10, spiked.y + 50];
    const { container } = render(<SpaceScene framing="wide" clearings={[clearing]} />);

    const circles = Array.from(container.querySelectorAll(".rocket-stars circle")).map(
      (circle) => `${circle.getAttribute("cx")} ${circle.getAttribute("cy")}`,
    );
    expect(circles).not.toContain(`${spiked.x} ${spiked.y}`);
    expect(circles).toHaveLength(SPACE_SCENE_GEOMETRY.stars.bright.length - 1);
  });

  it("calls back once mounted and again for a new framing, not for new clearings", () => {
    const onReady = vi.fn();
    const { rerender } = render(<SpaceScene framing="wide" onReady={onReady} />);

    expect(onReady).toHaveBeenCalledTimes(1);
    rerender(<SpaceScene framing="wide" clearings={[[0, 0, 10, 10]]} onReady={onReady} />);
    expect(onReady).toHaveBeenCalledTimes(1);
    rerender(<SpaceScene framing="portrait" onReady={onReady} />);
    expect(onReady).toHaveBeenCalledTimes(2);
  });
});
