import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import i18n from "../../src/i18n/config";
import { LanguageSwitcher } from "../../src/shared/components/LanguageSwitcher";

// An article as PostPage lays it out, reduced to what the switch looks at:
// the main landmark and the text, which gives way to a placeholder while the
// text in the other language downloads.
function renderArticle() {
  return render(
    <MemoryRouter initialEntries={["/fr/posts/coros-apex-4"]}>
      <Routes>
        <Route
          path="/:locale/*"
          element={
            <>
              <LanguageSwitcher />
              <main id="main-content">
                <div className="post-text">
                  <div className="post-document" data-testid="text" />
                </div>
              </main>
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

// What React does to the article meanwhile: the placeholder, then the text.
async function swapText(className: "post-document-fallback" | "post-document") {
  await act(async () => {
    const holder = document.querySelector(".post-text");
    const next = document.createElement("div");
    next.className = className;
    holder?.replaceChildren(next);
    // The observer reports after the mutation, in a microtask.
    await Promise.resolve();
  });
}

const departing = () =>
  document.documentElement.style.getPropertyValue("--post-text-departing");

describe("LanguageSwitcher in an article", () => {
  const scrollTo = vi.fn();

  beforeEach(async () => {
    await i18n.changeLanguage("fr");
    scrollTo.mockClear();
    vi.spyOn(window, "scrollTo").mockImplementation(scrollTo);
    Object.defineProperty(window, "scrollY", { configurable: true, value: 2270 });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 844 });
    Object.defineProperty(document.documentElement, "scrollHeight", {
      configurable: true,
      value: 6500,
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      top: 0,
      bottom: 4000,
      height: 4000,
      left: 0,
      right: 390,
      width: 390,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(document.documentElement, "scrollHeight");
    document.documentElement.style.removeProperty("--post-text-departing");
  });

  it("holds the placeholder at the departing text's height, then gives the reader their height back", async () => {
    renderArticle();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "English" }));
    expect(departing()).toBe("4000px");

    await swapText("post-document-fallback");
    expect(scrollTo).not.toHaveBeenCalled();

    await swapText("post-document");
    expect(scrollTo).toHaveBeenCalledWith(0, 2270);
    expect(departing()).toBe("");
  });

  it("leaves the reader alone once they scroll themselves", async () => {
    renderArticle();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "English" }));
    await swapText("post-document-fallback");
    fireEvent.wheel(window);
    await swapText("post-document");

    expect(scrollTo).not.toHaveBeenCalled();
    expect(departing()).toBe("");
  });

  it("does not move a reader whose text comes without a placeholder", async () => {
    renderArticle();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "English" }));
    await swapText("post-document");

    expect(scrollTo).not.toHaveBeenCalled();
  });
});
