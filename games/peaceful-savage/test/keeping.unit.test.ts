// @vitest-environment jsdom
import { createPause } from "@frostbite/game-sdk/pause";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createKeeping, keptIn } from "../src/page/keeping.ts";
import { loadPage } from "./support/dom.ts";

beforeEach(loadPage);

describe("the player's own choice about cards", () => {
  it("is kept with their best and their sound, and only once they have said no", () => {
    const save = vi.fn(() => Promise.resolve());
    const keeping = createKeeping(
      { progress: { load: () => Promise.resolve(null), save } },
      createPause(),
    );
    expect(keeping.cardsUp()).toBe(true);
    expect(keeping.finish(40)).toBe(true);
    expect(save).toHaveBeenLastCalledWith(
      expect.not.objectContaining({ cardsUp: expect.anything() }),
    );
    keeping.showCards(false);
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({ best: 40, cardsUp: false }),
    );
    // Another player's is their own.
    keeping.adopt(keptIn({ best: 90 }));
    expect([keeping.best(), keeping.cardsUp()]).toEqual([90, true]);
    expect(keeping.finish(50)).toBe(false);
    keeping.adopt(keptIn({ best: 7, cardsUp: false }));
    expect([keeping.best(), keeping.cardsUp()]).toEqual([7, false]);
    for (const odd of [null, 4, "no", { cardsUp: "false" }])
      expect(keptIn(odd).cardsUp).toBe(true);
  });
});
