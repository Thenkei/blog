import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Boundary, Box, Meter, structure, Tag, Text, Wire } from "../../src/features/posts/motion/bespoke/primitives";

// One accent per theme: structure (frames, paths, edges, labels, numerals) is
// drawn in ink and the signal, and the three status hues are left to marks.
const INK = "var(--scene-ink)";
const SIGNAL = "var(--signal)";

describe("status tones in the scenes", () => {
  it("redraw structure: what works in the signal, trouble in ink", () => {
    expect(structure("ok")).toBe("line");
    expect(structure("hot")).toBe("ink");
    expect(structure("danger")).toBe("ink");
    expect(structure("muted")).toBe("muted");
    expect(structure("line")).toBe("line");
  });

  it("keep their hue on a short mono readout, not on a label or a numeral", () => {
    const { container } = render(<svg>
      <Text x={0} y={0} size={12} font="mono" tone="danger">refused</Text>
      <Text x={0} y={0} size={11} font="mono" caps tone="hot">capability</Text>
      <Text x={0} y={0} size={22} font="mono" tone="danger">99%</Text>
      <Text x={0} y={0} size={16} tone="ok">chosen</Text>
    </svg>);
    const fills = [...container.querySelectorAll("text")].map((text) => text.getAttribute("fill"));
    expect(fills).toEqual(["var(--visual-danger)", INK, INK, SIGNAL]);
  });

  it("draw frames, paths and edges in ink and the signal", () => {
    const { container } = render(<svg>
      <g data-part="boundary"><Boundary x={0} y={0} w={200} h={80} label="one worker" tone="hot" /></g>
      <g data-part="wire"><Wire d="M0 0H100" tone="ok" /></g>
      <g data-part="refused"><Wire d="M0 0H100" tone="danger" dashed /></g>
      <g data-part="box"><Box x={0} y={0} w={100} h={40} tone="danger" focus={1} /></g>
    </svg>);
    const part = (name: string) => container.querySelector(`[data-part="${name}"]`)!;

    expect(part("boundary").querySelector("rect")).toHaveAttribute("stroke", INK);
    expect(part("boundary").querySelector("text")).toHaveAttribute("fill", INK);
    expect(part("wire").querySelector("path")).toHaveAttribute("stroke", SIGNAL);
    expect(part("refused").querySelector("path")).toHaveAttribute("stroke", INK);
    expect(part("box").querySelector('rect[fill="none"]')).toHaveAttribute("stroke", INK);
  });

  it("leave the status hues to marks: a chip, a meter past its limit", () => {
    const { container } = render(<svg>
      <g data-part="tag"><Tag x={0} y={0} text="✗ denied" tone="danger" /></g>
      <g data-part="under"><Meter x={0} y={0} w={100} value={.5} limit={.72} tone="hot" /></g>
      <g data-part="over"><Meter x={0} y={0} w={100} value={.9} limit={.72} tone="hot" /></g>
    </svg>);
    const part = (name: string) => container.querySelector(`[data-part="${name}"]`)!;
    // A meter draws its track, then its bar.
    const bar = (name: string) => part(name).querySelectorAll("rect")[1];

    expect(part("tag").querySelector("text")).toHaveAttribute("fill", "var(--visual-danger)");
    expect(bar("under")).toHaveAttribute("fill", INK);
    expect(bar("over")).toHaveAttribute("fill", "var(--visual-danger)");
  });
});
