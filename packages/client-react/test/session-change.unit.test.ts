import { describe, expect, it, vi } from "vitest";

import {
  announceSessionChange,
  onSessionChange,
} from "../src/session-change.ts";

describe("session change", () => {
  it("reaches every listener, each time it is announced", () => {
    const first = vi.fn();
    const second = vi.fn();
    const stopFirst = onSessionChange(first);
    const stopSecond = onSessionChange(second);
    announceSessionChange();
    announceSessionChange();
    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(2);
    stopFirst();
    stopSecond();
  });

  it("stops reaching a listener that has stopped, and only that one", () => {
    const stopped = vi.fn();
    const kept = vi.fn();
    onSessionChange(stopped)();
    const stopKept = onSessionChange(kept);
    announceSessionChange();
    expect(stopped).not.toHaveBeenCalled();
    expect(kept).toHaveBeenCalledTimes(1);
    stopKept();
  });

  it("does nothing when nobody listens", () => {
    expect(() => announceSessionChange()).not.toThrow();
  });
});
