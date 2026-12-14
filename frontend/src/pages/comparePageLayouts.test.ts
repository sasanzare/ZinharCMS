import { describe, expect, it } from "vitest";
import type { JsonRecord, PageJson } from "../types/api";
import { comparePageLayouts, maxLayoutChanges } from "./comparePageLayouts";

function layout(props: JsonRecord): PageJson {
  return { layout: { id: "root", type: "root", props } };
}

describe("saved page layout comparison", () => {
  it("keeps both the beginning and end of long values in the UI preview input", () => {
    const value = `start-${"x".repeat(300)}-important-ending`;
    const { changes } = comparePageLayouts(layout({ value: "old" }), layout({ value }));
    expect(changes[0].after).toBe(value);
  });

  it("compares nested keys independent of object insertion order", () => {
    expect(comparePageLayouts(layout({ a: 1, b: { c: false, d: null } }), layout({ b: { d: null, c: false }, a: 1 })))
      .toEqual({ changes: [], truncated: false });
  });

  it("represents absent, null, empty, added and removed fields unambiguously", () => {
    const { changes } = comparePageLayouts(layout({ "a~/b": "", b: null, c: {} }), layout({ b: "", c: [], d: null }));
    expect(changes).toEqual([
      { path: "/layout/props/a~0~1b", before: "", after: undefined },
      { path: "/layout/props/b", before: null, after: "" },
      { path: "/layout/props/c", before: {}, after: [] },
      { path: "/layout/props/d", before: undefined, after: null },
    ]);
  });

  it("preserves ordering and includes properties whose names also exist on Object", () => {
    const { changes } = comparePageLayouts(layout({ items: [1, 2] }), layout({ items: [2, 1, 3], constructor: 4 }));
    expect(changes).toEqual([
      { path: "/layout/props/constructor", before: undefined, after: 4 },
      { path: "/layout/props/items/0", before: 1, after: 2 },
      { path: "/layout/props/items/1", before: 2, after: 1 },
      { path: "/layout/props/items/2", before: undefined, after: 3 },
    ]);
  });

  it("reports truncation only when there are additional differences", () => {
    for (const count of [maxLayoutChanges, maxLayoutChanges + 1]) {
      const result = comparePageLayouts(layout({ rows: [] }), layout({ rows: Array(count).fill(true) }));
      expect(result.changes).toHaveLength(maxLayoutChanges);
      expect(result.truncated).toBe(count > maxLayoutChanges);
    }
  });
});
