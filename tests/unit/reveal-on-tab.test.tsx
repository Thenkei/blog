import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRevealOnTab } from "../../src/features/posts/hooks/useRevealOnTab";

function Harness() {
  useRevealOnTab();

  return (
    <>
      <a href="#before">Before the list</a>
      <section className="post-controls" data-testid="bar" aria-label="Discovery">
        <button type="button">All posts</button>
      </section>
      <div className="post-card" data-testid="entry-0">
        <h3>
          <a href="#post-0">Post 0</a>
        </h3>
      </div>
      <div className="post-card" data-testid="entry-1">
        <h3>
          <a href="#post-1">Post 1</a>
        </h3>
      </div>
      <a href="#after">After the list</a>
    </>
  );
}

function spyOnScroll(testId: string) {
  const scrollIntoView = vi.fn();
  screen.getByTestId(testId).scrollIntoView = scrollIntoView;
  return scrollIntoView;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useRevealOnTab", () => {
  it("brings the whole entry into view when Tab moves onto its title", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const bar = spyOnScroll("bar");
    const first = spyOnScroll("entry-0");
    const second = spyOnScroll("entry-1");

    await user.tab();
    expect(screen.getByRole("link", { name: "Before the list" })).toHaveFocus();
    expect(bar).not.toHaveBeenCalled();
    expect(first).not.toHaveBeenCalled();

    // The discovery bar comes into view whole, like an entry.
    await user.tab();
    expect(screen.getByRole("button", { name: "All posts" })).toHaveFocus();
    expect(bar).toHaveBeenCalledExactlyOnceWith({ block: "nearest" });

    await user.tab();
    expect(screen.getByRole("link", { name: "Post 0" })).toHaveFocus();
    expect(first).toHaveBeenCalledExactlyOnceWith({ block: "nearest" });

    await user.tab();
    expect(second).toHaveBeenCalledExactlyOnceWith({ block: "nearest" });

    // Shift+Tab, going back up the list.
    first.mockClear();
    await user.tab({ shift: true });
    expect(screen.getByRole("link", { name: "Post 0" })).toHaveFocus();
    expect(first).toHaveBeenCalledExactlyOnceWith({ block: "nearest" });
  });

  it("leaves focus moved by a script, a shortcut or the pointer to its author", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const first = spyOnScroll("entry-0");
    const second = spyOnScroll("entry-1");

    screen.getByRole("link", { name: "Post 0" }).focus();
    expect(first).not.toHaveBeenCalled();

    await user.keyboard("j");
    screen.getByRole("link", { name: "Post 1" }).focus();
    expect(second).not.toHaveBeenCalled();

    await user.click(screen.getByRole("link", { name: "Post 0" }));
    expect(first).not.toHaveBeenCalled();
  });

  it("leaves a block taller than the window to the browser", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const first = spyOnScroll("entry-0");
    vi.spyOn(screen.getByTestId("entry-0"), "getBoundingClientRect").mockReturnValue({
      height: window.innerHeight + 1,
    } as DOMRect);

    await user.tab();
    await user.tab();
    await user.tab();
    expect(screen.getByRole("link", { name: "Post 0" })).toHaveFocus();
    expect(first).not.toHaveBeenCalled();
  });
});
