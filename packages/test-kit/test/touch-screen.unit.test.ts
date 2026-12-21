import { afterEach, describe, expect, it, vi } from "vitest";

import { stubPointer } from "../src/touch-screen.ts";

afterEach(() => vi.unstubAllGlobals());

const asks = (query: string): boolean => window.matchMedia(query).matches;

describe("the pointer stub", () => {
  it("says a finger is the main pointer only when asked to", () => {
    stubPointer(true);
    expect(asks("(pointer: coarse)")).toBe(true);
    stubPointer(false);
    expect(asks("(pointer: coarse)")).toBe(false);
  });

  it("answers no other question", () => {
    stubPointer(true);
    expect(asks("(prefers-reduced-motion: reduce)")).toBe(false);
  });
});
