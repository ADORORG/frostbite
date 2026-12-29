import { describe, expect, it } from "vitest";

import { idOf } from "../src/rules/fighters.ts";
import { kindNames } from "../src/rules/kinds.ts";
import { createMatch } from "../src/rules/match/create.ts";
import {
  matchKind,
  mode,
  stip,
  type MatchState,
  type Wrestler,
} from "../src/rules/match/types.ts";
import { grappleTip, moveName, thrownBy } from "../src/ui/grapple.ts";
import { grappleWords, moveWords } from "../src/ui/move-words.ts";

// The grappling lines on the HUD: each throw named as it lands (the thrower's own name for it when it is one of theirs), and in the
// clinch the compass of what each push of the stick will do, the hold being put on, or Flow State ready.

const match = (flow = false): MatchState =>
  createMatch(
    {
      entrants: [
        { cpu: false, fighter: idOf("freddy-frost"), flow, level: 0, team: 0 },
        { cpu: true, fighter: idOf("brotha-bynance"), level: 0, team: 1 },
      ],
      kind: matchKind.singles,
      stip: stip.none,
    },
    5,
  );
const pair = (state: MatchState): [Wrestler, Wrestler] => {
  const [you, rival] = state.wrestlers;
  if (you === undefined || rival === undefined) throw new Error("no pair");
  return [you, rival];
};

describe("grappling on the HUD", () => {
  it("names a move by the wrestler's own name for it, or the kind's, or nothing for no move", () => {
    const [you] = pair(match());
    expect(moveName(you, kindNames.indexOf("powerbomb"))).toBe(
      "Permafrost Diesel Driver",
    );
    expect(moveName(you, kindNames.indexOf("suplex"))).toBe(moveWords.suplex);
    expect(moveName(you, -1)).toBe("");
  });

  it("says who threw a slam and with what, and nothing when nobody did", () => {
    const state = match();
    const [you, rival] = pair(state);
    expect(thrownBy(state, 1)).toBe("");
    you.mode = mode.toss;
    you.other = 1;
    you.move = kindNames.indexOf("slam");
    expect(thrownBy(state, 1)).toContain("Sub-Zero Combustion");
    you.move = -1;
    expect(thrownBy(state, 1)).toBe("");
    rival.finishing = true;
    rival.other = 0;
    rival.move = kindNames.indexOf("suplex");
    expect(thrownBy(state, 0)).toContain(moveWords.suplex);
  });

  it("shows the clinch's compass, the hold being put on, Flow State when it is ready, and nothing otherwise", () => {
    const state = match(true);
    const [you] = pair(state);
    expect(grappleTip(state)).toBe("");
    you.mode = mode.tieLead;
    you.other = 1;
    const compass = grappleTip(state);
    expect(compass).toContain(grappleWords.clinch);
    expect(compass).toContain(grappleWords.knee);
    expect(compass.split("·").length).toBeGreaterThan(6);
    you.mode = mode.holding;
    you.move = kindNames.indexOf("sleeper");
    expect(grappleTip(state)).toContain(grappleWords.holding);
    you.mode = mode.down;
    expect(grappleTip(state)).toBe(grappleWords.flow);
    you.mode = mode.idle;
    you.health = 1;
    expect(grappleTip(state)).toBe(grappleWords.flow);
    you.flow = 2;
    you.other = 9;
    expect(grappleTip(state)).toBe("");
  });
});
