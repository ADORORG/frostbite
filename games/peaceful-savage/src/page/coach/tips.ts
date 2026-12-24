import { clues, clueSpot } from "../../rules/collect.ts";
import { ticksPerSecond } from "../../rules/constants.ts";
import { canMake, creationOf } from "../../rules/create.ts";
import { bare, sprouted } from "../../rules/garden.ts";
import { within, zoneAt } from "../../rules/geometry.ts";
import { greyAt, greyHomes } from "../../rules/greys.ts";
import { canRise, moodOf } from "../../rules/growth.ts";
import { family, visionRadius } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Line } from "../../script/speech.ts";
import {
  handTips,
  type SideKind,
  sideTips,
  visionTips,
} from "../../script/tips.ts";
import type { Saying } from "./saying.ts";

// Help with the hands, each when it is first of use (how to walk, if nobody has; how to run; how to see what is hidden close by; how to get
// a low spark back), and, when nothing has been said for a while, something worth doing that the story does not wait for.
export interface Tips {
  clear(): void;
  // `quietFor` is how long nothing has been said, in ticks.
  next(state: PlayState, quietFor: number): Saying | null;
}

const second = ticksPerSecond;
const walked = 700;
const farEnough = 9_000;
const lookEvery = second * 20;
const sideEvery = second * 24;

const making = (state: PlayState, kind: SideKind): boolean => {
  const creation = creationOf(kind);
  return creation !== undefined && canMake(state, creation);
};
// The things worth doing, the likeliest first, and when each is there to be done.
const sides: readonly (readonly [SideKind, (state: PlayState) => boolean])[] = [
  ["mirror", (state) => state.spark < 40],
  ["tend", (state) => state.garden.some((_, bed) => sprouted(state, bed))],
  ["pancakes", (state) => !state.pancakes],
  ["deck", (state) => state.touchedTree && !state.deck],
  ["tower", (state) => !state.tower && family(state).includes("kai")],
  ["hologram", (state) => making(state, "hologram")],
  ["drawer", (state) => !state.drawer && family(state).includes("ali")],
  ["release", (state) => making(state, "release")],
  [
    "plant",
    (state) =>
      family(state).includes("zora") &&
      state.garden.every((bed) => bed === bare),
  ],
  ["masterpiece", (state) => making(state, "masterpiece")],
  ["song", (state) => making(state, "song")],
  ["relics", (state) => !state.relicsTaken.includes(true)],
];

// What is hidden close by, in the room the lead is in: something Savage Vision would show from here.
export function hiddenNear(state: PlayState): "clue" | "grey" | null {
  const room = zoneAt(state);
  const near = (at: { x: number; z: number }): boolean =>
    zoneAt(at) === room && within(state, at, visionRadius(state));
  const snake = state.greys.some((grey, index) => {
    const home = greyHomes[index];
    return (
      home !== undefined &&
      !grey.seen &&
      near(greyAt(home, grey.spot, grey.phase, state.tick))
    );
  });
  if (snake) return "grey";
  return clues.some(
    (clue, index) =>
      state.cluesSeen[index] === false &&
      near(clueSpot(clue, state.clueAt[index])),
  )
    ? "clue"
    : null;
}

export function createTips(): Tips {
  const said = new Set<string>();
  let from: { x: number; z: number } | null = null;
  let last = { x: 0, z: 0 };
  let gone = 0;
  let ran = false;
  let askAt = second * 10;
  let looked = Number.NEGATIVE_INFINITY;
  let dim = false;
  const once = (key: string, line: Line, light = false): Saying | null => {
    if (said.has(key)) return null;
    said.add(key);
    return { key: `tip:${key}`, line, ...(light ? { light: true } : {}) };
  };
  // Not a step taken yet: how to walk, and again until there is one.
  const walking = (state: PlayState): Saying | null => {
    if (gone >= walked || state.tick < askAt) return null;
    askAt = state.tick + second * 14;
    return { key: `tip:walk${String(state.tick)}`, line: handTips.walk };
  };
  const looking = (state: PlayState): Saying | null => {
    if (
      !state.touchedTree ||
      state.tick < state.visionReady ||
      state.tick - looked < lookEvery
    )
      return null;
    const hidden = hiddenNear(state);
    if (hidden === null) return null;
    const tip = once(`vision:${hidden}:${zoneAt(state)}`, visionTips[hidden]);
    if (tip !== null) looked = state.tick;
    return tip;
  };
  const side = (state: PlayState): Saying | null => {
    if (state.tick > second * 45) {
      const jump = once("jump", handTips.jump, true);
      if (jump !== null) return jump;
      const hug =
        state.party.length > 0 ? once("hug", handTips.hug, true) : null;
      if (hug !== null) return hug;
    }
    for (const [kind, there] of sides) {
      if (!state.sparky || said.has(kind) || !there(state)) continue;
      return once(kind, sideTips[kind], true);
    }
    return state.sparky ? once("practise", handTips.practise, true) : null;
  };
  return {
    clear() {
      said.clear();
      from = null;
      gone = 0;
      ran = false;
      askAt = second * 10;
      looked = Number.NEGATIVE_INFINITY;
      dim = false;
    },
    next(state, quietFor) {
      from ??= { x: state.x, z: state.z };
      if (gone === 0) last = from;
      gone += Math.hypot(state.x - last.x, state.z - last.z);
      last = { x: state.x, z: state.z };
      ran ||= state.hurrying && state.moving >= 0;
      if (quietFor < 0) return null;
      const walk = walking(state);
      if (walk !== null) return walk;
      if (moodOf(state) === "dim") {
        if (!dim) {
          dim = true;
          return { key: `tip:dim${String(state.tick)}`, line: handTips.dim };
        }
      } else if (state.spark > 40) dim = false;
      const look = looking(state);
      if (look !== null) return look;
      if (state.touchedTree && canRise(state)) {
        const rise = once(`rise${String(state.level)}`, handTips.rise);
        if (rise !== null) return rise;
      }
      if (gone > farEnough && !ran && quietFor > second * 2) {
        const run = once("run", handTips.run);
        if (run !== null) return run;
      }
      return quietFor > sideEvery ? side(state) : null;
    },
  };
}
