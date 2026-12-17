// @vitest-environment jsdom
import { announceSessionChange } from "@frostbite/client-react";
import { describe, expect, it, vi } from "vitest";

import { recheckOnSessionChange } from "../src/ui/recheck-on-session-change.ts";

describe("asking the account again when the header says the session changed", () => {
  it("asks once for each announcement", () => {
    const recheck = vi.fn(async () => undefined);
    const stop = recheckOnSessionChange({ recheck });
    expect(recheck).not.toHaveBeenCalled();
    announceSessionChange();
    announceSessionChange();
    expect(recheck).toHaveBeenCalledTimes(2);
    stop();
  });

  it("does not ask for an announcement made after listening stopped", () => {
    const recheck = vi.fn(async () => undefined);
    recheckOnSessionChange({ recheck })();
    announceSessionChange();
    expect(recheck).not.toHaveBeenCalled();
  });

  it("raises nothing when the account could not be asked", async () => {
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    const stop = recheckOnSessionChange({
      recheck: () => Promise.reject(new Error("offline")),
    });
    announceSessionChange();
    await new Promise((resolve) => setTimeout(resolve, 20));
    process.off("unhandledRejection", unhandled);
    expect(unhandled).not.toHaveBeenCalled();
    stop();
  });

  it("asks when the player returns to the tab, where another tab may have signed in or out, and not when they leave it", () => {
    const recheck = vi.fn(async () => undefined);
    const shown = vi.spyOn(document, "visibilityState", "get");
    const stop = recheckOnSessionChange({ recheck });
    shown.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(recheck).not.toHaveBeenCalled();
    shown.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(recheck).toHaveBeenCalledTimes(1);
    stop();
    document.dispatchEvent(new Event("visibilitychange"));
    expect(recheck).toHaveBeenCalledTimes(1);
    shown.mockRestore();
  });
});
