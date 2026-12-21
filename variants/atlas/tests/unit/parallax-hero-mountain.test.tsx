import { render, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import "../../src/i18n/config";
import { ParallaxHero } from "../../src/shared/components/ParallaxHero";
import { MountainScene } from "../../src/shared/components/parallax/MountainScene";
import { SpaceScene } from "../../src/shared/components/parallax/SpaceScene";
import { loadMountainScene } from "../../src/shared/components/parallax/loadMountainScene";
import { loadSpaceScene } from "../../src/shared/components/parallax/loadSpaceScene";
import { MOUNTAIN_COURSE } from "../../src/shared/components/parallax/mountainCourse";
import { SPACE_COURSE } from "../../src/shared/components/parallax/spaceCourse";
import { computeMultiplaneVars } from "../../src/shared/components/parallax/useMultiplaneCamera";
import {
  applyFlight,
  computeSpaceFraming,
  createFlight,
} from "../../src/shared/components/parallax/useRocketCamera";
import type { ThemeMode } from "../../src/app/providers/ThemeProvider";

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

/** The Trail hero as the home page sets it: with the caption of its plate. */
function renderTrailHero() {
  return render(
    <MemoryRouter initialEntries={["/en"]}>
      <ParallaxHero
        themeMode="mountain"
        title="Morgan's Blog"
        subtitle="Engineering / Running / Evolution"
        plate={{
          label: "Plate I",
          caption: "The course: 100 km, two checkpoints, one pass.",
          cue: "Scroll to run it.",
        }}
      />
    </MemoryRouter>,
  );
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
    expect(container.querySelector(".mountain-camera-sticky")).toBeTruthy();
    expect(container.querySelector(".mountain-camera-stage")).toBeTruthy();
    // The title never waits for the scene, which loads on demand.
    expect(container.querySelector(".hero-title")).toBeTruthy();
    await waitFor(() => {
      expect(container.querySelectorAll(".mountain-layer")).toHaveLength(3);
    });
    expect(container.querySelector(".mountain-layer-sky")).toBeTruthy();
    expect(container.querySelector(".mountain-layer-far")).toBeTruthy();
    expect(container.querySelector(".mountain-layer-near")).toBeTruthy();
    expect(container.querySelector(".mountain-trail-journey")).toBeTruthy();
    expect(container.querySelector(".mountain-route-line")).toBeTruthy();
    expect(container.querySelector(".mountain-cinematic-runner")).toBeTruthy();
  });

  it("keeps the trail and the runner inside the plane of the slope they sit on", async () => {
    const { container } = renderHero("mountain");
    await waitFor(() => {
      expect(container.querySelector(".mountain-layer-near")).toBeTruthy();
    });
    const near = container.querySelector(".mountain-layer-near");

    // Drawn in the terrain's own coordinate system, they cannot drift apart
    // from it when the camera moves or the frame changes shape. The runner
    // stands on the slope's plane too, on a layer of his own that the camera
    // places from the same coordinates.
    expect(near?.querySelector(".mountain-route-line")).toBeTruthy();
    expect(near?.querySelector(".mountain-cinematic-runner")).toBeTruthy();
    expect(near?.querySelector(".mountain-pass")).toBeTruthy();
    expect(near?.querySelectorAll(".mountain-checkpoint")).toHaveLength(2);

    const viewBoxes = Array.from(
      container.querySelectorAll(".mountain-layer > svg.mountain-plane"),
    ).map((svg) => svg.getAttribute("viewBox"));
    expect(viewBoxes.length).toBeGreaterThanOrEqual(6);
    expect(new Set(viewBoxes).size).toBe(1);
  });

  it("is decorative: every mountain plane is hidden from assistive technology", async () => {
    const { container } = renderHero("mountain");
    await waitFor(() => {
      expect(container.querySelectorAll(".mountain-layer")).toHaveLength(3);
    });

    container.querySelectorAll(".mountain-layer").forEach((layer) => {
      expect(layer.getAttribute("aria-hidden")).toBe("true");
    });
    expect(container.querySelector(".hero-title")?.textContent).toBe(
      "Morgan's Blog",
    );
  });

  it("draws the planned course on the still land and the run in a plane of its own", async () => {
    const { container } = renderHero("mountain");
    await waitFor(() => {
      expect(container.querySelector(".mountain-journey")).toBeTruthy();
    });
    const land = container.querySelector(".mountain-layer-near > svg.mountain-near");
    const journey = container.querySelector(
      ".mountain-layer-near > svg.mountain-journey",
    );

    // The planned course belongs to the land. The camera may cut it out of
    // the caption's corner (it never moves), and shades the valley floor
    // under the caption beneath the near land.
    expect(land?.querySelector("g.mountain-course > .mountain-trail-plan")).toBeTruthy();
    expect(
      land?.querySelector("clipPath#mtn-course-clip > path.mountain-course-clip"),
    ).toBeTruthy();
    const shade = land?.querySelector("rect.mountain-foot-shade");
    expect(shade?.getAttribute("fill")).toBe("url(#mtn-foot)");
    expect(land?.firstElementChild?.nextElementSibling).toBe(shade);

    // What the scroll lights: the run, cut into legs of a kilometre that
    // light by their opacity (no dash: scroll-driven motion is
    // transform and opacity only), and the marks.
    const legs = journey?.querySelectorAll(".mountain-route-line > path.mountain-route-leg");
    expect(legs).toHaveLength(100);
    for (const leg of Array.from(legs ?? [])) {
      expect(leg.getAttribute("d")).toMatch(/^M[\d.]+ [\d.]+l/);
      expect(leg.getAttribute("pathLength")).toBeNull();
    }
    // The first leg starts at the trailhead, the last ends at the pass.
    expect(legs?.[0]?.getAttribute("d")).toMatch(
      new RegExp(`^M${MOUNTAIN_COURSE.course.start.x} ${MOUNTAIN_COURSE.course.start.y}l`),
    );
    expect(
      Array.from(journey?.querySelectorAll(".mountain-checkpoint") ?? []).map((mark) =>
        mark.getAttribute("data-at"),
      ),
    ).toEqual(["0.3", "0.62"]);
    expect(journey?.querySelector(".mountain-pass")?.getAttribute("data-at")).toBe("1");

    // The runner, with his two strides and his headlamp, runs on a small
    // layer of his own over the journey, which the camera moves by a
    // transform: the journey's plane is not painted again as he runs.
    expect(journey?.querySelector(".mountain-cinematic-runner")).toBeNull();
    const layer = container.querySelector(
      ".mountain-layer-near > svg.mountain-runner-layer",
    );
    expect(layer?.previousElementSibling).toBe(journey);
    const runner = layer?.querySelector(".mountain-cinematic-runner");
    expect(runner?.getAttribute("data-stride")).toBe("a");
    expect(runner?.querySelectorAll(".mountain-runner-pose")).toHaveLength(2);
    expect(runner?.querySelector(".mountain-runner-beam")).toBeTruthy();

    // Nothing that moves is clipped, masked or filtered.
    for (const node of [
      ...Array.from(journey?.querySelectorAll("*") ?? []),
      ...Array.from(layer?.querySelectorAll("*") ?? []),
    ]) {
      expect(node.getAttribute("clip-path")).toBeNull();
      expect(node.getAttribute("mask")).toBeNull();
      expect(node.getAttribute("filter")).toBeNull();
    }
  });

  it("sets the legend of the course in page type, from the generator's course", async () => {
    const { container } = renderHero("mountain");
    await waitFor(() => {
      expect(container.querySelector(".mountain-labels")).toBeTruthy();
    });
    const labels = Array.from(container.querySelectorAll(".mountain-labels > text"));

    expect(labels.map((label) => label.getAttribute("data-label"))).toEqual([
      "checkpoint-1",
      "checkpoint-2",
      "pass",
    ]);
    expect(labels.map((label) => label.textContent)).toEqual([
      "CP 1\u200230 km",
      "CP 2\u200262 km",
      "The pass\u2002100 km",
    ]);
  });

  it("hides the stars behind the copy with a veil of the sky itself", async () => {
    const { container } = renderHero("mountain");
    await waitFor(() => {
      expect(container.querySelector(".mountain-stars")).toBeTruthy();
    });
    const stars = container.querySelector("svg.mountain-stars");

    expect(stars?.querySelectorAll(".mountain-star").length).toBeGreaterThan(0);
    // Drawn last in the plane of the stars, in the sky's own gradient.
    const veil = stars?.lastElementChild;
    expect(veil?.classList.contains("mountain-star-veil")).toBe(true);
    expect(veil?.getAttribute("fill")).toBe("url(#mtn-sky)");
  });

  it("stands the caption at the foot of the stage, out of the copy block", async () => {
    const { container } = renderTrailHero();
    await waitFor(() => {
      expect(container.querySelectorAll(".mountain-layer")).toHaveLength(3);
    });
    const stage = container.querySelector(".mountain-camera-stage");
    const caption = container.querySelector(".hero-plate");

    expect(caption?.parentElement).toBe(stage);
    expect(container.querySelector(".hero-content .hero-plate")).toBeNull();
    expect(caption?.getAttribute("aria-hidden")).toBe("true");
    expect(caption?.querySelector(".hero-plate-cue")?.textContent).toBe(
      "Scroll to run it.",
    );
  });

  it("publishes the start of the run to the drawings that move, never to the stage", async () => {
    const { container } = renderTrailHero();
    await waitFor(() => {
      expect(container.querySelectorAll(".mountain-layer")).toHaveLength(3);
    });
    const value = (selector: string, name: string) =>
      container.querySelector<HTMLElement | SVGElement>(selector)?.style.getPropertyValue(name);
    const opacities = (selector: string) =>
      Array.from(container.querySelectorAll<SVGElement>(selector)).map(
        (element) => element.style.opacity,
      );

    // The light, on its planes, and the headlamp, on the runner's layer:
    // each as the opacity or the transform it changes, never as a custom
    // property, which would restyle all the element holds.
    expect(opacities(".mountain-stars")).toEqual(["1"]);
    expect(opacities(".mountain-dawn")).toEqual(["0.58"]);
    expect(opacities(".mountain-runner-layer .mountain-runner-beam")).toEqual(["0.13"]);
    // A stage with no size has no framing: the sun and the runner keep the
    // stylesheet's places until it has one (next test).
    expect(container.querySelector<SVGElement>(".mountain-sun")?.style.transform).toBe("");
    for (const selector of [".mountain-stars", ".mountain-dawn", ".mountain-sun", ".mountain-runner-layer"]) {
      const style = container.querySelector<SVGElement>(selector)?.style;
      expect(
        Array.from(style ?? []).filter((name) => name.startsWith("--")),
        selector,
      ).toEqual([]);
    }
    expect(value(".hero-plate", "--hero-hint-opacity")).toBe("1.000");
    // At the start of the run, no leg and no mark is lit yet: each carries
    // its own opacity.
    expect(opacities(".mountain-route-leg")).toEqual(Array(100).fill("0"));
    expect(opacities(".mountain-mark-core-lit")).toEqual(["0", "0", "0"]);
    // A value the scroll sets on the stage, or on the journey's plane, would
    // restyle and repaint all that is drawn under it at every frame.
    for (const selector of [".mountain-camera-stage", ".mountain-scene", ".mountain-journey"]) {
      const style = container.querySelector<HTMLElement | SVGElement>(selector)?.style;
      const scrolled = Array.from(style ?? []).filter(
        (name) => !["--mtn-plane-h", "--mtn-lift", "--mtn-unit", "--mtn-mark"].includes(name),
      );
      expect(scrolled, selector).toEqual([]);
    }
  });

  it("moves the runner and the sun by their transforms once the stage is framed", async () => {
    const rect = vi
      .spyOn(Element.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: Element) {
        const [width, height] = this.matches(".mountain-camera-stage") ? [1440, 836] : [0, 0];
        return { x: 0, y: 0, left: 0, top: 0, right: width, bottom: height, width, height, toJSON: () => ({}) };
      });
    // jsdom lays out no lines of text: the copy has none to keep clear of.
    const range = Range.prototype as Partial<Range>;
    const lineRects = range.getClientRects;
    range.getClientRects = () => [] as unknown as DOMRectList;
    try {
      const { container } = renderTrailHero();
      await waitFor(() => {
        expect(container.querySelectorAll(".mountain-layer")).toHaveLength(3);
      });
      const runner = container.querySelector<SVGSVGElement>(".mountain-runner-layer")!;
      await waitFor(() => {
        expect(runner.style.transform).toMatch(
          /^translate3d\(-?[\d.]+px, -?[\d.]+px, 0(px)?\) rotate\(-?[\d.]+deg\)( scaleX\(-1\))?$/,
        );
      });
      const sun = container.querySelector<SVGElement>(".mountain-sun")!;
      expect(sun.style.transform).toMatch(/^translate3d\(0(px)?, -?[\d.]+px, 0(px)?\)$/);
      // Each as the one property it changes: no custom property on them.
      expect(Array.from(sun.style)).toEqual(["transform"]);
      expect(Array.from(runner.style).filter((name) => name.startsWith("--"))).toEqual([]);
    } finally {
      rect.mockRestore();
      if (lineRects) {
        range.getClientRects = lineRects;
      } else {
        delete range.getClientRects;
      }
    }
  });

  it("hands the run to the compositor where the browser has scroll timelines", async () => {
    // A window of 1440 by 900: the stage under the 64px header, the shell
    // the stage plus 900px of run.
    const rect = vi
      .spyOn(Element.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: Element) {
        const [width, height] = this.matches(".mountain-camera-stage") ? [1440, 836] : [0, 0];
        return { x: 0, y: 0, left: 0, top: 0, right: width, bottom: height, width, height, toJSON: () => ({}) };
      });
    const offsetHeight = vi
      .spyOn(HTMLElement.prototype, "offsetHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.matches(".mountain-camera-shell") ? 1736 : this.matches(".mountain-camera-stage") ? 836 : 0;
      });
    const range = Range.prototype as Partial<Range>;
    const lineRects = range.getClientRects;
    range.getClientRects = () => [] as unknown as DOMRectList;
    // What jsdom lacks: the page's scroller, scroll timelines, animations.
    const scrolling = Object.getOwnPropertyDescriptor(document, "scrollingElement");
    Object.defineProperty(document, "scrollingElement", {
      configurable: true,
      get: () => document.documentElement,
    });
    const timelines: { source: Element | null | undefined }[] = [];
    vi.stubGlobal(
      "ScrollTimeline",
      class {
        source: Element | null | undefined;
        constructor(options: { source?: Element | null }) {
          this.source = options.source;
          timelines.push(this);
        }
      },
    );
    const started: { target: Element; keyframes: Keyframe[]; options: KeyframeAnimationOptions; cancel: () => void }[] = [];
    const elementPrototype = Element.prototype as Partial<Element>;
    const animate = elementPrototype.animate;
    elementPrototype.animate = function (this: Element, keyframes, options) {
      const animation = { target: this, keyframes: keyframes as Keyframe[], options: options as KeyframeAnimationOptions, cancel: vi.fn() };
      started.push(animation);
      return animation as unknown as Animation;
    };
    try {
      const { container, unmount } = renderTrailHero();
      await waitFor(() => {
        expect(container.querySelectorAll(".mountain-layer")).toHaveLength(3);
      });
      await waitFor(() => {
        expect(started.length).toBeGreaterThan(0);
      });
      const live = () => started.filter((animation) => vi.mocked(animation.cancel).mock.calls.length === 0);
      const on = (selector: string) => live().filter((animation) => animation.target.matches(selector));
      // One timeline, the page's own scroll.
      expect(timelines.at(-1)?.source).toBe(document.documentElement);
      // Each moving element has one animation of the one property it
      // changes, over the scroll through the shell (it sticks at 0 and lets
      // go 900px later), held before and after.
      for (const [selector, property] of [
        [".mountain-runner-layer", "transform"],
        [".mountain-sun", "transform"],
        [".mountain-stars", "opacity"],
        [".mountain-dawn", "opacity"],
        [".mountain-runner-layer .mountain-runner-beam", "opacity"],
        [".mountain-runner-pose-a", "opacity"],
        [".mountain-runner-pose-b", "opacity"],
        [".hero-plate-cue", "opacity"],
      ] as const) {
        const animations = on(selector);
        expect(animations, selector).toHaveLength(1);
        const [animation] = animations;
        expect(animation!.options).toMatchObject({ fill: "both", rangeStart: "0.00px", rangeEnd: "900.00px" });
        expect(animation!.options.timeline).toBe(timelines.at(-1));
        for (const frame of animation!.keyframes) {
          expect(Object.keys(frame).filter((key) => key !== "offset"), selector).toEqual([property]);
        }
      }
      // A leg lights over its own stretch of the scroll, inside the shell's.
      const legs = on(".mountain-route-leg");
      expect(legs.length).toBeGreaterThan(50);
      for (const leg of legs) {
        // The camera sets each end as a length on the scroll, "<n>px".
        const { rangeStart, rangeEnd } = leg.options;
        expect(typeof rangeStart).toBe("string");
        expect(typeof rangeEnd).toBe("string");
        const start = Number.parseFloat(rangeStart as string);
        const end = Number.parseFloat(rangeEnd as string);
        expect(start).toBeGreaterThanOrEqual(0);
        expect(end).toBeLessThanOrEqual(900);
        expect(end - start).toBeLessThan(60);
        expect(leg.keyframes.every((frame) => Object.keys(frame).join() === "opacity")).toBe(true);
      }
      // Nothing on the stage, the scene or the journey's plane.
      for (const selector of [".mountain-camera-stage", ".mountain-scene", ".mountain-journey"]) {
        expect(on(selector), selector).toEqual([]);
      }
      // A scroll then writes nothing: the frame has no work.
      const runner = container.querySelector<SVGSVGElement>(".mountain-runner-layer")!;
      const before = runner.getAttribute("style");
      const legStyles = Array.from(container.querySelectorAll(".mountain-route-leg")).map((leg) => leg.getAttribute("style"));
      window.scrollY = 450;
      window.dispatchEvent(new Event("scroll"));
      await new Promise((resolve) => window.requestAnimationFrame(() => resolve(null)));
      expect(runner.getAttribute("style")).toBe(before);
      expect(Array.from(container.querySelectorAll(".mountain-route-leg")).map((leg) => leg.getAttribute("style"))).toEqual(legStyles);
      // Leaving the page cancels them.
      const count = live().length;
      unmount();
      expect(count).toBeGreaterThan(0);
      expect(live()).toEqual([]);
    } finally {
      window.scrollY = 0;
      rect.mockRestore();
      offsetHeight.mockRestore();
      vi.unstubAllGlobals();
      if (animate) {
        elementPrototype.animate = animate;
      } else {
        delete elementPrototype.animate;
      }
      if (scrolling) {
        Object.defineProperty(document, "scrollingElement", scrolling);
      } else {
        delete (document as Partial<Document> & { scrollingElement?: Element | null }).scrollingElement;
      }
      if (lineRects) {
        range.getClientRects = lineRects;
      } else {
        delete range.getClientRects;
      }
    }
  });

  it("holds the reduced-motion poster: the runner on the last climb, no invitation", async () => {
    const matchMedia = vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({
          matches: query === "(prefers-reduced-motion: reduce)",
          media: query,
          onchange: null,
          addEventListener: () => {},
          removeEventListener: () => {},
          addListener: () => {},
          removeListener: () => {},
          dispatchEvent: () => false,
        }) as MediaQueryList,
    );
    try {
      const { container } = renderTrailHero();
      await waitFor(() => {
        expect(container.querySelectorAll(".mountain-layer")).toHaveLength(3);
      });
      // The run is lit to 85% of the course (the legs of a kilometre up to
      // the 85th), both checkpoints are lit, the pass is still ahead,
      // and the light is the scroll's at 72%.
      const legs = Array.from(
        container.querySelectorAll<SVGElement>(".mountain-route-leg"),
      ).map((leg) => leg.style.opacity);
      expect(legs.slice(0, 85)).toEqual(Array(85).fill("1"));
      expect(legs.slice(85)).toEqual(Array(15).fill("0"));
      expect(
        Array.from(container.querySelectorAll<SVGElement>(".mountain-mark-core-lit")).map(
          (mark) => mark.style.opacity,
        ),
      ).toEqual(["1", "1", "0"]);
      expect(container.querySelector<SVGElement>(".mountain-stars")?.style.opacity).toBe(
        String(Math.round(computeMultiplaneVars(0.72).stars * 1000) / 1000),
      );
      expect(
        container
          .querySelector<HTMLElement>(".hero-plate")
          ?.style.getPropertyValue("--hero-hint-opacity"),
      ).toBe("0.000");
    } finally {
      matchMedia.mockRestore();
    }
  });

  it("lets a drawing that lands late settle in as one picture, and draws one already there with the page", async () => {
    // Already downloaded: the planes are in the first render, unmarked (the
    // page's own fade brings them in).
    await loadMountainScene();
    await loadSpaceScene();
    for (const theme of ["mountain", "rocket"] as const) {
      const { container, unmount } = renderHero(theme);
      const scene = container.querySelector(theme === "mountain" ? ".mountain-scene" : ".space-scene");

      expect(scene?.parentElement?.classList.contains("parallax-container"), theme).toBe(true);
      expect(scene?.hasAttribute("data-arrival"), theme).toBe(false);
      unmount();
    }

    // Landed after the stage was on screen: the element that holds the
    // planes is marked, and the stylesheet fades it in on the stage's
    // placeholder, as one picture. No plane fades on its own: three planes
    // half transparent at once would show the far ones through the near.
    const late = render(
      <>
        <MountainScene compact={false} late isReducedMotion={false} />
        <SpaceScene compact={false} late isReducedMotion={false} />
      </>,
    );
    const mountain = late.container.querySelector(".mountain-scene");
    const space = late.container.querySelector(".space-scene");

    expect(mountain?.getAttribute("data-arrival")).toBe("late");
    expect(mountain?.querySelectorAll(":scope > .mountain-layer")).toHaveLength(3);
    expect(space?.getAttribute("data-arrival")).toBe("late");
    expect(space?.querySelectorAll(":scope > .rocket-layer")).toHaveLength(3);
    expect(late.container.querySelectorAll("[data-arrival]")).toHaveLength(2);

    for (const [file, scene, plane] of [
      ["scene-trail.css", ".mountain-scene", ".mountain-layer"],
      ["scene-space.css", ".space-scene", ".rocket-layer"],
    ] as const) {
      const css = readFileSync(join(__dirname, "../../src/styles", file), "utf8").replace(
        /\/\*[\s\S]*?\*\//g,
        "",
      );
      const fades = [...css.matchAll(/([^{}]+)\{[^{}]*\banimation:\s*(?!none)[a-z]/gi)].map(([, selector]) =>
        selector!.trim(),
      );
      expect(fades, file).toEqual([`${scene}[data-arrival="late"]`]);
      expect(css, file).not.toContain(`${plane}[data-arrival`);
    }
  });

  it("renders sticky rocket camera shell with layered scene", async () => {
    const { container } = renderHero("rocket");

    // The shell, its stage and the copy are there at once.
    expect(container.querySelector(".rocket-camera-shell")).toBeTruthy();
    expect(container.querySelector(".rocket-camera-sticky")).toBeTruthy();
    expect(container.querySelector(".rocket-camera-stage")).toBeTruthy();
    expect(
      container.querySelector(".rocket-camera-stage .hero-title"),
    ).toBeTruthy();

    // The scene is a chunk of its own, like the Trail's: its three planes
    // arrive after a tick. The asteroid plane is gone (variant sheet). The
    // ship flies its course on a small layer of its own, over the course
    // plane, which it never repaints.
    await waitFor(() =>
      expect(container.querySelectorAll(".rocket-layer")).toHaveLength(3),
    );
    expect(container.querySelector(".rocket-layer-space")).toBeTruthy();
    expect(container.querySelector(".rocket-layer-planet")).toBeTruthy();
    expect(container.querySelector(".rocket-layer-asteroids")).toBeNull();
    const course = container.querySelector(".rocket-layer-course");
    expect(course).toBeTruthy();
    expect(course?.querySelector(".rocket-flight-journey")).toBeTruthy();
    expect(course?.querySelectorAll(".rocket-flight-line > .space-course-flown")).toHaveLength(
      SPACE_COURSE.course.segments,
    );
    expect(course?.querySelector(".rocket-ship")).toBeNull();
    const ship = container.querySelector(".space-scene > svg.rocket-ship-layer");
    expect(ship?.previousElementSibling).toBe(course);
    expect(ship?.querySelector(".rocket-ship")).toBeTruthy();
    expect(ship?.getAttribute("aria-hidden")).toBe("true");
    container.querySelectorAll(".rocket-layer").forEach((layer) => {
      expect(layer.getAttribute("aria-hidden")).toBe("true");
    });
  });

  it("flies the ship by a transform and lights the course by opacities, each on its own element", () => {
    // The flight as the camera writes it, on a stage of the 1440 x 900
    // window, scrolled to 40% and then one frame further.
    const { container } = render(
      <section className="parallax-container rocket-camera-stage">
        <SpaceScene compact={false} isReducedMotion={false} />
        <p className="hero-plate">
          <span className="hero-plate-cue">Scroll to fly it.</span>
        </p>
      </section>,
    );
    const stage = container.querySelector<HTMLElement>(".rocket-camera-stage")!;
    const framing = computeSpaceFraming({ width: 1440, height: 836, compact: false, inset: 120 });
    const flight = createFlight(stage, framing);
    const styled = () =>
      new Map(
        Array.from(stage.querySelectorAll<HTMLElement | SVGElement>("[style]")).map((element) => [
          element,
          element.getAttribute("style") ?? "",
        ]),
      );
    const before = styled();
    applyFlight(flight, 0.4, false);
    const written = styled();

    // Only the ship's layer moves, by a transform; only the legs and the
    // waypoints' cores light, by an opacity; and the caption's cue.
    const ship = stage.querySelector<SVGSVGElement>(".rocket-ship-layer")!;
    expect(ship.style.transform).toMatch(
      /^translate3d\(-?[\d.]+px, -?[\d.]+px, 0(px)?\) rotate\(-?[\d.]+deg\)$/,
    );
    for (const [element, style] of written) {
      if (before.get(element) === style) {
        continue;
      }
      const names = Array.from(element.style);
      if (element === ship) {
        expect(names).toEqual(["transform"]);
      } else if (element.matches(".space-course-flown, .space-waypoint-lit")) {
        expect(names).toEqual(["opacity"]);
      } else {
        expect(element.classList.contains("hero-plate")).toBe(true);
        expect(names).toEqual(["--hero-hint-opacity"]);
      }
    }
    // No plane and not the stage: their drawing would inherit the value.
    for (const element of [stage, ...stage.querySelectorAll(".space-scene, .rocket-layer, .rocket-flight-line")]) {
      expect(written.has(element as HTMLElement)).toBe(false);
    }
    // The flown leg is lit behind the ship, and dark ahead of it.
    const legs = Array.from(stage.querySelectorAll<SVGElement>(".space-course-flown")).map(
      (leg) => leg.style.opacity,
    );
    const lit = legs.filter((opacity) => opacity === "1").length;
    expect(lit).toBeGreaterThan(0);
    expect(legs.slice(0, lit)).toEqual(Array(lit).fill("1"));
    expect(legs.slice(lit + 1)).toEqual(Array(legs.length - lit - 1).fill("0"));

    // A frame later, the ship has moved, and at most the two legs it
    // crosses and the waypoint it reaches change: nothing else is written
    // again.
    const once = styled();
    applyFlight(flight, 0.405, false);
    const again = styled();
    const changed = [...again]
      .filter(([element, style]) => once.get(element) !== style)
      .map(([element]) => element);
    expect(changed).toContain(ship);
    expect(changed.filter((element) => element.matches(".space-course-flown")).length).toBeLessThanOrEqual(2);
    expect(changed.filter((element) => element.matches(".space-waypoint-lit")).length).toBeLessThanOrEqual(1);
    expect(
      changed.filter(
        (element) => element !== ship && !element.matches(".space-course-flown, .space-waypoint-lit"),
      ),
    ).toEqual([]);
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
