import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import i18n from "../../src/i18n/config";
import { LanguageSwitcher } from "../../src/shared/components/LanguageSwitcher";
import { registerLocalePreloader, setPendingLocale } from "../../src/shared/components/languageSwitch";

function renderSwitcher(path = "/en/posts/postgresql-unique-nulls") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/:locale/*" element={<LanguageSwitcher />} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(async () => {
  act(() => setPendingLocale(null));
  await i18n.changeLanguage("en");
});

describe("the language control", () => {
  it("starts loading the other language before the click", () => {
    const preload = vi.fn();
    const unregister = registerLocalePreloader(preload);
    try {
      renderSwitcher();
      const french = screen.getByRole("button", { name: "Français" });

      fireEvent.pointerEnter(french);
      expect(preload).toHaveBeenLastCalledWith("fr");
      fireEvent.focus(french);
      fireEvent.pointerDown(french);
      expect(preload).toHaveBeenCalledTimes(3);
    } finally {
      unregister();
    }
  });

  it("shows the reader's choice while the other language is still loading", () => {
    renderSwitcher();
    const english = screen.getByRole("button", { name: "English" });
    const french = screen.getByRole("button", { name: "Français" });
    expect(english).toHaveAttribute("aria-pressed", "true");

    // The page holds its text until the French one is ready (PostPage).
    act(() => setPendingLocale("fr"));
    expect(french).toHaveAttribute("aria-pressed", "true");
    expect(french).toHaveAttribute("data-pending", "true");
    expect(english).toHaveAttribute("aria-pressed", "false");

    act(() => setPendingLocale(null));
    expect(english).toHaveAttribute("aria-pressed", "true");
    expect(french).not.toHaveAttribute("data-pending");
  });

  it("lets go of the pending choice once the page is in that language", () => {
    renderSwitcher();
    fireEvent.click(screen.getByRole("button", { name: "Français" }));

    const french = screen.getByRole("button", { name: "Français" });
    expect(french).toHaveAttribute("aria-pressed", "true");
    expect(french).not.toHaveAttribute("data-pending");
    expect(screen.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "false");
  });
});
