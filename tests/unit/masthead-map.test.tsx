import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import "../../src/i18n/config";
import { MastheadMap } from "../../src/features/posts/masthead/MastheadMap";
import { MASTHEAD_MAP_GEOMETRY } from "../../src/features/posts/masthead/mastheadMapGeometry";
import {
  getLoadedMastheadMap,
  loadMastheadMap,
  preloadMastheadMap,
} from "../../src/features/posts/masthead/loadMastheadMap";
import { ParallaxHero } from "../../src/shared/components/ParallaxHero";

describe("masthead map preload", () => {
  it("fetches the map for a Light or Dark visitor landing on the home page", () => {
    const load = vi.fn(() => Promise.resolve());

    expect(preloadMastheadMap("light", "/blog/", "/blog/", load)).toBe(true);
    expect(preloadMastheadMap("dark", "/blog/fr", "/blog/", load)).toBe(true);
    // A document without a theme is Light.
    expect(preloadMastheadMap(undefined, "/blog/en/", "/blog/", load)).toBe(true);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it("does nothing in the themes that open on a scene, or on another page", () => {
    const load = vi.fn(() => Promise.resolve());

    expect(preloadMastheadMap("mountain", "/blog/", "/blog/", load)).toBe(false);
    expect(preloadMastheadMap("rocket", "/blog/fr", "/blog/", load)).toBe(false);
    expect(
      preloadMastheadMap("light", "/blog/fr/posts/some-post", "/blog/", load),
    ).toBe(false);
    expect(preloadMastheadMap("dark", "/blog/en/about", "/blog/", load)).toBe(false);
    expect(load).not.toHaveBeenCalled();
  });

  it("leaves a failed download to the masthead's own request", async () => {
    const load = vi.fn(() => Promise.reject(new Error("offline")));

    expect(preloadMastheadMap("light", "/blog/", "/blog/", load)).toBe(true);
    // The rejection is handled: nothing reaches the unhandled-rejection hook.
    await Promise.resolve();
  });
});

describe("masthead map", () => {
  it("lays the box out at once and draws the map when its chunk arrives", async () => {
    const { container } = render(<MastheadMap />);

    const box = container.querySelector(".masthead-map");
    expect(box).toBeInTheDocument();

    const map = await screen.findByRole("img", {
      name: "Contour map of a 100 km course: two checkpoints and a pass between two summits",
    });
    expect(box).toContainElement(map);
    expect(map).toHaveClass("masthead-map-art");
    expect(map).toHaveAttribute("viewBox", MASTHEAD_MAP_GEOMETRY.viewBox);
    // The lettering of the plate: two checkpoints and the pass, with the
    // distances of the Trail scene.
    expect(map).toHaveTextContent("CP 1");
    expect(map).toHaveTextContent("30 km");
    expect(map).toHaveTextContent("CP 2");
    expect(map).toHaveTextContent("62 km");
    expect(map).toHaveTextContent("The pass");
    expect(map).toHaveTextContent("100 km");
  });

  it("requests the chunk once and keeps it for the next masthead", async () => {
    const first = loadMastheadMap();
    expect(loadMastheadMap()).toBe(first);

    const artwork = await first;
    expect(getLoadedMastheadMap()).toBe(artwork);

    // Already there: the map is in the first render, without a wait.
    render(<MastheadMap />);
    expect(screen.getByRole("img", { name: /^Contour map/ })).toBeInTheDocument();
  });
});

describe("masthead map geometry", () => {
  it("places the course of the Trail scene: two checkpoints, then the pass at 100 km", () => {
    const { start, checkpoints, pass, scale } = MASTHEAD_MAP_GEOMETRY;

    expect(checkpoints.map((checkpoint) => checkpoint.km)).toEqual([30, 62]);
    expect(pass.km).toBe(100);
    // The course runs from the lowland at the left up to the pass.
    const xs = [start.x, ...checkpoints.map((checkpoint) => checkpoint.x), pass.x];
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    const ys = [start.y, ...checkpoints.map((checkpoint) => checkpoint.y), pass.y];
    expect([...ys].sort((a, b) => b - a)).toEqual(ys);
    // The scale bar stands for 10 km and has a length to draw.
    expect(scale.km).toBe(10);
    expect(scale.length).toBeGreaterThan(0);
  });
});

describe("masthead of Light and Dark", () => {
  function renderMasthead(themeMode: "light" | "dark") {
    return render(
      <MemoryRouter initialEntries={["/fr"]}>
        <ParallaxHero
          themeMode={themeMode}
          title="Le blog de Morgan"
          subtitle="Ingénierie / Course à pied / Évolution"
          standfirst="Analyses techniques et retours d’expérience."
        />
      </MemoryRouter>,
    );
  }

  it.each(["light", "dark"] as const)(
    "sets the label, the name and the introduction beside the map in %s",
    (themeMode) => {
      const { container } = renderMasthead(themeMode);

      const masthead = container.querySelector("section.simple-theme-hero");
      expect(masthead).toHaveAttribute("data-hero-theme", themeMode);
      expect(masthead?.querySelector(".masthead-map")).toBeInTheDocument();

      const copy = masthead?.querySelector<HTMLElement>(".hero-content");
      expect(copy).toBeInTheDocument();
      expect(
        Array.from(copy!.querySelectorAll(".hero-subtitle > span")).map(
          (part) => part.textContent,
        ),
      ).toEqual(["Ingénierie", "Course à pied", "Évolution"]);
      expect(copy!.querySelector(".hero-standfirst")).toHaveTextContent(
        "Analyses techniques et retours d’expérience.",
      );
      // What only a scene has stays out of the masthead.
      expect(masthead!.querySelector(".hero-plate")).not.toBeInTheDocument();
      expect(masthead!.querySelector(".hero-signal")).not.toBeInTheDocument();
    },
  );

  it("gives the stylesheet what it needs to keep the name on one line", () => {
    const { container } = renderMasthead("light");

    // The name is the only heading of level 1, and one box of text inside it.
    const name = screen.getByRole("heading", { level: 1 });
    expect(name).toHaveClass("hero-title");
    expect(name).toHaveAccessibleName("Le blog de Morgan");
    expect(name.children).toHaveLength(1);
    expect(name.firstElementChild).toHaveClass("hero-title-text");
    expect(name.firstElementChild).toHaveTextContent("Le blog de Morgan");

    // Its length goes to the stylesheet, which sizes the name from it.
    const copy = container.querySelector<HTMLElement>(".hero-content");
    expect(copy!.style.getPropertyValue("--hero-title-chars")).toBe("17");
  });
});

describe("scene caption", () => {
  it.each([
    ["mountain", "mountain-camera-stage"],
    ["rocket", "rocket-camera-stage"],
  ] as const)(
    "stands the caption of the %s scene beside the copy block, not inside it",
    (themeMode, stageClass) => {
      const { container } = render(
        <MemoryRouter initialEntries={["/en"]}>
          <ParallaxHero
            themeMode={themeMode}
            title="Morgan’s Blog"
            subtitle="Engineering / Running / Evolution"
            plate={{ label: "Plate I", caption: "The course.", cue: "Scroll to run it." }}
          />
        </MemoryRouter>,
      );

      // The copy block moves and fades with the scene; the caption is placed
      // at the foot of the stage, so it is a child of the stage itself.
      const plate = container.querySelector<HTMLElement>(".hero-plate");
      expect(plate).toBeInTheDocument();
      expect(plate!.parentElement).toHaveClass(stageClass);
      expect(plate!.closest(".hero-content")).toBeNull();
      expect(plate).toHaveAttribute("aria-hidden", "true");
      expect(plate).toHaveTextContent("Plate I");
      expect(container.querySelector(".hero-content")).toContainElement(
        screen.getByRole("heading", { level: 1, name: "Morgan’s Blog" }),
      );
    },
  );
});
