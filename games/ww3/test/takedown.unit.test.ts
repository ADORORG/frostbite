import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import {
  burstPace,
  burstSeconds,
  createSlowMo,
  pinPace,
} from "../src/app-slowmo.ts";
import { idOf } from "../src/rules/fighters.ts";
import { createMatch } from "../src/rules/match/create.ts";
import {
  event,
  matchKind,
  mode,
  stip,
  type MatchState,
} from "../src/rules/match/types.ts";
import { createTakedown, holdAfter } from "../src/view/takedown.ts";

// The take-down view: in close and low on both faces while a pin is counted, nearer with each count, holding a moment after the kick-out
// or the three, then back to the ring; and the match running slow meanwhile, with presses let through at the same pace as the ticks.

const singles = (): MatchState =>
  createMatch(
    {
      entrants: [
        { cpu: false, fighter: idOf("freddy-frost"), level: 0, team: 0 },
        { cpu: true, fighter: idOf("brotha-bynance"), level: 0, team: 1 },
      ],
      kind: matchKind.singles,
      stip: stip.none,
    },
    7,
  );

const pin = (match: MatchState, on: boolean): void => {
  const [top, under] = match.wrestlers;
  if (top === undefined || under === undefined) return;
  top.mode = on ? mode.pinning : mode.idle;
  under.mode = on ? mode.pinned : mode.down;
  top.other = 1;
  under.other = 0;
};

const code = (kind: number, who: number): number => kind * 16 + who;

describe("the take-down view", () => {
  // By place in the match: the one on top (0), then the one on the mat (1).
  const heads = [new Vector3(1.4, 0.7, 0.3), new Vector3(1, 0.2, 0)];
  const faces = [new Vector3(-1, 0, 0), new Vector3(0, 1, 0)];

  it("flies in on the face of the one on top as the pin is counted, a new angle and nearer each count, and holds on the kick-out or the three", () => {
    const match = singles();
    const view = createTakedown();
    expect(view.frame(match, heads, faces, 0)).toBeNull();
    pin(match, true);
    // Which face the camera is on (0 the one on top, 1 the one on the mat), how far from it, and where it stands.
    const onFace = (time: number) => {
      const shot = view.frame(match, heads, faces, time);
      if (shot?.kind !== "fly") throw new Error("no take-down shot");
      expect(shot.fov).toBeLessThan(40);
      const [top, down] = heads.map((head) => shot.look.distanceTo(head));
      return {
        at: shot.from.clone(),
        away: shot.from.distanceTo(shot.look),
        face: (top ?? 9) < (down ?? 9) ? 0 : 1,
      };
    };
    const first = onFace(1);
    expect(first.face).toBe(0);
    view.land(code(event.count1, 0), 1.5);
    const second = onFace(1.5);
    expect(second.face).toBe(0);
    expect(second.away).toBeLessThan(first.away);
    expect(second.at.distanceTo(first.at)).toBeGreaterThan(0.3);
    view.land(code(event.count2, 0), 2);
    expect(onFace(2).away).toBeLessThan(second.away);
    view.land(code(event.kickout, 1), 2.5);
    pin(match, false);
    expect(onFace(2.6).face).toBe(1);
    expect(view.frame(match, heads, faces, 2.6 + holdAfter + 0.1)).toBeNull();
    // A fresh pin starts its count over; the three holds on the one on top, closest of all.
    pin(match, true);
    expect(onFace(9).away).toBeCloseTo(first.away, 1);
    view.land(code(event.count3, 0), 10);
    pin(match, false);
    const three = onFace(10.1);
    expect(three.face).toBe(0);
    expect(three.away).toBeLessThan(second.away);
  });

  it("slows the match in a pin and more on the kick-out or the three, and lets presses through in step with the ticks", () => {
    const slow = createSlowMo();
    const match = singles();
    expect(slow.pace(match, 0)).toBe(1);
    expect(slow.pace(null, 0)).toBe(1);
    expect([0, 1, 2, 3].every(() => slow.press())).toBe(true);
    pin(match, true);
    expect(slow.pace(match, 1)).toBe(pinPace);
    const through = Array.from({ length: 10 }, () => slow.press()).filter(
      Boolean,
    );
    expect(through).toHaveLength(6);
    slow.saw([code(event.hit, 0)], 2);
    expect(slow.pace(match, 2)).toBe(pinPace);
    slow.saw([code(event.count3, 0)], 2);
    pin(match, false);
    expect(slow.pace(match, 2 + burstSeconds / 2)).toBe(burstPace);
    expect(slow.pace(match, 2 + burstSeconds + 0.01)).toBe(1);
  });
});
