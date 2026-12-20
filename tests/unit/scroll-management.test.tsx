import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useScrollManagement } from "../../src/app/useScrollManagement";

function Layout() {
  useScrollManagement();
  const navigate = useNavigate();

  return (
    <>
      <Link to="/list">List</Link>
      <Link to="/post">Post</Link>
      <Link to="/list?category=ai" replace>
        Filter
      </Link>
      <Link to="/post" replace state={{ preserveScroll: true }}>
        Same page, other language
      </Link>
      <button type="button" onClick={() => void navigate(-1)}>
        Back
      </button>
    </>
  );
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="*" element={<Layout />} />
      </Routes>
    </MemoryRouter>,
  );
}

/** Pages with a title and entries in `main`, as the site's. */
function Pages() {
  useScrollManagement();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <>
      <nav>
        <Link to="/about">About</Link>
        <Link to="/fr/list" state={{ preserveScroll: true }}>
          FR
        </Link>
        <button type="button" onClick={() => void navigate(-1)}>
          Back
        </button>
      </nav>
      <main id="main-content" tabIndex={-1}>
        {pathname.endsWith("/list") ? (
          <>
            <h1>List</h1>
            <Link to="/post/one">First entry</Link>
            <Link to="/post/two">Second entry</Link>
            <Link to="/list#entries">To the entries</Link>
            <Link to="/about#team">To the team</Link>
            <section id="entries" aria-label="Entries" />
          </>
        ) : pathname === "/about" ? (
          <>
            <h1>About</h1>
            <section id="team" aria-label="Team" />
          </>
        ) : (
          <h1>Post</h1>
        )}
      </main>
    </>
  );
}

function renderPagesAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="*" element={<Pages />} />
      </Routes>
    </MemoryRouter>,
  );
}

/** jsdom has no layout: fake the reader scrolling to a position. */
async function scrollPageTo(top: number) {
  Object.defineProperty(window, "scrollY", { configurable: true, value: top });
  await act(async () => {
    window.dispatchEvent(new Event("scroll"));
    await new Promise((resolve) => window.requestAnimationFrame(resolve));
  });
}

