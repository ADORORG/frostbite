import { describe, expect, it } from "vitest";

import { noStick } from "../src/rules/constants.ts";
import { idOf } from "../src/rules/fighters.ts";
import {
  checkmarkTick,
  checkmarks,
  climb,
  climbCap,
  climbStat,
  climbTicks,
  failing,
  madeIt,
  summit,
  surgeButton,
  surgeTicks,
  trail,
} from "../src/rules/road/climb.ts";
import { sleep } from "../src/rules/road/flow.ts";
import {
  choose,
  pressOn,
  roadTo,
  startRoad,
  stickOn,
} from "../src/rules/road/road.ts";
import { phase, type RoadState } from "../src/rules/road/types.ts";

// The WAGMI mountain: three climbs up the trail to the summit and back down, one a day (the gold block, the three chains that move only
// on a heave, and the race to the six checkmarks), each made in time raising a stat a step, and all three a big push of momentum.

const up = 2;
const down = 6;

const onTheRoad = (): RoadState => {
  const road = startRoad(9);
  expect(choose(road, idOf("freddy-frost"))).toBeNull();
  return road;
};

// Plays a climb out, the stick held by `stick(tick, at)` and the chains heaved every `heave` ticks (0: never).
function climbOut(
  road: RoadState,
  stick: (tick: number, at: number) => number,
  heave = 0,
): RoadState {
  let now = road;
  for (
    let tick = 0;
    tick < climbTicks + 10 && now.phase === phase.climb;
    tick += 1
  ) {
    const at = now.drill?.at ?? 0;
    stickOn(now, stick(tick, at));
    if (heave > 0 && tick % heave === 0) pressOn(now, 1);
    now = roadTo(now, now.tick + 1);
  }
  return now;
}
const upThenDown = (_tick: number, at: number): number =>
  at < summit ? up : down;
const nextDay = (road: RoadState): void => {
  expect(choose(road, sleep)).toBeNull();
};

describe("the WAGMI climbs", () => {
  it("starts from the street, carries the gold block up and back down, and raises power a step", () => {
    const road = onTheRoad();
    const xp = road.xp;
    expect(choose(road, climb)).toBeNull();
    expect(road.phase).toBe(phase.climb);
    expect(road.drill?.zone).toBe(0);
    const after = climbOut(road, upThenDown);
    expect(after.phase).toBe(phase.story);
    expect(after.drill?.at).toBe(trail);
    expect(after.summit).toBe(1);
    expect(after.boost[climbStat[0]]).toBe(1);
    expect(after.xp).toBe(xp + 40);
    // Once a day.
    expect(choose(after, climb)).toMatch(/climbed today/);
  });

  it("runs out of time standing still, or going the wrong way, and gives nothing", () => {
    const still = climbOut(
      (() => {
        const road = onTheRoad();
        choose(road, climb);
        return road;
      })(),
      () => noStick,
    );
    expect(still.phase).toBe(phase.story);
    expect(still.summit).toBe(0);
    expect(still.boost.every((boost) => boost === 0)).toBe(true);
    const wrong = onTheRoad();
    choose(wrong, climb);
    const after = climbOut(wrong, () => down);
    expect(after.drill?.at).toBe(0);
    expect(after.summit).toBe(0);
    expect(madeIt(after.drill ?? wrong.drill ?? never())).toBe(false);
  });

  it("powers up once a climb when failing: the pace doubles for five seconds, the chains cannot stop it, and it finishes strong", () => {
    const road = onTheRoad();
    expect(choose(road, climb)).toBeNull();
    let now = road;
    // Standing still until it can no longer be made at its own pace.
    while (now.drill !== null && !failing(now.drill))
      now = roadTo(now, now.tick + 1);
    const before = now.drill?.at ?? 0;
    pressOn(now, surgeButton);
    expect(now.surge).toBe(surgeTicks);
    stickOn(now, up);
    now = roadTo(now, now.tick + 10);
    expect((now.drill?.at ?? 0) - before).toBe(10 * 2 * 2);
    now = roadTo(now, now.tick + surgeTicks);
    expect(now.surge).toBe(-1);
    pressOn(now, surgeButton);
    expect(now.surge).toBe(-1);
    // Not failing: nothing to power up.
    const fresh = onTheRoad();
    expect(choose(fresh, climb)).toBeNull();
    pressOn(fresh, surgeButton);
    expect(fresh.surge).toBe(0);
  });

  it("drags the chains only on a heave", () => {
    const road = onTheRoad();
    road.summit = 1;
    choose(road, climb);
    expect(road.drill?.zone).toBe(1);
    const stuck = climbOut(structuredClone(road), upThenDown);
    expect(stuck.drill?.at).toBe(0);
    expect(stuck.summit).toBe(1);
    const hauled = climbOut(road, upThenDown, 10);
    expect(hauled.summit).toBe(2);
    expect(hauled.boost[climbStat[1]]).toBe(1);
  });

  it("races the six checkmarks, each by its time, and pays the summit bonus on the third climb", () => {
    const road = onTheRoad();
    road.summit = 2;
    const { momentum, xp } = road;
    choose(road, climb);
    const after = climbOut(road, upThenDown);
    expect(after.drill?.score).toBe(checkmarks.length);
    expect(after.drill?.code).toEqual([1, 1, 1, 1, 1, 1]);
    expect(after.summit).toBe(3);
    expect(after.boost[climbStat[2]]).toBe(1);
    expect(after.momentum).toBe(Math.min(1_000, momentum + 400));
    expect(after.xp).toBe(xp + 140);
    expect(choose(after, climb)).toMatch(/summit/);
  });

  it("misses a checkmark when late, and then the race is lost even back at the trailhead", () => {
    const road = onTheRoad();
    road.summit = 2;
    choose(road, climb);
    const late = checkmarkTick(checkmarks[0]) + 5;
    const after = climbOut(road, (tick, at) =>
      tick < late ? noStick : upThenDown(tick, at),
    );
    expect(after.drill?.misses).toBeGreaterThan(0);
    expect(after.drill?.code[0]).toBe(0);
    expect(after.summit).toBe(2);
  });

  it("lifts a stat no further than the cap, a step per day", () => {
    const road = onTheRoad();
    road.boost[climbStat[0]] = climbCap;
    choose(road, climb);
    const after = climbOut(road, upThenDown);
    expect(after.boost[climbStat[0]]).toBe(climbCap);
    nextDay(after);
    after.summit = 1;
    expect(choose(after, climb)).toBeNull();
  });

  it("is refused off the street, and plays the same every time", () => {
    const road = onTheRoad();
    road.phase = phase.match;
    expect(choose(road, climb)).not.toBeNull();
    const runs = [0, 1].map(() => {
      const fresh = onTheRoad();
      choose(fresh, climb);
      return climbOut(fresh, upThenDown);
    });
    expect(runs[0]).toEqual(runs[1]);
  });
});

function never(): never {
  throw new Error("no drill");
}
