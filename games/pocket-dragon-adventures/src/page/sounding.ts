import type { EffectName } from "../audio.ts";
import { braziers, incubator } from "../rules/level.ts";
import { type Moment, momentOf } from "../rules/moments.ts";
import { goneFor } from "../rules/pits.ts";
import { has } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import { lifeOf } from "./life.ts";
import { createSecondSounding, secondScenes } from "./sounding-second.ts";

// The sounds that go on: the dragon's breath roaring for as long as it is held and dying away after, the blast building in its throat,
// leaving and landing, the crackle of whatever burns near, the incubator turning over, its own heart when it is badly hurt; and those that
// follow one another in a scene, a ring of the relic core grinding round, going home, and the heart behind it. All from the run's state
// and the page's clock.
export interface Sounding {
  update(state: PlayState, time: number): void;
  // Coins by the hundred, in three parts.
  hoard(time: number): void;
}

const breaths = ["breathA", "breathC", "breathB"] as const;
const embers = ["emberA", "emberB", "emberC"] as const;
const booms = ["boomA", "boomB"] as const;
const scenes: Readonly<
  Partial<Record<Moment, readonly (readonly [number, EffectName])[]>>
> = {
  ...secondScenes,
  ring: [
    [400, "grind"],
    [2_550, "clunk"],
    [3_100, "heart"],
  ],
  seal: [
    [120, "grind"],
    [1_600, "clunk"],
    [2_300, "nova"],
    [3_200, "heart"],
    [4_300, "heart"],
    [5_000, "rumble"],
  ],
};
// How near a fire must be to be heard (millimetres).
const earshot = 5_200;
const within = (
  state: PlayState,
  at: { readonly x: number; readonly z: number },
  reach: number,
): boolean => Math.hypot(at.x - state.x, at.z - state.z) < reach;

export function createSounding(sfx: (effect: EffectName) => void): Sounding {
  const waiting: { at: number; effect: EffectName }[] = [];
  const second = createSecondSounding(sfx);
  let last: PlayState | null = null;
  let nextBreath = 0;
  let nextEmber = 0;
  let nextBeat = 0;
  let turn = 0;
  const pick = <T>(list: readonly T[]): T | undefined => {
    turn += 1;
    return list[turn % list.length];
  };
  const play = (effect: EffectName | undefined): void => {
    if (effect !== undefined) sfx(effect);
  };
  return {
    hoard(time) {
      sfx("coinRainA");
      waiting.push(
        { at: time + 1_050, effect: "coinRainB" },
        { at: time + 2_300, effect: "coinRainC" },
      );
    },
    update(state, time) {
      const before = last ?? state;
      last = state;
      if (state.tick < before.tick || state.ended) waiting.length = 0;
      for (let k = waiting.length - 1; k >= 0; k -= 1) {
        const due = waiting[k];
        if (due === undefined || due.at > time) continue;
        waiting.splice(k, 1);
        // One held up by a pause is let go of, not played late.
        if (time - due.at < 600) sfx(due.effect);
      }
      if (state.ended) return;
      second(before, state, time);
      const moment = momentOf(state);
      if (moment !== "none" && state.momentAt !== before.momentAt)
        for (const [after, effect] of scenes[moment] ?? [])
          waiting.push({ at: time + after, effect });
      for (const pit of [0, 1, 2, 3])
        if (goneFor(state, pit) > 0 && goneFor(before, pit) <= 0) sfx("floor");
      // The breath, a piece at a time for as long as it is held; and the charge.
      if (state.breathing || state.charging) {
        const began = state.breathing ? before.breathing : before.charging;
        if (!began) nextBreath = time + (state.breathing ? 340 : 60);
        if (time >= nextBreath) {
          play(state.breathing ? pick(breaths) : "charging");
          nextBreath = time + (state.breathing ? 330 : 420);
        }
      }
      if (before.breathing && !state.breathing) sfx("breathEnd");
      if (state.blasts > before.blasts) sfx("bolt");
      if (before.bolt !== null && state.bolt === null) play(pick(booms));
      // What burns or bubbles near by.
      if (time >= nextEmber) {
        const burning = braziers.some(
          (at, k) => has(state.lit, k) && within(state, at, earshot),
        );
        const home =
          (state.phase === "out" || state.phase === "hatching") &&
          within(state, incubator, earshot);
        if (home) sfx("bubbling");
        else if (burning) play(pick(embers));
        nextEmber = time + (home ? 780 : 560);
      }
      // Badly hurt, its heart is heard, faster the less there is left.
      const life = lifeOf(state);
      if (life > 0 && moment === "none" && time >= nextBeat) {
        sfx("lowLife");
        nextBeat = time + 1_300 - 620 * life;
      }
    },
  };
}
