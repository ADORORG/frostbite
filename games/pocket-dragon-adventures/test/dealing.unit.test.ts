// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  type Scene,
  type Texture,
} from "three";

import { drawCard, faceOf } from "../src/card/faces.ts";
import { cardFor } from "../src/card/facts.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { cardWords } from "../src/script/cards.ts";
import { createCloseUp } from "../src/view/close-up/close-up.ts";
import type { Stage } from "../src/view/stage.ts";
import { byId } from "./support/dom.ts";
import { won } from "./support/second-states.ts";
import {
  openPage,
  press,
  settle,
  setUp,
  shutPage,
  start,
} from "./support/winnings.ts";

// Every card a player wins comes up before them as it is won, to be looked at, shared or saved there and then: this is what went wrong once
// (only the great ones did, and only the first time), so each way one could be missed is here.
beforeEach(openPage);
afterEach(shutPage);
const end: PlayState = { ...won(), tick: 9_000, world: 9_000 };

describe("a card just won", () => {
  // The frames that go by, a twentieth of a second at a time.
  const film = (winnings: ReturnType<typeof setUp>["winnings"]) => {
    let time = 0;
    return async (
      ms: number,
      state: PlayState,
      playing = true,
      resting = false,
    ) => {
      for (const until = time + ms; time < until;) {
        time += 50;
        winnings.examiner.frame(state, time, playing, resting);
        await settle();
      }
      return winnings.examiner.opened() ? byId("examine-name").textContent : "";
    };
  };

  it("comes up by itself, once its medal has flown, with Share and Save beside it", async () => {
    const { badges, winnings } = setUp();
    badges.earn.mockImplementation(() => {
      const medal = document.createElement("div");
      medal.className = "badge-reveal";
      document.body.append(medal);
    });
    const go = film(winnings);
    await go(100, start);
    winnings.medals.earn("first-shard");
    winnings.medals.show(start, false);
    expect(await go(3_000, start)).toBe("");
    expect(await go(600, start)).toBe("First shard");
    expect(byId("examine-kind").textContent).toBe(cardWords.fresh);
    expect(byId("examine-share").hidden).toBe(false);
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    // Not for a thumb that was already on its way.
    byId("examine-save").click();
    byId("examine-stash").click();
    press("KeyE");
    expect(await go(900, start)).toBe("First shard");
    byId("examine-save").click();
    await settle();
    expect(byId("album").hidden).toBe(false);
    byId("album-close").click();
    click.mockRestore();
  });

  it("comes up for one won before, in another run, and for one won as the run ended", async () => {
    const { ids, winnings } = setUp({ ...start, ended: true });
    const kept = cardFor("first-shard", start, {
      dragon: "ice",
      outfit: "street",
    });
    if (kept === null) throw new Error("no card");
    winnings.cards.adopt([kept]);
    const go = film(winnings);
    winnings.medals.earn("first-shard");
    const over = { ...start, ended: true, tick: 200 };
    winnings.finished(over);
    expect(ids()).toEqual(["first-shard"]);
    expect(await go(300, over, false, false)).toBe("");
    expect(await go(300, over, false, true)).toBe("First shard");
    // And at the carousel, if the player has gone there.
    expect(await go(300, startRun(1), false, true)).toBe("First shard");
  });

  it("comes one after another when there are several, or all of them are put by at once", async () => {
    const { winnings } = setUp(end);
    winnings.finished(end);
    const go = film(winnings);
    const on = { ...start, tick: 9_100 };
    expect(await go(1_200, on)).toBe("I stopped the rocket!");
    expect(byId("examine-stash").textContent).toBe(
      `${cardWords.following} (4)`,
    );
    expect(byId("examine-done").hidden).toBe(false);
    byId("examine-stash").click();
    expect(await go(1_600, on)).toBe("I beat Defu!");
    // Space hops: it does not put down what has only just come up.
    press("Space");
    expect(await go(1_000, on)).toBe("I beat Defu!");
    byId("examine-done").click();
    expect(await go(2_000, on)).toBe("");
  });

  it("waits for a hop to land, for the fall and the road, and stays away if it is told to", async () => {
    const { keeping, winnings } = setUp();
    const go = film(winnings);
    winnings.cards.win("swift", start);
    const hopping = { ...start, airborne: 5 };
    expect(await go(1_000, hopping)).toBe("");
    expect(await go(2_000, hopping)).toBe("Swift");
    const box = byId<HTMLInputElement>("examine-auto");
    expect(box.checked).toBe(true);
    await go(1_000, start);
    winnings.cards.win("hopper", start);
    expect(byId("examine-done").hidden).toBe(false);
    box.click();
    expect(keeping.cardsUp()).toBe(false);
    expect(byId("examine-done").hidden).toBe(true);
    press("Enter");
    expect(await go(1_000, start)).toBe("");
    winnings.cards.win("untouched", start);
    expect(await go(1_000, start)).toBe("");
    keeping.showCards(true);
    winnings.cards.win("blade-roll", start);
    expect(await go(1_000, { ...start, phase: "escape" })).toBe("");
    expect(await go(1_000, { ...start, phase: "chase" })).toBe("");
    expect(await go(400, start)).toBe("Blade roll");
    press("Escape");
    expect(await go(1_000, start)).toBe("Blade roll");
    press("Escape");
    expect(await go(1_000, start)).toBe("");
  });

  it("is not another player's: one still waiting when the player changes is dropped", async () => {
    const { winnings } = setUp();
    const go = film(winnings);
    winnings.cards.win("swift", start);
    winnings.cards.adopt([]);
    expect(await go(1_000, start)).toBe("");
    winnings.cards.win("swift", start);
    expect(await go(1_000, start)).toBe("Swift");
  });

  it("is not held up where it cannot be drawn", async () => {
    const { winnings } = setUp();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    winnings.cards.win("swift", start);
    winnings.cards.win("hopper", start);
    expect(await film(winnings)(2_000, start)).toBe("");
  });

  it("is printed afresh when it is won again, and let go of when another is held up", async () => {
    const stage = {
      camera: new PerspectiveCamera(52, 16 / 9),
      render: vi.fn<(shown: { scene: Scene }) => void>(),
      renderer: { toneMappingExposure: 1 },
    };
    const close = createCloseUp(stage as unknown as Stage, null);
    // Prints a card and holds it up: the pictures on it.
    const print = async (id: "hopper" | "swift"): Promise<Texture[]> => {
      const card = cardFor(id, start, { dragon: "ice", outfit: "street" });
      if (card === null) throw new Error("no card");
      drawCard(card, id, null, [1, 2]);
      const held = { near: 1, over: 0, round: 0, since: 3, stashed: 0 };
      close.show({ ...held, find: faceOf(id) }, 1);
      await settle();
      close.show({ ...held, find: faceOf(id) }, 2);
      const maps: Texture[] = [];
      stage.render.mock.lastCall?.[0].scene.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        const { material }: { material: unknown } = part;
        if (material instanceof MeshStandardMaterial && material.map !== null)
          maps.push(material.map);
      });
      return maps;
    };
    const [first] = await print("swift");
    if (first === undefined) throw new Error("nothing is printed on it");
    const gone = vi.fn();
    first.addEventListener("dispose", gone);
    const [again] = await print("swift");
    expect(again).not.toBe(first);
    expect(gone).toHaveBeenCalledOnce();
    again?.addEventListener("dispose", gone);
    expect(await print("hopper")).toHaveLength(2);
    expect(gone).toHaveBeenCalledTimes(2);
  });
});
