import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import i18n from "../../src/i18n/config";
import { mdxComponents } from "../../src/app/mdxComponents";
import { SceneViewport } from "../../src/features/posts/motion/bespoke/SceneViewport";

// jsdom lays nothing out: every box is 0 wide. These tests give the scroller a
// content width and a box width, as a phone would.
let contentWidth = 0;
let boxWidth = 0;
const scrollWidth = Object.getOwnPropertyDescriptor(Element.prototype, "scrollWidth");
const clientWidth = Object.getOwnPropertyDescriptor(Element.prototype, "clientWidth");

beforeEach(() => {
  Object.defineProperty(Element.prototype, "scrollWidth", { configurable: true, get: () => contentWidth });
  Object.defineProperty(Element.prototype, "clientWidth", { configurable: true, get: () => boxWidth });
});

afterEach(async () => {
  if (scrollWidth) Object.defineProperty(Element.prototype, "scrollWidth", scrollWidth);
  if (clientWidth) Object.defineProperty(Element.prototype, "clientWidth", clientWidth);
  await i18n.changeLanguage("en");
});

const Table = mdxComponents.table;

function renderTable() {
  return render(
    <Table>
      <thead>
        <tr><th>Document</th><th>Pages</th><th>LaTeX</th><th>WeasyPrint</th><th>Factor</th></tr>
      </thead>
      <tbody>
        <tr><td>Invoice</td><td>2</td><td>1,127 ms</td><td>20.5 ms</td><td>55</td></tr>
      </tbody>
    </Table>,
  );
}

describe("a figure stage wider than the screen", () => {
  it("is a named group the keyboard can reach while it scrolls", () => {
    contentWidth = 594;
    boxWidth = 358;
    render(<SceneViewport compact><svg /></SceneViewport>);

    const stage = screen.getByRole("group", { name: "Figure, scrolls sideways" });
    expect(stage).toHaveAttribute("tabindex", "0");
  });

  it("stays out of the tab order when it fits", () => {
    contentWidth = 720;
    boxWidth = 720;
    const { container } = render(<SceneViewport compact={false}><svg /></SceneViewport>);

    expect(screen.queryByRole("group")).toBeNull();
    expect(container.querySelector(".bespoke-scene-scroll")).not.toHaveAttribute("tabindex");
  });

  it("says it scrolls for the eye, as a table does, in the language of the page", async () => {
    contentWidth = 594;
    boxWidth = 358;
    const { container, unmount } = render(<SceneViewport compact><svg /></SceneViewport>);

    const note = container.querySelector(".scene-scroll-note");
    expect(note).toHaveTextContent("scrolls");
    // The group's name already says it to a screen reader.
    expect(note).toHaveAttribute("aria-hidden", "true");
    expect(note?.querySelector("svg")).toBeInTheDocument();
    unmount();

    await i18n.changeLanguage("fr");
    const french = render(<SceneViewport compact><svg /></SceneViewport>);
    expect(french.container.querySelector(".scene-scroll-note")).toHaveTextContent("défile");
  });

  it("prints no note when the stage fits", () => {
    contentWidth = 636;
    boxWidth = 636;
    const { container } = render(<SceneViewport compact><svg /></SceneViewport>);

    expect(container.querySelector(".scene-scroll-note")).toBeNull();
  });
});

describe("a table wider than the screen", () => {
  it("says it scrolls and how many columns it has, in the language of the page", async () => {
    contentWidth = 560;
    boxWidth = 358;
    const { unmount } = renderTable();

    expect(screen.getByText("scrolls · 5 columns")).toBeInTheDocument();
    unmount();

    await i18n.changeLanguage("fr");
    renderTable();
    expect(screen.getByText("défile · 5 colonnes")).toBeInTheDocument();
  });

  it("prints no note when every column is in view", () => {
    contentWidth = 680;
    boxWidth = 680;
    const { container } = renderTable();

    expect(container.querySelector(".article-table-note")).toBeNull();
    // The scroller stays a named stop either way: its name is the only cue a
    // screen reader gets.
    expect(screen.getByRole("group", { name: "Table, scrolls sideways" })).toHaveAttribute("tabindex", "0");
  });
});
