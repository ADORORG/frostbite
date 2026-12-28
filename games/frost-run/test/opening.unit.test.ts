// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { words } from "../src/words.ts";
import { click, loadPage } from "./support/dom.ts";
import { fakeMoment } from "./support/view.ts";

beforeEach(() => {
  vi.resetModules();
  loadPage();
});

describe("how the page opens", () => {
  it("joins its buttons to what they do, and makes the flat screen where there is no other", async () => {
    const { keepCompany, openView, wirePage } =
      await import("../src/opening.ts");
    const { page } = await import("../src/page.ts");
    const [begin, pause] = [vi.fn(), vi.fn()];
    wirePage(begin, pause);
    page.start.disabled = page.pause.disabled = false;
    click(page.start);
    click(page.pause);
    expect(begin).toHaveBeenCalledOnce();
    expect(pause).toHaveBeenCalledOnce();
    const watched = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe = watched;
      },
    );
    const view = await openView(fakeMoment(), false);
    expect(view.depth).toBe(false);
    expect(view.portrait(0)).toBeNull();
    expect(view.where(0, 0, 0)).toBeNull();
    expect(watched).toHaveBeenCalledWith(page.stage);
    expect(page.note.textContent).toBe(words.flat);
    vi.unstubAllGlobals();
    const { deal } = keepCompany(
      vi.fn(),
      () => null,
      () => "keys",
      false,
    );
    expect(deal.waiting()).toBe(0);
  });

  it("shows where it is: a run going, a run paused, a hero to be chosen; and which panel is up", async () => {
    const { deviceOf, page, panelUp, showPaused, showRunning, showSelect } =
      await import("../src/page.ts");
    showRunning(true);
    expect(page.main.classList).toContain("running");
    expect(page.start.hidden).toBe(true);
    showPaused(true);
    expect(page.stage.classList).toContain("paused");
    expect(page.note.textContent).not.toBe("");
    showPaused(false);
    expect(page.note.textContent).toBe("");
    showSelect();
    expect(page.start.textContent).toBe(words.startRun);
    expect(panelUp()).toBeNull();
    page.result.hidden = false;
    expect(panelUp()).toBe(page.result);
    page.deal.hidden = false;
    expect(panelUp()).toBe(page.deal);
    expect(deviceOf(false)).toBe("computer");
    vi.stubGlobal("screen", { height: 844, width: 390 });
    expect(deviceOf(true)).toBe("phone");
    vi.stubGlobal("screen", { height: 1024, width: 768 });
    expect(deviceOf(true)).toBe("tablet");
    vi.unstubAllGlobals();
  });
});
