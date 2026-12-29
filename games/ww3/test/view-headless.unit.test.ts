import { PerspectiveCamera, Scene } from "three";
import { describe, expect, it } from "vitest";

import { idOf } from "../src/rules/fighters.ts";
import { createMatch } from "../src/rules/match/create.ts";
import { stepMatch } from "../src/rules/match/tick.ts";
import { event, matchKind, news, stip } from "../src/rules/match/types.ts";
import { qualityAt } from "../src/view/quality.ts";
import { createShow } from "../src/view/show.ts";

// The show where there is no document at all (node): nothing can be painted onto a canvas, so every screen, tape, sign, mat and emblem
// is drawn without its picture, and the show still builds, plays a match and lands its moments.

describe("the show without a document", () => {
  it("builds every set and plays a match with nothing painted", () => {
    expect(typeof document).toBe("undefined");
    const show = createShow(new Scene(), new PerspectiveCamera(), qualityAt(1));
    const fighter = idOf("sia-stables");
    show.set({
      bling: 2,
      fighter,
      hover: 3,
      kind: "gate",
      opened: -1,
      started: 0,
    });
    show.frame(0.1, 0.1, 0);
    show.set({ bling: 2, fighter, home: 1, kind: "town" });
    show.frame(0.1, 0.2, 0);
    show.set({ bling: 2, fighter, kind: "store", store: 3 });
    show.frame(0.1, 0.3, 0);
    show.set({ bling: 2, fighter, kind: "home", tier: 2 });
    show.frame(0.1, 0.4, 0);
    show.set({ belts: 1, bling: 2, fighter, kind: "entrance", started: 0.5 });
    show.frame(0.1, 0.6, 0);
    let match = createMatch(
      {
        entrants: [
          { cpu: true, fighter, level: 1, team: 0 },
          { cpu: true, fighter: idOf("brotha-bynance"), level: 1, team: 1 },
        ],
        kind: matchKind.singles,
        stip: stip.none,
      },
      44,
    );
    for (let tick = 0; tick < 40; tick += 1) {
      match = stepMatch(match);
      show.set({ blings: [1, 2], dances: [0, 1], kind: "match", match });
      show.land([event.news * 16 + news.crash, event.finisher * 16], match);
      show.frame(1 / 30, 1 + tick / 30, 0.5);
    }
    expect(show.flash()[0]).toBeGreaterThan(0);
  }, 60_000);
});
