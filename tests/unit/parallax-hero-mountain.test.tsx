import { act, render, waitFor } from "@testing-library/react";
import { useLayoutEffect, useRef } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../../src/i18n/config";
import { ParallaxHero } from "../../src/shared/components/ParallaxHero";
import type { ThemeMode } from "../../src/app/providers/ThemeProvider";
import { loadMountainScene } from "../../src/shared/components/parallax/loadMountainScene";
import { MountainHeroScene } from "../../src/shared/components/parallax/MountainHeroScene";
import {
  computeMultiplaneVars,
  formatTrailTransforms,
} from "../../src/shared/components/parallax/useMultiplaneCamera";
import {
  MOUNTAIN_PORTRAIT_QUERY,
  MOUNTAIN_VIEW_BOXES,
} from "../../src/shared/components/parallax/mountainFraming";
import { MOUNTAIN_SCENE_GEOMETRY } from "../../src/shared/components/parallax/mountainSceneGeometry";

function heroForTheme(themeMode: ThemeMode) {
  return (
    <MemoryRouter initialEntries={["/en"]}>
      <ParallaxHero
        themeMode={themeMode}
        title="Morgan's Blog"
        subtitle="Engineering / Running / Evolution"
      />
    </MemoryRouter>
  );
}

function renderHero(themeMode: ThemeMode) {
  return render(heroForTheme(themeMode));
}

async function renderTrailScene() {
  const view = renderHero("mountain");
  await waitFor(() => {
    expect(view.container.querySelectorAll(".mountain-layer")).toHaveLength(3);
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
  vi.restoreAllMocks();
});

/** The elements the camera writes on. */
function movingParts(container: HTMLElement) {
  return {
    stage: container.querySelector<HTMLElement>(".mountain-camera-stage"),
    far: container.querySelector<HTMLElement>(".mountain-layer-far"),
    near: container.querySelector<HTMLElement>(".mountain-layer-near"),
    sun: container.querySelector<SVGSVGElement>("svg.mountain-sunrise"),
    stars: container.querySelector<HTMLElement>(".mountain-stars"),
    alpenglow: container.querySelector<SVGSVGElement>("svg.mountain-alpenglow"),
    journey: container.querySelector<SVGGElement>(".mountain-trail-journey"),
  };
}

/** The frame as jsdom lays it out: no size, so no drop either. */
const UNLAID_STAGE = { framing: "wide", height: 0, drop: 0 } as const;

/**
 * A pinned shell at the top of the page, as a browser would lay it out:
 * 1900px tall over a 900px stage (1000px of scroll), the window scrolled by
 * `scrollY`.
 */
function layOutShell(scrollY: number) {
  vi.spyOn(window, "scrollY", "get").mockImplementation(() => scrollY);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.classList.contains("mountain-camera-shell")) return 1900;
    if (this.classList.contains("mountain-camera-stage")) return 900;
    return 0;
  });
  const shellBox = vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLElement) {
      const top = this.classList.contains("mountain-camera-shell") ? -window.scrollY : 0;
      return { x: 0, y: top, top, left: 0, right: 0, bottom: top, width: 0, height: 0, toJSON: () => ({}) };
    });
  return shellBox;
}

