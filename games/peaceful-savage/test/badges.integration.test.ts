import { afterEach, describe, expect, it, vi } from "vitest";

import { byId, closeGame, connected, play } from "./support/page.ts";

afterEach(closeGame);

const held = (...ids: string[]) =>
  Object.fromEntries(
    ids.map((id) => [
      id,
      {
        count: 1,
        unlockedAt: "2026-01-01T00:00:00.000Z",
        verification: "self-reported" as const,
      },
    ]),
  );
const waited = { interval: 20, timeout: 4_000 };

describe("Peaceful Savage's badges on its page", () => {
  it("reveals a badge earned in a run small, clear of the picture", async () => {
    const { window } = await play();
    await connected(window);
    const click = (id: string) =>
      byId(window, id)?.dispatchEvent(new window.MouseEvent("click"));
    // The first press opens the choosing; two more turn to Mama Heerah, who starts beside the ancestor tree.
    for (let at = 0; at < 3; at += 1) click("next");
    expect(byId(window, "hero-name")?.textContent).toContain("Heerah");
    click("start");
    await vi.waitFor(
      () => expect(byId(window, "main")?.dataset.phase).toBe("running"),
      waited,
    );
    // A hand on the tree: the first milestone.
    window.dispatchEvent(
      new window.KeyboardEvent("keydown", { code: "KeyE", key: "e" }),
    );
    await vi.waitFor(() => {
      const reveal = window.document.querySelector(".badge-reveal");
      expect(reveal?.textContent).toContain("first-touch");
      expect(reveal?.classList.contains("badge-small")).toBe(true);
    }, waited);
  });

  it("counts the new player's badges when the platform says the player changed", async () => {
    let records = held("sparky", "jackets");
    const game = await play(undefined, { milestones: async () => records });
    await connected(game.window);
    const count = () =>
      game.window.document.querySelector(".badge-count")?.textContent;
    expect(count()).toBe("2");
    records = held("pancakes");
    game.changePlayer();
    await vi.waitFor(() => expect(count()).toBe("1"), waited);
  });
});
