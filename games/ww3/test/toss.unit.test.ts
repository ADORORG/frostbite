import { describe, expect, it } from "vitest";

import { centres } from "../src/rules/arena.ts";
import { idOf } from "../src/rules/fighters.ts";
import { kindIndex } from "../src/rules/kinds.ts";
import { createMatch } from "../src/rules/match/create.ts";
import {
  beginToss,
  canLift,
  finisherLength,
  finishTieUp,
  reverseTieUp,
  startFinisher,
  tossEnds,
  tossImpact,
  tossLands,
} from "../src/rules/match/toss.ts";
import {
  event,
  matchKind,
  mode,
  stip,
  type MatchState,
} from "../src/rules/match/types.ts";

// Throws from the tie-up, by the player's stick: toward the rival for their signature throw, away for a whip into the ropes, any
// other way (or none) for a suplex, and a reversal into an arm drag when the rival is too heavy to lift. And the finisher, which a
// technician of the computer's may counter.

const tied = (): MatchState => {
  const match = createMatch(
    {
      entrants: [
        { cpu: false, fighter: idOf("freddy-frost"), level: 0, team: 0 },
        { cpu: true, fighter: idOf("brotha-bynance"), level: 5, team: 1 },
      ],
      kind: matchKind.singles,
      stip: stip.none,
    },
    17,
  );
  const [you, rival] = match.wrestlers;
  if (you === undefined || rival === undefined) throw new Error("no wrestlers");
  const [cx, cz] = centres[0] ?? [0, 0];
  you.x = cx;
  you.z = cz;
  rival.x = cx + 600;
  rival.z = cz;
  you.mode = mode.tieLead;
  you.other = 1;
  rival.mode = mode.tieHeld;
  rival.other = 0;
  return match;
};
const kinds = (match: MatchState): number[] =>
  match.events.map((code) => Math.floor(code / 16));

describe("the throws", () => {
  it("throw the signature toward the rival, whip away, and suplex with no push", () => {
    const toward = tied();
    const you = toward.wrestlers[0];
    if (you === undefined) throw new Error("no wrestler");
    you.stick = 0;
    finishTieUp(toward, 0);
    expect(you.mode).toBe(mode.toss);
    expect(you.move).toBe(you.toss);

    const away = tied();
    const awayYou = away.wrestlers[0];
    if (awayYou === undefined) throw new Error("no wrestler");
    awayYou.stick = 4;
    finishTieUp(away, 0);
    expect(away.wrestlers[1]?.mode).toBe(mode.whipped);
    expect(kinds(away)).toContain(event.whip);

    const none = tied();
    const noneYou = none.wrestlers[0];
    if (noneYou === undefined) throw new Error("no wrestler");
    noneYou.stick = 8;
    noneYou.pow = 12;
    finishTieUp(none, 0);
    expect(noneYou.move).toBe(kindIndex("suplex"));
  });

  it("are reversed into an arm drag when the rival is too heavy, and by the held one's own reversal", () => {
    const heavy = tied();
    const [you, rival] = heavy.wrestlers;
    if (you === undefined || rival === undefined)
      throw new Error("no wrestlers");
    rival.weight = 3;
    you.weight = 0;
    you.pow = 3;
    expect(canLift(you, rival)).toBe(false);
    you.stick = 8;
    finishTieUp(heavy, 0);
    expect(rival.mode).toBe(mode.toss);
    expect(kinds(heavy)).toContain(event.reversal);
    const held = tied();
    reverseTieUp(held, 1);
    expect(held.wrestlers[1]?.move).toBe(kindIndex("armdrag"));
    reverseTieUp(held, 0);
    finishTieUp(held, 7);
  });

  it("land in front, or behind for those that go over the top, and the thrower is free after", () => {
    const match = tied();
    const [you, rival] = match.wrestlers;
    if (you === undefined || rival === undefined)
      throw new Error("no wrestlers");
    beginToss(match, 0, 1, kindIndex("suplex"));
    const health = rival.health;
    expect(tossImpact(you)).toBeGreaterThan(0);
    tossLands(match, 0);
    expect(rival.health).toBeLessThan(health);
    let held = false;
    tossEnds(match, 0, () => {
      held = true;
    });
    expect(you.mode).toBe(mode.idle);
    expect(held).toBe(false);
    beginToss(match, 9, 1, 0);
    tossLands(match, 9);
    tossEnds(match, 9, () => undefined);
  });

  it("make a finisher longer, which a sharp computer technician may counter", () => {
    for (const name of ["suplex", "jab", "crab", "elbowdrop"] as const)
      expect(finisherLength(kindIndex(name))).toBeGreaterThan(20);
    let countered = 0;
    for (let seed = 0; seed < 60; seed += 1) {
      const match = tied();
      match.rng = seed * 7_919 + 1;
      const [you, rival] = match.wrestlers;
      if (you === undefined || rival === undefined)
        throw new Error("no wrestlers");
      rival.tec = 9;
      startFinisher(match, 0, 1);
      if (rival.mode === mode.toss) countered += 1;
      else {
        expect(you.finishing).toBe(true);
        expect(tossImpact(you)).toBe(finisherLength(you.move) - 8);
      }
    }
    expect(countered).toBeGreaterThan(0);
    startFinisher(tied(), 0, 9);
  });

  it("let a finishing hold go straight into the hold", () => {
    const match = tied();
    const [you, rival] = match.wrestlers;
    if (you === undefined || rival === undefined)
      throw new Error("no wrestlers");
    beginToss(match, 0, 1, kindIndex("crab"));
    you.finishing = true;
    tossLands(match, 0);
    let held = false;
    tossEnds(match, 0, (_, holder, victim, finishing) => {
      held = holder === 0 && victim === 1 && finishing;
    });
    expect(held).toBe(true);
    expect(rival.mode).toBe(mode.down);
  });
});