describe("ParallaxHero themed cameras", () => {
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

  it("renders sticky multiplane shell with exactly three mountain depth layers", async () => {
    const { container } = renderHero("mountain");

    expect(container.querySelector(".mountain-camera-shell")).toBeTruthy();
    expect(
      container.querySelector(".mountain-camera-shell > .mountain-camera-sticky > .mountain-camera-stage"),
    ).toBeTruthy();
    // The title never waits for the scene, which loads on demand.
    expect(container.querySelector(".mountain-camera-stage .hero-title")).toBeTruthy();
    await waitFor(() => {
      expect(container.querySelectorAll(".mountain-layer")).toHaveLength(3);
    });
    const layers = Array.from(container.querySelectorAll(".mountain-layer"));
    expect(layers.map((layer) => layer.classList[1])).toEqual([
      "mountain-layer-sky",
      "mountain-layer-far",
      "mountain-layer-near",
    ]);
    expect(container.querySelector(".mountain-trail-journey")).toBeTruthy();
    expect(container.querySelector(".mountain-route-line")).toBeTruthy();
    expect(container.querySelector(".mountain-cinematic-runner")).toBeTruthy();
    // The old relief pattern is gone from the trail hero.
    expect(container.querySelector(".topographic-field")).toBeFalsy();
  });

  it("puts each scroll-driven element on its own hook", async () => {
    const { container } = await renderTrailScene();
    const sky = container.querySelector(".mountain-layer-sky");
    const far = container.querySelector(".mountain-layer-far");

    // The sky does not move; the stars fade on their own, the sun rises on
    // its own, the sunrise light on the massif fades in on its own.
    expect(sky?.querySelector(":scope > svg.mountain-sky")).toBeTruthy();
    expect(sky?.querySelector(":scope > .mountain-stars > svg")).toBeTruthy();
    expect(sky?.querySelector(":scope > svg.mountain-sunrise circle")).toBeTruthy();
    // The sunrise light is an SVG of its own on the far plane, not a part of
    // the plane's drawing: its fade never has the plane painted again.
    expect(far?.querySelector(":scope > svg.mountain-alpenglow")).toBeTruthy();
    expect(far?.querySelectorAll(":scope > svg")).toHaveLength(2);
    expect(far?.querySelector(":scope > svg:first-child .mountain-alpenglow")).toBeNull();
    expect(
      far?.querySelectorAll("svg.mountain-alpenglow > path"),
    ).toHaveLength(MOUNTAIN_SCENE_GEOMETRY.massifLit.length);
  });

  it("keeps the trail and the runner inside the plane of the slope they sit on", async () => {
    const { container } = await renderTrailScene();
    const near = container.querySelector(".mountain-layer-near");

    // Drawn in the terrain's own coordinate system, they cannot drift apart
    // from it when the camera moves or the frame changes shape.
    expect(near?.querySelector(".mountain-route-line")).toBeTruthy();
    expect(near?.querySelector(".mountain-cinematic-runner")).toBeTruthy();
    expect(near?.querySelector(".mountain-pass .mountain-pass-pole")).toBeTruthy();
    expect(near?.querySelector(".mountain-pass .mountain-pass-flag")).toBeTruthy();
    expect(near?.querySelectorAll(".mountain-checkpoint")).toHaveLength(2);

    // Sky, stars, far and near share the framing's view of the scene.
    const viewBoxes = Array.from(
      container.querySelectorAll(
        ".mountain-layer svg:not(.mountain-sunrise):not(.mountain-alpenglow)",
      ),
    ).map((svg) => svg.getAttribute("viewBox"));
    expect(viewBoxes).toHaveLength(4);
    expect(new Set(viewBoxes)).toEqual(new Set([MOUNTAIN_VIEW_BOXES.wide]));

    // The sunrise light's viewBox is the box of the lit faces, in scene
    // units, placed on the plane by the same units; every face is inside it.
    const alpenglow = container.querySelector<SVGSVGElement>("svg.mountain-alpenglow");
    const [left, top, width, height] = (alpenglow?.getAttribute("viewBox") ?? "")
      .split(" ")
      .map(Number);
    expect(alpenglow?.style.getPropertyValue("--lit-left")).toBe(String(left));
    expect(alpenglow?.style.getPropertyValue("--lit-top")).toBe(String(top));
    expect(alpenglow?.style.getPropertyValue("--lit-width")).toBe(String(width));
    expect(alpenglow?.style.getPropertyValue("--lit-height")).toBe(String(height));
    for (const face of MOUNTAIN_SCENE_GEOMETRY.massifLit) {
      for (const [, x, y] of face.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) {
        expect(Number(x)).toBeGreaterThan(left!);
        expect(Number(x)).toBeLessThan(left! + width!);
        expect(Number(y)).toBeGreaterThan(top!);
        expect(Number(y)).toBeLessThan(top! + height!);
      }
    }
    // A small layer: well under a tenth of the plane's area.
    expect(width! * height!).toBeLessThan((1920 * 1080) / 10);

    // The sun is a small SVG of its own, its viewBox the disc's square in
    // scene units, placed on the scene by the same units.
    const { sun } = MOUNTAIN_SCENE_GEOMETRY;
    const sunrise = container.querySelector<SVGSVGElement>("svg.mountain-sunrise");
    expect(sunrise?.getAttribute("viewBox")).toBe(
      `${sun.x - sun.r} ${sun.y - sun.r} ${sun.r * 2} ${sun.r * 2}`,
    );
    expect(sunrise?.style.getPropertyValue("--sun-left")).toBe(String(sun.x - sun.r));
    expect(sunrise?.style.getPropertyValue("--sun-top")).toBe(String(sun.y - sun.r));
    expect(sunrise?.style.getPropertyValue("--sun-size")).toBe(String(sun.r * 2));
  });

  it("lights the trail step by step and fills each checkpoint once passed", async () => {
    const { container } = await renderTrailScene();
    const lit = container.querySelector<SVGGElement>(".mountain-route-lit");
    const steps = Array.from(lit?.querySelectorAll<SVGPathElement>("path") ?? []);

    expect(lit?.style.getPropertyValue("--step-share")).toBe(
      String(MOUNTAIN_SCENE_GEOMETRY.stepShare),
    );
    expect(steps).toHaveLength(MOUNTAIN_SCENE_GEOMETRY.trailSteps.length);
    expect(steps.length).toBeGreaterThan(100);
    const starts = steps.map((step) => Number(step.style.getPropertyValue("--step-at")));
    starts.slice(1).forEach((start, index) => {
      expect(start).toBeGreaterThan(starts[index]!);
    });
    expect(starts[0]).toBe(0);
    expect(starts[starts.length - 1]).toBeLessThan(1);

    const checkpoints = Array.from(
      container.querySelectorAll<SVGGElement>(".mountain-checkpoint"),
    );
    expect(
      checkpoints.map((checkpoint) => Number(checkpoint.style.getPropertyValue("--checkpoint-at"))),
    ).toEqual(MOUNTAIN_SCENE_GEOMETRY.checkpoints.map((checkpoint) => checkpoint.at));
    checkpoints.forEach((checkpoint) => {
      expect(checkpoint.querySelector(".mountain-checkpoint-ring")).toBeTruthy();
      expect(checkpoint.querySelector(".mountain-checkpoint-core")).toBeTruthy();
    });
  });

  it("draws the runner in two stride poses and starts on the comp's frame", async () => {
    const { container } = await renderTrailScene();
    const runner = container.querySelector<SVGGElement>(".mountain-cinematic-runner");
    const { stage, far, near, sun, stars, alpenglow, journey } = movingParts(container);

    expect(runner?.querySelector(".mountain-runner-pose-a")).toBeTruthy();
    expect(runner?.querySelector(".mountain-runner-pose-b")).toBeTruthy();
    expect(runner?.querySelector(".mountain-runner-head")).toBeTruthy();
    expect(runner?.getAttribute("data-stride")).toBe("a");
    // Without SVG geometry (jsdom), the camera still writes its first frame,
    // each value on the element that uses it.
    const start = computeMultiplaneVars(0, "wide");
    const transforms = formatTrailTransforms(start, UNLAID_STAGE);
    expect(stage?.getAttribute("data-framing")).toBe("wide");
    expect(far?.style.transform).toBe(transforms.far);
    expect(near?.style.transform).toBe(transforms.near);
    expect(sun?.style.transform).toBe(transforms.sun);
    expect(transforms.near).toBe("translate3d(0, 0.00px, 0)");
    expect(stars?.style.opacity).toBe("1");
    expect(alpenglow?.style.opacity).toBe("0");
    expect(journey?.style.getPropertyValue("--route-fraction")).toBe(
      start.routeProgress.toFixed(4),
    );
    // The stage carries the drop, set at layout, and nothing else.
    expect(stage?.getAttribute("style")).toBe("--trail-drop: 0.0px;");
  });

  it("writes each frame on the moving elements and never on the stage while scrolling", async () => {
    const { container } = await renderTrailScene();
    const { stage, far, near, sun, stars, alpenglow, journey } = movingParts(container);
    const stageStyle = stage?.getAttribute("style");

    // Half-way through the climb, as the browser lays it out.
    layOutShell(500);
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    await waitFor(() => {
      expect(journey?.style.getPropertyValue("--route-fraction")).not.toBe(
        computeMultiplaneVars(0, "wide").routeProgress.toFixed(4),
      );
    });

    const half = computeMultiplaneVars(0.5, "wide");
    const transforms = formatTrailTransforms(half, { framing: "wide", height: 0, drop: 0 });
    expect(journey?.style.getPropertyValue("--route-fraction")).toBe(
      half.routeProgress.toFixed(4),
    );
    expect(far?.style.transform).toBe(transforms.far);
    expect(near?.style.transform).toBe(transforms.near);
    expect(sun?.style.transform).toBe(transforms.sun);
    expect(stars?.style.opacity).toBe(half.starlight.toFixed(3));
    expect(alpenglow?.style.opacity).toBe(half.alpenglow.toFixed(3));
    // A custom property changed on the stage would reach every gradient of
    // the scene and have both planes painted again on every frame; a scale
    // on a plane would have it drawn again at each step.
    expect(stage?.getAttribute("style")).toBe(stageStyle);
    for (const plane of [far, near]) {
      expect(plane?.getAttribute("style")).not.toMatch(/scale|--/);
    }
  });

  it("draws the frame for the current scroll before the first paint", () => {
    // The reader reloaded half-way through the climb. The scene, which
    // carries its camera, mounts into a stage already in place: when its
    // chunk arrives, or in the commit after the stage's (the hero waits for
    // its refs). A probe mounted with it, after it, runs its layout effect
    // after the camera's and before any passive effect, as the browser
    // paints.
    layOutShell(500);
    const seen: { route: string; near: string }[] = [];
    function FirstPaint() {
      useLayoutEffect(() => {
        const { journey, near } = movingParts(document.body);
        seen.push({
          route: journey?.style.getPropertyValue("--route-fraction") ?? "",
          near: near?.style.transform ?? "",
        });
      }, []);
      return null;
    }
    function Hero({ withScene }: { withScene: boolean }) {
      const shellRef = useRef<HTMLElement | null>(null);
      const stageRef = useRef<HTMLElement | null>(null);
      return (
        <section className="mountain-camera-shell" ref={shellRef}>
          <div className="mountain-camera-sticky">
            <section className="mountain-camera-stage" data-framing="wide" ref={stageRef}>
              {withScene ? (
                <>
                  <MountainHeroScene
                    shellRef={shellRef}
                    stageRef={stageRef}
                    isReducedMotion={false}
                    framing="wide"
                  />
                  <FirstPaint />
                </>
              ) : null}
            </section>
          </div>
        </section>
      );
    }

    const { rerender } = render(<Hero withScene={false} />);
    rerender(<Hero withScene />);

    const half = computeMultiplaneVars(0.5, "wide");
    expect(seen).toEqual([
      {
        route: half.routeProgress.toFixed(4),
        near: formatTrailTransforms(half, { framing: "wide", height: 900, drop: 0 }).near,
      },
    ]);
  });

  it("mounts the scene and its camera once the stage is in place, drawn for the current scroll", async () => {
    // Already loaded (an earlier visit, or the preload): the scene comes in
    // the re-render the hero schedules from a layout effect, before the paint.
    await loadMountainScene();
    layOutShell(500);
    const { container } = renderHero("mountain");

    const { journey } = movingParts(container);
    expect(journey?.style.getPropertyValue("--route-fraction")).toBe(
      computeMultiplaneVars(0.5, "wide").routeProgress.toFixed(4),
    );
  });

  it("is decorative: every mountain plane is hidden from assistive technology", async () => {
    const { container } = await renderTrailScene();

    container.querySelectorAll(".mountain-layer").forEach((layer) => {
      expect(layer.getAttribute("aria-hidden")).toBe("true");
    });
    container.querySelectorAll(".mountain-layer svg").forEach((svg) => {
      expect(svg.getAttribute("focusable")).toBe("false");
    });
    expect(container.querySelector(".hero-title")?.textContent).toBe("Morgan's Blog");
  });

  it("switches to the portrait crop and its own star field on upright screens", async () => {
    matchMediaQueries(MOUNTAIN_PORTRAIT_QUERY);
    const { container } = await renderTrailScene();
    const stage = container.querySelector<HTMLElement>(".mountain-camera-stage");

    expect(stage?.getAttribute("data-framing")).toBe("portrait");
    const viewBoxes = Array.from(
      container.querySelectorAll(
        ".mountain-layer svg:not(.mountain-sunrise):not(.mountain-alpenglow)",
      ),
    ).map((svg) => svg.getAttribute("viewBox"));
    expect(viewBoxes).toHaveLength(4);
    expect(new Set(viewBoxes)).toEqual(new Set([MOUNTAIN_VIEW_BOXES.portrait]));
    const stars = Array.from(container.querySelectorAll(".mountain-stars path")).map(
      (path) => path.getAttribute("d"),
    );
    expect(stars).toEqual([...MOUNTAIN_SCENE_GEOMETRY.stars.portrait]);
    expect(stars).not.toEqual([...MOUNTAIN_SCENE_GEOMETRY.stars.wide]);
    // The star wrapper ends under the lowest star of this field.
    expect(
      container
        .querySelector<HTMLElement>(".mountain-stars")
        ?.style.getPropertyValue("--stars-bottom"),
    ).toBe(String(MOUNTAIN_SCENE_GEOMETRY.starsBottom.portrait));
  });

  it("draws the poster frame once when the reader prefers reduced motion", async () => {
    matchMediaQueries("(prefers-reduced-motion: reduce)");
    const { container } = await renderTrailScene();
    const { far, near, sun, stars, alpenglow, journey } = movingParts(container);
    const poster = computeMultiplaneVars(0, "wide", true);

    expect(journey?.style.getPropertyValue("--route-fraction")).toBe(
      poster.routeProgress.toFixed(4),
    );
    expect(stars?.style.opacity).toBe(poster.starlight.toFixed(3));
    expect(alpenglow?.style.opacity).toBe(poster.alpenglow.toFixed(3));
    // The camera at rest; the sun stays half hidden behind the pass, where
    // the comp draws it.
    expect(far?.style.transform).toBe("translate3d(0, 0.00px, 0)");
    expect(near?.style.transform).toBe("translate3d(0, 0.00px, 0)");
    expect(sun?.style.transform).toBe("translate3d(0.00px, 0.00px, 0)");
  });

  it("renders sticky rocket camera shell with layered scene", async () => {
    const { container } = renderHero("rocket");

    expect(
      container.querySelector(".rocket-camera-shell > .rocket-camera-sticky > .rocket-camera-stage"),
    ).toBeTruthy();
    // The Space scene loads on demand too; the title does not wait for it.
    expect(container.querySelector(".rocket-camera-stage .hero-title")).toBeTruthy();
    await waitFor(() => {
      expect(container.querySelectorAll(".rocket-layer")).toHaveLength(3);
    });
    // Three planes (no asteroid plane any more): stars, planet, flight.
    expect(
      Array.from(container.querySelectorAll(".rocket-layer")).map((layer) => layer.classList[1]),
    ).toEqual(["rocket-layer-stars", "rocket-layer-planet", "rocket-layer-flight"]);
    const flight = container.querySelector(".rocket-layer-flight");
    expect(flight?.querySelector(".rocket-route-bed")).toBeTruthy();
    expect(flight?.querySelector(".rocket-wake")).toBeTruthy();
    expect(flight?.querySelector(".rocket-ship")).toBeTruthy();
    expect(flight?.querySelector(".rocket-arrival")).toBeTruthy();
    expect(container.querySelector(".topographic-field")).toBeFalsy();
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