describe("useScrollManagement", () => {
  const scrollTo = vi.fn();

  beforeEach(() => {
    scrollTo.mockClear();
    window.scrollTo = scrollTo;
    window.sessionStorage.clear();
    Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
  });

  afterEach(() => {
    Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
  });

  it("opens a new page at the top instead of inheriting the scroll", async () => {
    const user = userEvent.setup();
    renderAt("/list");
    await scrollPageTo(1800);

    await user.click(screen.getByRole("link", { name: "Post" }));

    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
  });

  it("returns to the saved position on back", async () => {
    const user = userEvent.setup();
    renderAt("/list");
    await scrollPageTo(1800);
    await user.click(screen.getByRole("link", { name: "Post" }));
    await scrollPageTo(0);
    scrollTo.mockClear();

    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(scrollTo).toHaveBeenCalledWith(0, 1800);
  });

  it("leaves the scroll alone when only the filters change", async () => {
    const user = userEvent.setup();
    renderAt("/list");
    await scrollPageTo(900);
    scrollTo.mockClear();

    await user.click(screen.getByRole("link", { name: "Filter" }));

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("keeps the reader's place when a navigation asks for it", async () => {
    const user = userEvent.setup();
    renderAt("/list");
    await scrollPageTo(2400);
    scrollTo.mockClear();

    await user.click(
      screen.getByRole("link", { name: "Same page, other language" }),
    );

    expect(scrollTo).toHaveBeenCalledWith(0, 2400);
    expect(scrollTo).not.toHaveBeenCalledWith(0, 0);
  });

  it("does not move on a replace to the page already open", async () => {
    // Re-applying the current filters replaces the entry with an identical
    // one; that must not throw the reader back to the top.
    const user = userEvent.setup();
    renderAt("/list");
    await scrollPageTo(1200);
    scrollTo.mockClear();

    await user.click(screen.getByRole("link", { name: "List" }));

    expect(scrollTo).not.toHaveBeenCalled();
  });

  describe("a place beyond the page's first height", () => {
    /** The page's own height, which the manager reads on the body. */
    const setPageHeight = (height: number) => {
      Object.defineProperty(document.body, "scrollHeight", {
        configurable: true,
        value: height,
      });
    };
    const nextFrame = () =>
      act(async () => {
        await new Promise((resolve) => window.requestAnimationFrame(resolve));
      });
    const root = document.documentElement;

    afterEach(() => {
      Reflect.deleteProperty(document.body, "scrollHeight");
      vi.restoreAllMocks();
      scrollTo.mockReset();
    });

    it("reloads there in one move, the document held tall enough until the page is", async () => {
      // A reload of the home page left at 1800px: the lazy route draws a
      // fallback 1390px tall first, then the page.
      window.sessionStorage.setItem(
        "blog:scroll-positions",
        JSON.stringify([["default:/list", 1800]]),
      );
      vi.spyOn(window.performance, "getEntriesByType").mockReturnValue([
        { type: "reload" } as PerformanceNavigationTiming,
      ]);
      setPageHeight(1390);
      // A browser clamps a scroll to the document's height: what the call
      // lands on depends on how tall the document is at that moment.
      const heldAtCall: string[] = [];
      scrollTo.mockImplementation(() => {
        heldAtCall.push(root.style.minHeight);
      });

      renderAt("/list");

      // Straight to the place, not to the fallback's end (1390 - 768 = 622):
      // the document is already tall enough for it when the call is made, so
      // whatever the page draws from the scroll as it mounts draws the place.
      expect(scrollTo.mock.calls).toEqual([[0, 1800]]);
      expect(heldAtCall).toEqual([`${1800 + window.innerHeight}px`]);
      expect(root.style.minHeight).toBe(`${1800 + window.innerHeight}px`);
      // Scroll anchoring would keep the fallback's view as the page grows.
      expect(root.style.overflowAnchor).toBe("none");

      await nextFrame();
      expect(root.style.minHeight).toBe(`${1800 + window.innerHeight}px`);

      setPageHeight(11_019);
      await nextFrame();

      expect(root.style.minHeight).toBe("");
      expect(root.style.overflowAnchor).toBe("");
      expect(scrollTo.mock.calls.every(([x, y]) => x === 0 && y === 1800)).toBe(true);
    });

    it("does the same on back", async () => {
      const user = userEvent.setup();
      setPageHeight(10_000);
      renderAt("/list");
      await scrollPageTo(1800);
      await user.click(screen.getByRole("link", { name: "Post" }));
      await scrollPageTo(0);
      setPageHeight(900);
      scrollTo.mockClear();

      await user.click(screen.getByRole("button", { name: "Back" }));

      expect(scrollTo.mock.calls).toEqual([[0, 1800]]);
      expect(root.style.minHeight).toBe(`${1800 + window.innerHeight}px`);

      setPageHeight(10_000);
      await nextFrame();
      expect(root.style.minHeight).toBe("");
      expect(scrollTo).toHaveBeenLastCalledWith(0, 1800);
    });

    it("holds nothing when the page is already tall enough", async () => {
      const user = userEvent.setup();
      setPageHeight(10_000);
      renderAt("/list");
      await scrollPageTo(1800);
      await user.click(screen.getByRole("link", { name: "Post" }));
      await scrollPageTo(0);
      scrollTo.mockClear();

      await user.click(screen.getByRole("button", { name: "Back" }));

      expect(scrollTo).toHaveBeenCalledWith(0, 1800);
      expect(root.style.minHeight).toBe("");
      expect(root.style.overflowAnchor).toBe("");
    });

    it("gives up at the deadline and stops at the page's end", async () => {
      const user = userEvent.setup();
      setPageHeight(10_000);
      renderAt("/list");
      await scrollPageTo(1800);
      await user.click(screen.getByRole("link", { name: "Post" }));
      await scrollPageTo(0);
      setPageHeight(1390);
      await user.click(screen.getByRole("button", { name: "Back" }));
      expect(root.style.minHeight).not.toBe("");

      const now = Date.now();
      vi.spyOn(Date, "now").mockReturnValue(now + 60_000);
      await nextFrame();

      expect(root.style.minHeight).toBe("");
      expect(root.style.overflowAnchor).toBe("");
      expect(scrollTo).toHaveBeenLastCalledWith(0, 1390 - window.innerHeight);
    });

    it("lets the reader take over: the hold goes with the first wheel", async () => {
      const user = userEvent.setup();
      setPageHeight(10_000);
      renderAt("/list");
      await scrollPageTo(1800);
      await user.click(screen.getByRole("link", { name: "Post" }));
      await scrollPageTo(0);
      setPageHeight(1390);
      await user.click(screen.getByRole("button", { name: "Back" }));
      expect(root.style.minHeight).not.toBe("");

      act(() => {
        window.dispatchEvent(new Event("wheel"));
      });

      expect(root.style.minHeight).toBe("");
      expect(root.style.overflowAnchor).toBe("");
    });
  });

  describe("focus", () => {
    beforeEach(() => {
      // Tall enough for any restoration to land at once (the page's own
      // height, read on the body).
      Object.defineProperty(document.body, "scrollHeight", {
        configurable: true,
        value: 10_000,
      });
    });

    afterEach(() => {
      Reflect.deleteProperty(document.body, "scrollHeight");
    });

    it("gives a new page's title the focus the followed link leaves behind", async () => {
      const user = userEvent.setup();
      renderPagesAt("/list");
      await scrollPageTo(1800);

      await user.click(screen.getByRole("link", { name: "Second entry" }));

      const title = screen.getByRole("heading", { level: 1, name: "Post" });
      expect(title).toHaveFocus();
      // Held for the time it has the focus, without a ring (base.css).
      expect(title).toHaveAttribute("tabindex", "-1");
      expect(title).toHaveAttribute("data-route-focus");
      // The page opens at the top all the same, by the scroll manager only.
      expect(scrollTo).toHaveBeenLastCalledWith(0, 0);

      await user.tab();
      expect(title).not.toHaveAttribute("tabindex");
      expect(title).not.toHaveAttribute("data-route-focus");
    });

    it("gives it to the title when a link of the header opened the page", async () => {
      const user = userEvent.setup();
      renderPagesAt("/list");

      await user.click(screen.getByRole("link", { name: "About" }));

      expect(screen.getByRole("heading", { level: 1, name: "About" })).toHaveFocus();
    });

    it("gives it to the anchor the link named", async () => {
      const user = userEvent.setup();
      renderPagesAt("/list");

      await user.click(screen.getByRole("link", { name: "To the team" }));

      expect(screen.getByRole("region", { name: "Team" })).toHaveFocus();
    });

    it("returns it to the followed link on back, once the place is restored", async () => {
      const user = userEvent.setup();
      renderPagesAt("/list");
      await scrollPageTo(1800);
      await user.click(screen.getByRole("link", { name: "Second entry" }));
      await scrollPageTo(0);
      scrollTo.mockClear();

      await user.click(screen.getByRole("button", { name: "Back" }));
      // The button was the focus of the post page; going back, it stays in
      // the header: the reader put it there.
      expect(screen.getByRole("button", { name: "Back" })).toHaveFocus();

      // Going back without a focused control of its own, as the browser's
      // Back does, the entry the reader opened takes the focus again.
      await user.click(screen.getByRole("link", { name: "Second entry" }));
      await scrollPageTo(0);
      await act(async () => {
        screen.getByRole("button", { name: "Back" }).click();
        (document.activeElement as HTMLElement | null)?.blur();
        await new Promise((resolve) => window.requestAnimationFrame(resolve));
      });

      expect(scrollTo).toHaveBeenCalledWith(0, 1800);
      expect(screen.getByRole("link", { name: "Second entry" })).toHaveFocus();
    });

    it("leaves the focus on the language control when the page only changes language", async () => {
      const user = userEvent.setup();
      renderPagesAt("/list");

      await user.click(screen.getByRole("link", { name: "FR" }));

      expect(screen.getByRole("link", { name: "FR" })).toHaveFocus();
    });

    it("leaves it alone when only the filters or the anchor change", async () => {
      const user = userEvent.setup();
      renderPagesAt("/list");

      await user.click(screen.getByRole("link", { name: "To the entries" }));

      expect(screen.getByRole("link", { name: "To the entries" })).toHaveFocus();
    });
  });

  it("takes over scroll restoration from the browser while mounted", () => {
    // jsdom does not implement the property.
    Object.defineProperty(window.history, "scrollRestoration", {
      configurable: true,
      writable: true,
      value: "auto",
    });

    const { unmount } = renderAt("/list");
    expect(window.history.scrollRestoration).toBe("manual");

    unmount();
    expect(window.history.scrollRestoration).toBe("auto");

    Reflect.deleteProperty(window.history, "scrollRestoration");
  });
});
