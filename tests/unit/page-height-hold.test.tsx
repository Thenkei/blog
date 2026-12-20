import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRef } from "react";
import { act, render, screen } from "@testing-library/react";
import { usePageHeightHold } from "../../src/app/usePageHeightHold";

const STORAGE_KEY = "blog:page-height";

function Page({ entryKey }: { entryKey: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const held = usePageHeightHold(ref, entryKey);
  return (
    <div data-testid="page" ref={ref} style={held}>
      <div data-testid="content" />
    </div>
  );
}

function setNavigationType(type: NavigationTimingType) {
  vi.spyOn(window.performance, "getEntriesByType").mockReturnValue([
    { type } as unknown as PerformanceEntry,
  ]);
}

function storeLeftPage(key: string, height: number, scrollY: number) {
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ key, height, scrollY }));
}

describe("usePageHeightHold", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
  });

  it("remembers the page's height, the scroll and the entry when the reader leaves", () => {
    setNavigationType("navigate");
    render(<Page entryKey="abc:/en" />);
    vi.spyOn(screen.getByTestId("page"), "offsetHeight", "get").mockReturnValue(12265);
    Object.defineProperty(window, "scrollY", { configurable: true, value: 700 });

    window.dispatchEvent(new Event("pagehide"));

    expect(JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? "null")).toEqual({
      key: "abc:/en",
      height: 12265,
      scrollY: 700,
    });
  });

  it("holds that height from the first render of a reload of the same entry", () => {
    vi.useFakeTimers();
    setNavigationType("reload");
    storeLeftPage("abc:/en", 12265, 700);

    render(<Page entryKey="abc:/en" />);

    expect(screen.getByTestId("page").style.minHeight).toBe("12265px");
    // jsdom has no ResizeObserver: the hold ends with the restoration's deadline.
    act(() => {
      vi.advanceTimersByTime(2499);
    });
    expect(screen.getByTestId("page").style.minHeight).toBe("12265px");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByTestId("page").style.minHeight).toBe("");
  });

  it("lets go as soon as the content has grown back to the held height", () => {
    setNavigationType("back_forward");
    storeLeftPage("abc:/en", 3000, 700);
    let notify: () => void = () => {};
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          notify = callback;
        }
        observe() {}
        disconnect() {}
      },
    );

    render(<Page entryKey="abc:/en" />);
    const page = screen.getByTestId("page");
    const content = screen.getByTestId("content");
    vi.spyOn(page, "getBoundingClientRect").mockReturnValue({ top: -700 } as DOMRect);
    const contentBottom = vi
      .spyOn(content, "getBoundingClientRect")
      .mockReturnValue({ bottom: 200 } as DOMRect);

    act(() => notify());
    expect(page.style.minHeight).toBe("3000px");

    contentBottom.mockReturnValue({ bottom: 2300 } as DOMRect);
    act(() => notify());
    expect(page.style.minHeight).toBe("");
  });

  it("holds nothing on a new visit, for another entry, or at the top of the page", () => {
    setNavigationType("navigate");
    storeLeftPage("abc:/en", 12265, 700);
    const { unmount } = render(<Page entryKey="abc:/en" />);
    expect(screen.getByTestId("page").style.minHeight).toBe("");
    unmount();

    setNavigationType("reload");
    const other = render(<Page entryKey="def:/en/about" />);
    expect(screen.getByTestId("page").style.minHeight).toBe("");
    other.unmount();

    storeLeftPage("abc:/en", 12265, 0);
    render(<Page entryKey="abc:/en" />);
    expect(screen.getByTestId("page").style.minHeight).toBe("");
  });
});
