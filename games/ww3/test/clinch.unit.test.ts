import { describe, expect, it } from "vitest";

import { centres } from "../src/rules/arena.ts";
import {
  grappleButton,
  specialButton,
  strikeButton,
  tieUpTicks,
} from "../src/rules/constants.ts";
import { idOf } from "../src/rules/fighters.ts";
import { kindIndex, type KindName } from "../src/rules/kinds.ts";
import {
  clinchDamage,
  clinchStrikes,
  holdFor,
  throwFor,
  whipped,
} from "../src/rules/match/clinch.ts";
import { createMatch } from "../src/rules/match/create.ts";
import { stepMatch, withButton, withStick } from "../src/rules/match/tick.ts";
import {
  event,
  matchKind,
  mode,
  stip,
  type MatchState,
  type Wrestler,
} from "../src/rules/match/types.ts";

// Grappling by direction: every push from the tie-up is its own throw (and a powerhouse's or a quick wrestler's bigger one), every
// push on the mat its own hold, knees in the clinch, a throw the moment Grapple is pressed, and the finisher from the clinch.

const tied = (): MatchState => {
  const match = createMatch(
    {
      entrants: [
        { cpu: false, fighter: idOf("freddy-frost"), level: 0, team: 0 },
        { cpu: true, fighter: idOf("brotha-bynance"), level: 0, team: 1 },
      ],
      kind: matchKind.singles,
      stip: stip.none,
    },
    23,
  );
  const [you, rival] = pair(match);
  const [cx, cz] = centres[0] ?? [0, 0];
  you.x = cx;
  you.z = cz;
  rival.x = cx + 600;
  rival.z = cz;
  return match;
};
function pair(match: MatchState): [Wrestler, Wrestler] {
  const [you, rival] = match.wrestlers;
  if (you === undefined || rival === undefined) throw new Error("no wrestlers");
  return [you, rival];
}
const kinds = (match: MatchState): number[] =>
  match.events.map((code) => Math.floor(code / 16));
// Into a tie-up the way a player gets there: Grapple next to a standing rival who will not reverse.
const clinched = (): MatchState => {
  let match = tied();
  match = withButton(match, 0, grappleButton);
  const [you, rival] = pair(match);
  rival.willReverse = false;
  expect(you.mode).toBe(mode.tieLead);
  return match;
};

describe("throws from the tie-up", () => {
  it("are a different throw for each push, relative to where the rival stands", () => {
    const match = tied();
    const [you, rival] = pair(match);
    you.pow = 4;
    you.spd = 4;
    const want: readonly (KindName | "signature" | "whip")[] = [
      "signature",
      "ddt",
      "armdrag",
      "backbreaker",
      "whip",
      "belly",
      "slam",
      "neckbreaker",
    ];
    want.forEach((name, stick) => {
      const kind = throwFor(you, rival, stick);
      if (name === "signature") expect(kind).toBe(you.toss);
      else if (name === "whip") expect(kind).toBe(whipped);
      else expect(kind).toBe(kindIndex(name));
    });
    expect(throwFor(you, rival, 8)).toBe(kindIndex("suplex"));
    rival.x = you.x;
    rival.z = you.z - 600;
    expect(throwFor(you, rival, 2)).toBe(you.toss);
  });

  it("are bigger for a powerhouse and quicker for a speedster", () => {
    const match = tied();
    const [you, rival] = pair(match);
    you.pow = 10;
    you.spd = 10;
    expect(throwFor(you, rival, 6)).toBe(kindIndex("powerbomb"));
    expect(throwFor(you, rival, 3)).toBe(kindIndex("spinebuster"));
    expect(throwFor(you, rival, 2)).toBe(kindIndex("rana"));
    expect(throwFor(you, rival, 7)).toBe(kindIndex("cutter"));
  });

  it("go the moment Grapple is pressed, once the reversal window has passed", () => {
    let match = clinched();
    match = withStick(match, 0, 1);
    match = withButton(match, 0, grappleButton);
    let ticks = 0;
    while (pair(match)[0].mode === mode.tieLead && ticks < tieUpTicks) {
      match = stepMatch(match);
      ticks += 1;
    }
    expect(ticks).toBeLessThan(tieUpTicks - 2);
    expect(pair(match)[0].move).toBe(kindIndex("ddt"));
  });
});

describe("the clinch", () => {
  it("lets the leader knee the rival a few times, building momentum", () => {
    let match = clinched();
    const health = pair(match)[1].health;
    match = withButton(match, 0, strikeButton);
    expect(kinds(match)).toContain(event.hit);
    for (let knee = 0; knee < clinchStrikes + 2; knee += 1)
      match = withButton(match, 0, strikeButton);
    const [you, rival] = pair(match);
    expect(you.clinch).toBe(clinchStrikes);
    expect(rival.health).toBeLessThanOrEqual(health - clinchDamage);
    expect(you.momentum).toBeGreaterThan(0);
  });

  it("goes to the finisher on Special with full momentum, and does nothing without it", () => {
    let match = clinched();
    match = withButton(match, 0, specialButton);
    expect(pair(match)[0].mode).toBe(mode.tieLead);
    pair(match)[0].momentum = 1_000;
    match = withButton(match, 0, specialButton);
    expect(pair(match)[0].finishing).toBe(true);
  });
});

describe("holds on the mat", () => {
  it("are the wrestler's own with no push, and by direction otherwise", () => {
    const [you] = pair(tied());
    expect(holdFor(you, 8)).toBe(you.hold);
    expect([0, 1, 2, 3].map((stick) => holdFor(you, stick))).toEqual(
      (["armbar", "sleeper", "crab", "clutch"] as const).map((name) =>
        kindIndex(name),
      ),
    );
    expect(holdFor(you, 6)).toBe(kindIndex("crab"));
  });

  it("are locked by Special next to a downed rival, the one the stick picks", () => {
    let match = tied();
    const [, rival] = pair(match);
    rival.mode = mode.down;
    rival.timer = 60;
    match = withStick(match, 0, 2);
    match = withButton(match, 0, specialButton);
    expect(pair(match)[0].mode).toBe(mode.holding);
    expect(pair(match)[0].move).toBe(kindIndex("crab"));
  });
});
