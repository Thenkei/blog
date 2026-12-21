import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LoadErrorBoundary } from "../../src/app/LoadErrorBoundary";

function Broken(): never {
  throw new TypeError("Failed to fetch dynamically imported module");
}

describe("LoadErrorBoundary", () => {
  beforeEach(() => {
    // React and the boundary both report the caught error.
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the fallback instead of unmounting the page when content fails to load", () => {
    render(
      <div>
        <p>header</p>
        <LoadErrorBoundary resetKey="/en/posts/a" fallback={<p>could not load</p>}>
          <Broken />
        </LoadErrorBoundary>
      </div>,
    );

    expect(screen.getByText("header")).toBeInTheDocument();
    expect(screen.getByText("could not load")).toBeInTheDocument();
  });

  it("gives the next page a fresh attempt", () => {
    const { rerender } = render(
      <LoadErrorBoundary resetKey="/en/posts/a" fallback={<p>could not load</p>}>
        <Broken />
      </LoadErrorBoundary>,
    );
    expect(screen.getByText("could not load")).toBeInTheDocument();

    rerender(
      <LoadErrorBoundary resetKey="/en/posts/b" fallback={<p>could not load</p>}>
        <p>next page</p>
      </LoadErrorBoundary>,
    );

    expect(screen.getByText("next page")).toBeInTheDocument();
    expect(screen.queryByText("could not load")).not.toBeInTheDocument();
  });
});
