import { afterEach, describe, expect, it } from "vitest";

import {
  closeGame,
  fastFrames,
  play,
  settle,
  whileRunning,
} from "./support/page.ts";

afterEach(closeGame);

const saved = (
  hills: number,
  plasma: number,
  sound: { effects: boolean; music: boolean; volume: number },
) => ({
  best: { castle: 0, hills, quest: 0, woods: 0 },
  fame: [],
  plasma,
  sound,
  unlocked: 2,
  won: false,
});

describe("Pocket Dragon's saved progress and a change of player", () => {
  const start = async () => {
    const game = await play(
      saved(7, 1234, { effects: false, music: true, volume: 0.2 }),
    );
    await settle();
    const music = () =>
      game.window.document.querySelector<HTMLElement>('[data-sound="music"]');
    return { ...game, music };
  };

  it("shows the new player's sound and saves their progress, not the last player's", async () => {
    const game = await start();
    expect(game.music()?.textContent).toBe("Music on");
    game.stored.progress = saved(2, 50, {
      effects: true,
      music: false,
      volume: 0.5,
    });
    game.changePlayer();
    await settle();
    expect(game.music()?.textContent).toBe("Music off");
    game.music()?.dispatchEvent(new game.window.MouseEvent("click"));
    await settle();
    expect(game.stored.progress).toMatchObject({
      best: { hills: 2 },
      plasma: 50,
      sound: { effects: true, music: true, volume: 0.5 },
    });
  });

  it("starts fresh for a player with nothing saved, never keeping the last player's bests", async () => {
    const game = await start();
    game.stored.progress = null;
    game.changePlayer();
    await settle();
    game.music()?.dispatchEvent(new game.window.MouseEvent("click"));
    await settle();
    expect(game.stored.progress).toMatchObject({
      best: { hills: 0 },
      plasma: 0,
    });
  });

  it("locks what the new player has not reached, and leaves the level the last one had chosen", async () => {
    const game = await play({
      ...saved(7, 1234, { effects: false, music: true, volume: 0.2 }),
      unlocked: 3,
      won: true,
    });
    await settle();
    const chapter = (id: string) =>
      game.window.document.querySelector<HTMLButtonElement>(
        `[data-chapter="${id}"]`,
      );
    chapter("castle")?.click();
    expect(chapter("castle")?.getAttribute("aria-pressed")).toBe("true");
    expect(game.byId("nursery")?.hidden).toBe(false);
    game.stored.progress = null;
    game.changePlayer();
    await settle();
    expect(chapter("castle")?.disabled).toBe(true);
    expect(chapter("castle")?.getAttribute("aria-pressed")).toBe("false");
    expect(chapter("quest")?.getAttribute("aria-pressed")).toBe("true");
    expect(game.byId("nursery")?.hidden).toBe(true);
  });

  it("stops offering the card of the last player's run", async () => {
    const game = await start();
    const fresh = () => game.byId("share")?.classList.contains("fresh");
    fastFrames(game);
    game.click("start");
    await settle();
    await whileRunning(game, 100);
    await settle();
    expect(fresh()).toBe(true);
    game.changePlayer();
    await settle();
    expect(fresh()).toBe(false);
  });
});
