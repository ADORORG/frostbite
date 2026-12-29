import { describe, expect, it } from "vitest";

import { idOf } from "../src/rules/fighters.ts";
import { kindNames } from "../src/rules/kinds.ts";
import { createMatch } from "../src/rules/match/create.ts";
import { climbOf, matchKind, mode, stip } from "../src/rules/match/types.ts";
import { shownOf } from "../src/view/acts.ts";
import { poses } from "../src/view/body/poses.ts";
import { danceAt, dancePoses } from "../src/view/dances.ts";

// What each wrestler looks like doing what the rules say: every mode with every move there is, at the start, middle and end of its
// timer, from each kind of climb. Every pose named is one the bodies know, and every place is a real number.

describe("the acts", () => {
  it("turn every mode and move into a pose the bodies know, at every point of the timer", () => {
    const match = createMatch(
      {
        entrants: [
          { cpu: false, fighter: idOf("freddy-frost"), level: 0, team: 0 },
          { cpu: true, fighter: idOf("brotha-bynance"), level: 0, team: 1 },
        ],
        kind: matchKind.singles,
        stip: stip.ladder,
      },
      5,
    );
    const [self, other] = match.wrestlers;
    if (self === undefined || other === undefined)
      throw new Error("no wrestlers");
    const seen = new Set<string>();
    for (const state of Object.values(mode))
      for (let move = -1; move < kindNames.length; move += 1)
        for (const timer of [0, 12, 40])
          for (const climbing of Object.values(climbOf)) {
            self.mode = state;
            self.move = move;
            self.dive = Math.max(0, move);
            self.timer = timer;
            self.climbing = climbing;
            self.escape = timer % 2;
            self.other = move % 3 === 0 ? -1 : 1;
            other.move = move;
            const shown = shownOf(match, 0, 0.5, move + 2, move + 1);
            for (const pose of [shown.act.pose, shown.act.next])
              if (pose !== undefined) {
                expect(poses.has(pose)).toBe(true);
                seen.add(pose);
              }
            expect(Number.isFinite(shown.x + shown.z + shown.lift)).toBe(true);
          }
    expect(seen.size).toBeGreaterThan(30);
    expect(shownOf(match, 9, 0, 0).act.pose).toBe("stand");
  });

  it("dance every dance on the beat, each with poses the bodies know", () => {
    for (const pose of dancePoses.flat()) expect(poses.has(pose)).toBe(true);
    for (let dance = 0; dance < 69; dance += 1)
      for (const seconds of [0, 0.3, 1.7, 5]) {
        const step = danceAt(dance, seconds);
        expect(poses.has(step.act.pose)).toBe(true);
        expect(Number.isFinite(step.turn)).toBe(true);
      }
  });
});
