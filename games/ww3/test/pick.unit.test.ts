import { describe, expect, it } from "vitest";

import { pick } from "../src/world/pick.ts";

// The checked list accessor the town's map and view lean on: the item when it is there, a loud error when an index is wrong.
describe("pick", () => {
  it("gives the item at an index, and throws for an index past the end", () => {
    expect(pick(["a", "b"], 1)).toBe("b");
    expect(() => pick(["a"], 3)).toThrow(RangeError);
  });
});
