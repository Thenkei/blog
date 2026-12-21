import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useSearchDraft } from "../../src/features/posts/useSearchDraft";

/** The hook between a field and an address that commits late. */
function setup(initial = "") {
  const commit = vi.fn<(text: string) => void>();
  const hook = renderHook(
    ({ committed }: { committed: string }) => useSearchDraft(committed, commit),
    { initialProps: { committed: initial } },
  );
  return {
    commit,
    value: () => hook.result.current.value,
    type: (text: string) => act(() => hook.result.current.change(text)),
    clear: () => act(() => hook.result.current.clear()),
    /** The router commits an address. */
    land: (committed: string) => hook.rerender({ committed }),
  };
}

describe("useSearchDraft", () => {
  it("shows the search text of the address until the reader types", () => {
    const field = setup("redis");

    expect(field.value()).toBe("redis");
    expect(field.commit).not.toHaveBeenCalled();
  });

  it("shows each key at once and writes it to the address", () => {
    const field = setup();

    field.type("p");
    expect(field.value()).toBe("p");

    field.type("po");
    expect(field.value()).toBe("po");
    expect(field.commit.mock.calls).toEqual([["p"], ["po"]]);
  });

  it("keeps what was typed when an earlier write lands late", () => {
    const field = setup();

    field.type("p");
    field.type("po");
    field.type("pos");
    // The address is two keys behind.
    field.land("p");
    expect(field.value()).toBe("pos");

    field.land("po");
    expect(field.value()).toBe("pos");

    field.land("pos");
    expect(field.value()).toBe("pos");
  });

  it("keeps a text the address does not hold, such as a leading space", () => {
    const field = setup();

    // A query of spaces is dropped from the address, which stays empty.
    field.type(" ");
    field.land("");
    expect(field.value()).toBe(" ");

    field.type(" r");
    field.land(" r");
    expect(field.value()).toBe(" r");
  });

  it("follows the address again once it has caught up", () => {
    const field = setup();

    field.type("redis");
    field.land("redis");
    // Back, forward or a link: nothing was typed since.
    field.land("kafka");
    expect(field.value()).toBe("kafka");

    // Back to a value the earlier draft started from: the draft is over.
    field.land("");
    expect(field.value()).toBe("");
  });

  it("gives way to an address the draft never wrote", () => {
    const field = setup();

    field.type("re");
    field.land("kafka");
    expect(field.value()).toBe("kafka");

    // Typing starts again from what the address shows.
    field.type("kafka-");
    field.land("kafka");
    expect(field.value()).toBe("kafka-");
  });

  it("drops what was typed when the filters are reset", () => {
    const field = setup();

    field.type("r");
    field.land("r");
    field.type("re");
    // Reset before the last key has reached the address.
    field.clear();
    field.land("");
    expect(field.value()).toBe("");
  });
});
