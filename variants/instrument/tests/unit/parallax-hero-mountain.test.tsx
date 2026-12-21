import { act, render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import i18n from "../../src/i18n/config";
import { ParallaxHero } from "../../src/shared/components/ParallaxHero";
import type { ThemeMode } from "../../src/app/providers/ThemeProvider";
import {
  TRAIL_ROUTE,
  TRAIL_ROUTE_VERTICES,
} from "../../src/shared/components/parallax/mountainRoute";
import {
  MountainScene,
  layoutScene,
  type LabelTexts,
} from "../../src/shared/components/parallax/MountainScene";
import { TOPLINES } from "../../src/shared/components/parallax/mountainSceneGeometry";
import {
  routePointAt,
  toBox,
  viewBoxOf,
  type Rect,
} from "../../src/shared/components/parallax/trailPlate";
import {
  computeMultiplaneVars,
  PLANE_DRIFT,
  type MountainSceneHandle,
} from "../../src/shared/components/parallax/useMultiplaneCamera";

function heroForTheme(themeMode: ThemeMode) {
  return (
    <MemoryRouter initialEntries={["/en"]}>
      <ParallaxHero
        themeMode={themeMode}
        title="Morgan’s Blog"
        subtitle="Engineering / Running / Evolution"
      />
    </MemoryRouter>
  );
}

function renderHero(themeMode: ThemeMode) {
  return render(heroForTheme(themeMode));
}

/**
 * jsdom has no layout: give the plate a box, as a browser would, so the scene
 * frames the drawing for it. Every other element measures 0 x 0.
 */
function givePlateBox(width: number, height: number) {
  return vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLElement) {
      const plate = this.classList.contains("mountain-plate");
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

/** The runner's position in the box, from the transform the camera wrote. */
function runnerPosition(container: HTMLElement) {
  const runner = container.querySelector<HTMLElement>(".mountain-cinematic-runner");
  const match = /translate3d\((-?[\d.]+)px, (-?[\d.]+)px, 0\)/.exec(
    runner?.style.transform ?? "",
  );
  if (!match) {
    throw new Error(`runner not placed: "${runner?.style.transform ?? ""}"`);
  }
  return { x: Number(match[1]), y: Number(match[2]) };
}

function readout(container: HTMLElement) {
  return {
    km: container.querySelector(".mountain-readout-km")?.textContent ?? "",
    altitude: container.querySelector(".mountain-readout-altitude")?.textContent ?? "",
  };
}

function litShares(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<SVGElement>(".mountain-route-lit .mountain-lit-segment"),
  ).map((segment) => {
    const scale = /scale\(([\d.]+) 1\)/.exec(segment.getAttribute("transform") ?? "");
    return {
      opacity: segment.style.opacity,
      share: scale ? Number(scale[1]) : Number.NaN,
    };
  });
}

// The test setup's stand-in, restored after a test replaces it.
const setupMatchMedia = Object.getOwnPropertyDescriptor(window, "matchMedia")
  ?.value as typeof window.matchMedia;

afterEach(() => {
  vi.restoreAllMocks();
  window.matchMedia = setupMatchMedia;
});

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
    // One lit segment per stretch of the route, and the profile under it.
    expect(
      container.querySelectorAll(".mountain-route-lit .mountain-lit-segment").length,
    ).toBeGreaterThan(50);
    expect(container.querySelector(".mountain-strip")).toBeTruthy();
    expect(container.querySelector(".mountain-strip-plot-wide")).toBeTruthy();
    expect(container.querySelector(".mountain-strip-plot-compact")).toBeTruthy();
    expect(container.querySelectorAll(".mountain-strip-checkpoint")).toHaveLength(4);
  });

  it("keeps the trail and the runner inside the plane of the slope they sit on", async () => {
    const { container } = renderHero("mountain");
    await waitFor(() => {
      expect(container.querySelector(".mountain-layer-near")).toBeTruthy();
    });
    const near = container.querySelector(".mountain-layer-near");

    // Drawn in the terrain's own coordinate system, they cannot drift apart
    // from it when the camera moves or the frame changes shape.
    expect(near?.querySelector(".mountain-route-line")).toBeTruthy();
    expect(near?.querySelector(".mountain-cinematic-runner")).toBeTruthy();
    expect(near?.querySelector(".mountain-pass")).toBeTruthy();
    expect(near?.querySelectorAll(".mountain-checkpoint")).toHaveLength(2);

    // The three planes draw the same plate with the same framing.
    const art = Array.from(
      container.querySelectorAll(".mountain-layer > svg.mountain-layer-art"),
    );
    expect(art).toHaveLength(3);
    const viewBoxes = art.map((svg) => svg.getAttribute("viewBox"));
    expect(viewBoxes[0]).toMatch(/^-?[\d.]+ -?[\d.]+ [\d.]+ [\d.]+$/);
    expect(new Set(viewBoxes).size).toBe(1);
    // The route is drawn in that framing too.
    expect(near?.querySelector("svg.mountain-route")?.getAttribute("viewBox")).toBe(
      viewBoxes[0],
    );
  });

  it("is one described image: its planes and strip are hidden from assistive technology", async () => {
    const { container } = renderHero("mountain");
    await waitFor(() => {
      expect(container.querySelectorAll(".mountain-layer")).toHaveLength(3);
    });

    container.querySelectorAll(".mountain-layer").forEach((layer) => {
      expect(layer.getAttribute("aria-hidden")).toBe("true");
    });
    expect(container.querySelector(".mountain-strip")?.getAttribute("aria-hidden")).toBe(
      "true",
    );
    const scene = container.querySelector(".mountain-scene");
    expect(scene?.getAttribute("role")).toBe("img");
    expect(scene?.getAttribute("aria-label")).toContain("12.4 km");
    expect(scene?.getAttribute("aria-label")).toContain("2483 m");
    // Nothing in the scene takes focus.
    expect(container.querySelectorAll(".mountain-scene a, .mountain-scene button, .mountain-scene [tabindex]")).toHaveLength(0);
    expect(container.querySelector(".hero-title")?.textContent).toBe(
      "Morgan’s Blog",
    );
  });

  it("frames the whole plate in a landscape box and starts the runner near the trailhead", async () => {
    givePlateBox(1440, 726);
    const { container } = renderHero("mountain");
    await waitFor(() => {
      expect(readout(container).km).not.toBe("");
    });

    expect(container.querySelector(".mountain-scene")?.getAttribute("data-framing")).toBe("wide");
    expect(container.querySelector(".mountain-layer-art")?.getAttribute("viewBox")).toBe(
      "0 0 1440 726",
    );
    // Every label of the climb has a place: start, both checkpoints, the pass.
    expect(container.querySelectorAll(".mountain-start text")).not.toHaveLength(0);
    container.querySelectorAll(".mountain-checkpoint").forEach((checkpoint) => {
      expect(checkpoint.querySelector("text")).toBeTruthy();
    });
    expect(container.querySelector(".mountain-pass text")).toBeTruthy();
    expect(container.querySelector(".mountain-frame")).toBeTruthy();

    // At rest, the runner stands on the first stretch of the climb...
    expect(readout(container)).toEqual({ km: "0.8\u00a0km", altitude: "1163\u00a0m" });
    const runner = runnerPosition(container);
    expect(runner.x).toBeGreaterThan(TRAIL_ROUTE.start.x);
    expect(runner.x).toBeLessThan(TRAIL_ROUTE.checkpoints[0]?.x ?? 0);
    expect(runner.y).toBeLessThan(TRAIL_ROUTE.start.y);
    // ...with the route lit behind it and dark ahead.
    const lit = litShares(container);
    expect(lit[0]).toEqual({ opacity: "1", share: 1 });
    expect(lit.at(-1)).toEqual({ opacity: "0", share: 0 });
    // The planes have not moved yet, and the sun is the comp's half sun on
    // the ridge, the leader from the bearing scale ending on it.
    container.querySelectorAll<HTMLElement>(".mountain-layer").forEach((plane) => {
      expect(plane.style.transform).toBe("translate3d(0, 0px, 0)");
    });
    expect(container.querySelector(".mountain-sun")?.getAttribute("transform")).toBe(
      "translate(0 0.00)",
    );
    expect(container.querySelector(".mountain-sun .mountain-leader")).toBeTruthy();
  });

  it("frames the climb in a portrait box, under the copy, with the runner in frame", async () => {
    givePlateBox(390, 647);
    const { container } = renderHero("mountain");
    await waitFor(() => {
      expect(readout(container).km).not.toBe("");
    });

    expect(container.querySelector(".mountain-scene")?.getAttribute("data-framing")).toBe(
      "compact",
    );
    // No compass frame and no first-light label on the narrow plate.
    expect(container.querySelector(".mountain-frame")).toBeNull();
    // The pass keeps its label.
    expect(container.querySelector(".mountain-pass text")).toBeTruthy();
    // The run starts where the route enters the picture for good: further up
    // than on a wide plate, and inside the box.
    const km = Number.parseFloat(readout(container).km);
    expect(km).toBeGreaterThan(0.8);
    expect(km).toBeLessThan(TRAIL_ROUTE.totalKm);
    const runner = runnerPosition(container);
    expect(runner.x).toBeGreaterThanOrEqual(0);
    expect(runner.x).toBeLessThanOrEqual(390);
    expect(runner.y).toBeGreaterThanOrEqual(0);
    expect(runner.y).toBeLessThanOrEqual(647);
  });

  it("shows the poster when motion is reduced: the last climb lit, the pass ahead", async () => {
    window.matchMedia = matchOnly(["(prefers-reduced-motion: reduce)"]);
    givePlateBox(1440, 726);
    const { container } = renderHero("mountain");
    await waitFor(() => {
      expect(readout(container).km).not.toBe("");
    });

    // 0.8 km + 76% of the rest of the run: past both checkpoints.
    expect(readout(container).km).toBe("9.6\u00a0km");
    const lit = litShares(container);
    const litCount = lit.filter((segment) => segment.opacity === "1").length;
    expect(litCount).toBeGreaterThan(lit.length / 2);
    expect(litCount).toBeLessThan(lit.length);
    expect(lit.at(-1)).toEqual({ opacity: "0", share: 0 });
    // A still: the planes are not displaced, and the sun has nearly cleared
    // the ridge (85% of its 16 scene px rise).
    container.querySelectorAll<HTMLElement>(".mountain-layer").forEach((plane) => {
      expect(plane.style.transform).toBe("translate3d(0, 0px, 0)");
    });
    expect(container.querySelector(".mountain-sun")?.getAttribute("transform")).toBe(
      "translate(0 -13.60)",
    );
  });

  it("moves the planes by whole device pixels only, so the hairlines stay sharp", async () => {
    givePlateBox(1440, 726);
    const scene: { current: MountainSceneHandle | null } = { current: null };
    const { container } = render(
      <MountainScene
        onReady={(handle) => {
          scene.current = handle;
        }}
      />,
    );
    await waitFor(() => {
      expect(scene.current).not.toBeNull();
    });
    const planes = Array.from(container.querySelectorAll<HTMLElement>(".mountain-layer"));
    expect(planes).toHaveLength(3);
    const drifts = [PLANE_DRIFT.wide.sky, PLANE_DRIFT.wide.far, PLANE_DRIFT.wide.near];
    const shiftOf = (plane: HTMLElement) => {
      const match = /^translate3d\(0, (-?[\d.]+)px, 0\)$/.exec(plane.style.transform);
      if (!match) {
        throw new Error(`plane not placed: "${plane.style.transform}"`);
      }
      return Number(match[1]);
    };

    for (const ratio of [1, 2, 1.5]) {
      vi.spyOn(window, "devicePixelRatio", "get").mockReturnValue(ratio);
      for (const progress of [0, 0.04, 0.27, 0.5, 0.73, 0.96, 1]) {
        act(() => {
          scene.current?.draw(computeMultiplaneVars(progress, false));
        });
        planes.forEach((plane, index) => {
          const shift = shiftOf(plane);
          const devicePixels = shift * ratio;
          // On the pixel grid...
          expect(Math.abs(devicePixels - Math.round(devicePixels))).toBeLessThan(1e-9);
          // ...and within half a device pixel of the camera's drift.
          expect(Math.abs(shift - (drifts[index] ?? 0) * progress)).toBeLessThanOrEqual(
            0.5 / ratio + 1e-9,
          );
        });
      }
      // The end of the journey keeps the full drift: 2, 6 and 12 px.
      expect(planes.map(shiftOf)).toEqual(drifts);
    }
  });

  it("renders sticky rocket camera shell with layered scene", async () => {
    const { container } = renderHero("rocket");

    expect(container.querySelector(".rocket-camera-shell")).toBeTruthy();
    expect(container.querySelector(".rocket-camera-sticky")).toBeTruthy();
    expect(container.querySelector(".rocket-camera-stage")).toBeTruthy();
    // The title never waits for the scene, which loads on demand, as the
    // Trail's does.
    expect(container.querySelector(".hero-title")).toBeTruthy();
    await waitFor(() => {
      expect(container.querySelector(".space-scene")).toBeTruthy();
    });
    // The plate's layers (stars, the planet system, the marks), the course
    // with its lit part and the closest-approach mark, and the ship.
    expect(container.querySelector(".space-layer-stars")).toBeTruthy();
    expect(container.querySelector(".space-layer-system")).toBeTruthy();
    expect(container.querySelector(".space-layer-marks")).toBeTruthy();
    expect(container.querySelector(".space-ship")).toBeTruthy();
    expect(container.querySelector(".space-course")).toBeTruthy();
    expect(container.querySelector(".space-route-lit")).toBeTruthy();
    expect(container.querySelector(".space-arrival")).toBeTruthy();
    // No hook of the previous Space drawing is left on the new one.
    expect(container.querySelector("[class*='rocket-layer'], [class*='rocket-flight'], .rocket-arrival")).toBeNull();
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

/** The plate's labels as the scene sets them, in a locale. */
function plateTexts(locale: "en" | "fr"): LabelTexts {
  const t = i18n.getFixedT(locale);
  const decimal = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const km = (value: number) => `${decimal.format(value)}\u00a0km`;
  const metres = (value: number) => `${Math.round(value)}\u00a0m`;
  return {
    start: { name: t("trail.start"), value: metres(TRAIL_ROUTE.start.altitude) },
    checkpoints: TRAIL_ROUTE.checkpoints.map((checkpoint, index) => ({
      id: checkpoint.id,
      name: t("trail.checkpoint", { number: index + 1 }),
      value: `${km(checkpoint.km)} · +${Math.round(checkpoint.dplus)}\u00a0m`,
    })),
    pass: {
      name: t("trail.pass"),
      value: `${metres(TRAIL_ROUTE.pass.altitude)} · ${km(TRAIL_ROUTE.totalKm)}`,
    },
    firstLight: { name: t("trail.firstLight"), value: "06:42 · az 073°" },
  };
}

/**
 * Plates measured in Chromium: the plate's box under the hero copy, the
 * copy's text boxes, and the viewBox the scene drew there.
 */
const PORTRAIT_PLATES = [
  { viewport: "390x844", locale: "en", width: 390, height: 647, phone: true, viewBox: "806 -325.79 634 1051.79", copy: [[12.72, 28, 349.11, 92.04], [16, 109.06, 286.83, 129.06], [16, 141.06, 231.33, 209.06]] },
  { viewport: "390x844", locale: "fr", width: 390, height: 647, phone: true, viewBox: "806 -325.79 634 1051.79", copy: [[13.48, 28, 352.77, 76.98], [16, 96.11, 313.52, 116.11], [16, 128.11, 251.7, 196.11]] },
  { viewport: "360x640", locale: "en", width: 360, height: 443, phone: true, viewBox: "706.093 -343.114 733.907 903.114", copy: [[12.98, 28, 321.09, 86.68], [16, 104.45, 286.83, 124.45], [16, 136.45, 231.33, 204.45]] },
  { viewport: "360x640", locale: "fr", width: 360, height: 443, phone: true, viewBox: "742.043 -298.875 697.957 858.875", copy: [[13.7, 28, 324.61, 72.87], [16, 92.58, 313.52, 112.58], [16, 124.58, 251.7, 192.58]] },
  { viewport: "320x568", locale: "en", width: 320, height: 371, phone: true, viewBox: "526.842 -498.693 913.158 1058.693", copy: [[13.36, 28, 283.98, 79.52], [16, 98.3, 286.83, 118.3], [16, 130.3, 231.33, 198.3]] },
  { viewport: "320x568", locale: "fr", width: 320, height: 371, phone: true, viewBox: "444.797 -593.813 995.203 1153.813", copy: [[13.98, 28, 286.89, 67.4], [16, 87.88, 219.81, 131.88], [16, 143.88, 251.7, 211.88]] },
  { viewport: "375x667", locale: "en", width: 375, height: 470, phone: true, viewBox: "749.458 -305.479 690.542 865.479", copy: [[12.86, 28, 335.11, 89.37], [16, 106.77, 286.83, 126.77], [16, 138.77, 231.33, 206.77]] },
  { viewport: "414x896", locale: "fr", width: 414, height: 699, phone: true, viewBox: "806 -344.449 634 1070.449", copy: [[13.33, 28, 375.3, 80.25], [16, 98.92, 313.52, 118.92], [16, 130.92, 251.7, 198.92]] },
  { viewport: "768x1024", locale: "en", width: 768, height: 850, phone: false, viewBox: "806 -95.652 634 701.693", copy: [[35.53, 44, 499.27, 131.1], [40, 153.89, 125.89, 216.89], [217, 153.89, 601.59, 194.89]] },
] as const;

/** The runner's ring: 10px radius and a 1px line, centred on the route. */
const RING_OUTER = 10.5;

function pointToRect(x: number, y: number, rect: Rect): number {
  return Math.hypot(
    Math.max(rect.left - x, 0, x - rect.right),
    Math.max(rect.top - y, 0, y - rect.bottom),
  );
}

describe("the Trail plate's labels on portrait plates", () => {
  it.each(PORTRAIT_PLATES)(
    "keeps the pass label 4px clear of the runner's ring all the way up ($viewport, $locale)",
    (plate) => {
      const texts = plateTexts(plate.locale);
      const layout = layoutScene(
        {
          width: plate.width,
          height: plate.height,
          copy: plate.copy.map(([left, top, right, bottom]) => ({ left, top, right, bottom })),
          phone: plate.phone,
        },
        texts,
      );
      expect(layout.framing.mode).toBe("compact");
      // The fixture frames the plate as the browser did, to a tenth of a px.
      const drawn = plate.viewBox.split(" ").map(Number);
      viewBoxOf(layout.framing)
        .split(" ")
        .map(Number)
        .forEach((value, index) => {
          expect(Math.abs(value - (drawn[index] ?? Number.NaN))).toBeLessThan(
            0.1 / layout.framing.scale,
          );
        });

      // The pass keeps its label, and its box holds both lines of text: the
      // name's capitals over the anchor, the mono value one line below.
      const pass = layout.labels.get("pass");
      expect(pass).toBeTruthy();
      if (!pass) {
        return;
      }
      const type = plate.phone
        ? { name: 13, value: 14, lineGap: 18 }
        : { name: 11, value: 12, lineGap: 16 };
      expect(pass.box.top).toBeLessThanOrEqual(pass.y - type.name * 0.73);
      expect(pass.box.bottom).toBeGreaterThanOrEqual(pass.y + type.lineGap);
      expect(pass.box.right - pass.box.left).toBeGreaterThanOrEqual(
        texts.pass.value.length * type.value * 0.6,
      );

      // Walk the runner from its first position to the pass, every 10 m: the
      // scroll and the reduced-motion poster both park it on this stretch.
      let closest = Number.POSITIVE_INFINITY;
      for (let step = 0; ; step += 1) {
        const km = Math.min(layout.startKm + step * 0.01, TRAIL_ROUTE.totalKm);
        const point = routePointAt(TRAIL_ROUTE_VERTICES, km);
        const [x, y] = toBox(layout.framing, point.x, point.y);
        closest = Math.min(closest, pointToRect(x, y, pass.box) - RING_OUTER);
        if (km >= TRAIL_ROUTE.totalKm) {
          break;
        }
      }
      expect(closest).toBeGreaterThanOrEqual(4);
    },
  );

  it.each(PORTRAIT_PLATES)(
    "keeps the pass label's halo under the skyline, or off the dawn where the ridge leaves no room ($viewport, $locale)",
    (plate) => {
      const layout = layoutScene(
        {
          width: plate.width,
          height: plate.height,
          copy: plate.copy.map(([left, top, right, bottom]) => ({ left, top, right, bottom })),
          phone: plate.phone,
        },
        plateTexts(plate.locale),
      );
      const pass = layout.labels.get("pass");
      expect(pass).toBeTruthy();
      if (!pass) {
        return;
      }
      // The halo is the page colour, 16px wide around the phones' type and
      // 12px around the desktop's (scene-trail.css).
      const reach = plate.phone ? 8 : 6;
      const halo = {
        left: pass.box.left - reach,
        top: pass.box.top - reach,
        right: pass.box.right + reach,
        bottom: pass.box.bottom + reach,
      };
      if (!NO_ROOM_UNDER_THE_RIDGE.has(plate.viewport)) {
        // Under the skyline across its whole width, the line's width and
        // the outline's error clear of it.
        const outline = TOPLINES[0] ?? [];
        const skyline: [number, number][] = [];
        for (let index = 0; index + 1 < outline.length; index += 2) {
          skyline.push(toBox(layout.framing, outline[index] ?? 0, outline[index + 1] ?? 0));
        }
        for (let x = Math.ceil(halo.left); x <= halo.right; x += 1) {
          const segment = skyline.findIndex(
            ([x0], index) => x0 <= x && (skyline[index + 1]?.[0] ?? -Infinity) >= x,
          );
          const [x0 = 0, y0 = 0] = skyline[segment] ?? [];
          const [x1 = 0, y1 = 0] = skyline[segment + 1] ?? [];
          const ridgeY = y0 + ((x - x0) / (x1 - x0 || 1)) * (y1 - y0);
          expect(halo.top - ridgeY).toBeGreaterThanOrEqual(2);
        }
        return;
      }
      // The smallest phones: the ridge is too low for the label under it, so
      // the halo meets it on the night sky, clear of the dawn glow (centre
      // 1290, 236 and 164 units wide in the scene), the scroll's drift
      // included.
      const [dawnX, dawnY] = toBox(layout.framing, 1290, 236);
      expect(
        pointToRect(dawnX, dawnY, { ...halo, bottom: halo.bottom + PLANE_DRIFT.wide.near }),
      ).toBeGreaterThan(164 * layout.framing.scale);
    },
  );
});

/** Where the ridge sits too low over the pass for its label (320px phones). */
const NO_ROOM_UNDER_THE_RIDGE = new Set<string>(["320x568"]);
