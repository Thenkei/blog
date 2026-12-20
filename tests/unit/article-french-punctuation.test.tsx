import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BespokePoster } from "../../src/features/posts/motion/bespoke/BespokeMotionFigure";
import { loadBespokeScene } from "../../src/features/posts/motion/bespoke/registry";

// The figures' own text (narration, kicker, caption) is written in src/, so
// it is bound like the interface. The article body is rendered as written:
// no text transformation in the MDX pipeline.
describe("the French punctuation of a figure", () => {
  it("binds the narration and the caption of a figure in French, and only in French", async () => {
    const scene = await loadBespokeScene("postgresql-unique-nulls");

    const french = render(<BespokePoster scene={scene} locale="fr" />);
    const beats = Array.from(french.container.querySelectorAll(".bespoke-scene-beats p"));
    expect(beats).toHaveLength(scene.beats.length);
    expect(beats[0]?.textContent).toBe(
      "Un upsert arrive pour une clé qui existe déjà\u00a0: ('FR0011', NULL).",
    );
    expect(beats[1]?.textContent).toBe(
      "Postgres compare les clés. NULL = NULL n’est pas vrai\u00a0: les clés sont «\u00a0distinctes\u00a0».",
    );
    for (const beat of beats) {
      expect(beat.textContent).not.toMatch(/ [:;!?»]|« /);
    }
    expect(french.container.querySelector("figcaption")?.textContent).toBe(
      "Par défaut, un index unique considère chaque NULL comme distinct\u00a0: ON CONFLICT ne se déclenche jamais sur une clé nullable. NULLS NOT DISTINCT (PostgreSQL 15+) rend le conflit détectable.",
    );
    french.unmount();

    const english = render(<BespokePoster scene={scene} locale="en" />);
    expect(english.container.querySelector(".bespoke-scene-beats p")?.textContent).toBe(
      scene.beats[0]?.text.en,
    );
    expect(english.container.querySelector("figcaption")?.textContent).toBe(scene.caption.en);
  });
});
