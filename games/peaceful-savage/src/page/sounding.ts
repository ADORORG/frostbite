import type { EffectName } from "../audio.ts";
import { ways } from "../rules/layout.ts";
import type { PlayState } from "../rules/types.ts";
import { groundUnder, type Outside, stepOn } from "../sound/steps.ts";
import { things } from "../rules/things.ts";
import { groundAt, onPorch, pond, steps } from "../view/world/ground.ts";
import { onRoad } from "../view/world/road.ts";

// The sounds that go on by themselves: a step for every stride, on whatever is underfoot; the doors as they slide; and what is heard from
// where the lead stands, crickets and wind outside, the tree breathing in the hall, water at the pond. All from where the lead is and the
// page's clock, so nothing here can change a run.
export interface Sounding {
  // The lead comes down from a jump at that time.
  lands(at: number): void;
  // The run as it is now (null while none is on), and the page's time in milliseconds.
  update(state: PlayState | null, time: number): void;
}

// How far one step takes a walker, and a runner, in millimetres; and how near a way opens (as house-glass.ts opens it).
const stride = 720;
const runStride = 1_050;
const near = 3_400;
const fires = things
  .map((thing, index) => ({ index, thing }))
  .filter(({ thing }) => thing.id.startsWith("fire"));
const crickets = ["cricketA", "cricketC", "cricketB"] as const;

const outside: Outside = {
  paved: (x, z) =>
    onPorch(x, z) ||
    (Math.abs(x) < steps.wide && z < steps.from + 0.2 && z > -7.8) ||
    onRoad(x, z),
  wet: (x, z) =>
    Math.hypot((x - pond.x) / pond.wide, (z - pond.z) / pond.deep) < 0.9 &&
    groundAt(x, z) < pond.level,
};

export function createSounding(sfx: (effect: EffectName) => void): Sounding {
  let last: { x: number; z: number; tick: number } | null = null;
  let gone = 0;
  let count = 0;
  let opened = new Set<number>();
  let nextCricket = 0;
  let nextWind = 0;
  let nextOwl = 0;
  let nextLeaves = 0;
  let nextFire = 0;
  let landing = Number.POSITIVE_INFINITY;
  // Chances for the ear only: never the same gap twice.
  let turn = 0;
  const about = (least: number, more: number): number => {
    turn += 1;
    const s = Math.sin(turn * 12.9898) * 43_758.5453;
    return least + (s - Math.floor(s)) * more;
  };
  return {
    lands(at) {
      landing = at;
    },
    update(state, time) {
      if (state === null || state.lead === null || state.ended) {
        last = null;
        return;
      }
      if (time >= landing) {
        landing = Number.POSITIVE_INFINITY;
        gone = 0;
        sfx("land");
      }
      const { x, z, tick } = state;
      const before = last;
      last = { tick, x, z };
      if (before === null || tick < before.tick) {
        gone = 0;
        nextOwl = time + about(9_000, 12_000);
        nextWind = time + about(1_500, 3_000);
        return;
      }
      const moved = Math.hypot(x - before.x, z - before.z);
      // Taken somewhere in one go is not a stride.
      if (moved < 1_500) gone += moved;
      const speed = moved / Math.max(1, tick - before.tick);
      if (gone >= (speed > 45 ? runStride : stride)) {
        gone = 0;
        count += 1;
        sfx(stepOn(groundUnder({ x, z }, outside), count));
      }
      const open = new Set(
        ways.flatMap((way, k) =>
          Math.hypot(x - (way.x0 + way.x1) / 2, z - (way.z0 + way.z1) / 2) <
          near
            ? [k]
            : [],
        ),
      );
      if ([...open].some((k) => !opened.has(k))) sfx("doorOpen");
      else if ([...opened].some((k) => !open.has(k))) sfx("doorShut");
      opened = open;
      // A fire is heard from as far off as its light falls, one breath of it running into the next.
      const burns = fires.some(
        ({ index, thing }) =>
          state.thingsOn[index] === true &&
          Math.hypot(x - thing.x, z - thing.z) < 6_000,
      );
      if (burns && time >= nextFire) {
        nextFire = time + 1_350;
        sfx(count % 2 === 0 ? "fireA" : "fireB");
      }
      const out = z < 0 || z > 14_100 || Math.abs(x) > 12_100;
      if (time >= nextCricket) {
        if (out) sfx(crickets[count % 3] ?? "cricketA");
        nextCricket = time + about(1_300, 2_600);
      }
      if (time >= nextWind) {
        if (out) sfx(turn % 2 === 0 ? "windA" : "windB");
        nextWind = time + about(6_000, 7_000);
      }
      if (time >= nextOwl) {
        if (out) sfx("owl");
        nextOwl = time + about(17_000, 16_000);
      }
      if (time >= nextLeaves) {
        if (!out && Math.hypot(x, z - 6_000) < 4_200) sfx("leaves");
        else if (out && Math.hypot(x / 1000 - pond.x, z / 1000 - pond.z) < 5.5)
          sfx("lapping");
        nextLeaves = time + about(3_600, 3_800);
      }
    },
  };
}
