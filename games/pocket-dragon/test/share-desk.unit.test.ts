// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const panel = vi.hoisted(() => ({
  close: vi.fn(),
  isOpen: vi.fn(() => false),
  open: vi.fn(),
  openNursery: vi.fn(),
  update: vi.fn(),
  // What the desk asked the panel to do when it closes.
  closed: () => undefined as void,
}));
vi.mock("../src/page/card-panel.ts", () => ({
  createCardPanel: (closed: () => void) => {
    panel.closed = closed;
    return panel;
  },
}));

const { createShareDesk } = await import("../src/page/share-desk.ts");

type Options = Parameters<typeof createShareDesk>[0];
// Stand-ins: the desk only hands a run, a visit and the facts on to the (mocked) card panel, so only what is read here is given.
const lastRun = { score: 40 } as Parameters<
  ReturnType<typeof createShareDesk>["played"]
>[0];
const visit = { nursery: () => "a visit" } as unknown as Parameters<
  ReturnType<typeof createShareDesk>["visited"]
>[0];

function setup(busy = false) {
  const button = document.createElement("button");
  const facts = vi.fn((last) => ({ last }) as never);
  const options: Options = {
    busy: () => busy,
    button,
    facts,
    learn: async () => undefined,
  };
  return { button, desk: createShareDesk(options), facts };
}

beforeEach(() => vi.clearAllMocks());

describe("what there is to share", () => {
  it("offers the card of the run just played, drawn again once the badges are known", async () => {
    const { button, desk } = setup();
    desk.played(lastRun);
    expect(button.classList.contains("fresh")).toBe(true);
    button.click();
    expect(button.classList.contains("fresh")).toBe(false);
    expect(panel.open).toHaveBeenCalledWith({ last: lastRun });
    await vi.waitFor(() =>
      expect(panel.update).toHaveBeenCalledWith({ last: lastRun }),
    );
  });

  it("offers a Sky Nursery visit's own cards after one", () => {
    const { button, desk } = setup();
    desk.visited(visit);
    button.click();
    expect(panel.openNursery).toHaveBeenCalledWith("a visit");
    expect(panel.open).not.toHaveBeenCalled();
  });

  it("says whether the card is open, so no run starts under it", () => {
    const { desk } = setup();
    expect(desk.isOpen()).toBe(false);
    panel.isOpen.mockReturnValueOnce(true);
    expect(desk.isOpen()).toBe(true);
  });

  it("puts the player back on the Share button when the card closes", () => {
    const { button } = setup();
    document.body.append(button);
    panel.closed();
    expect(document.activeElement).toBe(button);
    button.remove();
  });

  it("opens nothing while a run goes", () => {
    const { button } = setup(true);
    button.click();
    expect(panel.open).not.toHaveBeenCalled();
  });

  it("leaves nothing of the last player's once they are gone", () => {
    const { button, desk } = setup();
    desk.played(lastRun);
    desk.visited(visit);
    desk.forget();
    expect(panel.close).toHaveBeenCalled();
    expect(button.classList.contains("fresh")).toBe(false);
    button.click();
    expect(panel.openNursery).not.toHaveBeenCalled();
    expect(panel.open).toHaveBeenCalledWith({ last: null });
  });
});
