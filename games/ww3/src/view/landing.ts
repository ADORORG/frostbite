import { Vector3 } from "three";

import { item, event, type MatchState } from "../rules/match/types.ts";
import type { Arena } from "./arena/arena.ts";
import type { Rig } from "./camera.ts";
import type { Effects } from "./fx.ts";
import type { Tape } from "./vhs.ts";

// What each of the rules' events looks like when it lands: stars and dust for hits and slams, a finisher's slow-motion burst and the
// crowd on its feet, sparks off a shorted fence, a blue jolt for a zap, a crackle of the screens when a headline breaks, the glitter of
// a power-up picked up and the bang of one used.

export interface Mood {
  heat: number;
  flashLeft: number;
  flashColour: readonly [number, number, number];
  finisherAt: Vector3 | null;
  finisherLeft: number;
  // When the fourth wall last cracked (seconds).
  cracked: number;
}

export interface Stage {
  readonly arena: Arena;
  readonly effects: Effects;
  readonly mood: Mood;
  readonly rig: Rig;
  readonly tapes: readonly Tape[];
}

const itemColours: readonly (readonly string[])[] = [
  ["#39e07a", "#c8ffd8"],
  ["#ff4b5c", "#ffd0d4"],
  ["#5ab4ff", "#d8f0ff"],
  ["#6a3a1a", "#f2c74a"],
  ["#bfefff", "#ffffff"],
  ["#c0392b", "#f2c74a"],
];

const warm = (mood: Mood, amount: number): void => {
  mood.heat = Math.min(1, mood.heat + amount);
};

export function landOn(code: number, match: MatchState, stage: Stage): void {
  const { arena, effects, mood, rig } = stage;
  const kind = Math.floor(code / 16);
  const who = match.wrestlers[code % 16];
  const at =
    who === undefined
      ? new Vector3()
      : new Vector3(who.x / 1_000, 1.2, who.z / 1_000);
  if (kind === event.hit) {
    effects.hit(at, false);
    rig.shake(0.18);
    warm(mood, 0.05);
  } else if (kind === event.slam || kind === event.diveHit) {
    effects.slam(new Vector3(at.x, 0, at.z));
    effects.hit(at.setY(0.5), kind === event.diveHit);
    rig.shake(0.55);
    warm(mood, 0.15);
  } else if (kind === event.crash) {
    // Thrown into the scenery in a brawl: a bang, dust and a jolt; when the thing breaks, a flash too.
    effects.slam(new Vector3(at.x, 0, at.z));
    effects.hit(at.setY(0.8), true);
    rig.shake(0.8);
    warm(mood, 0.25);
  } else if (kind === event.smash) {
    mood.flashLeft = 0.35;
    mood.flashColour = [1, 0.95, 0.8];
    rig.shake(1);
    warm(mood, 0.3);
  } else if (kind === event.finisher) {
    effects.hit(at, true);
    rig.shake(0.9);
    mood.finisherAt = new Vector3(at.x, 0, at.z);
    mood.finisherLeft = 1.4;
    mood.flashLeft = 0.6;
    mood.flashColour = [1, 0.85, 0.5];
    arena.crowd.flash(1);
    mood.heat = 1;
  } else if (
    kind === event.count3 ||
    kind === event.tap ||
    kind === event.elimination
  ) {
    mood.heat = 1;
    arena.crowd.flash(1);
    effects.confetti();
  } else if (
    kind === event.kickout ||
    kind === event.reversal ||
    kind === event.taunt ||
    kind === event.danceOff
  ) {
    warm(mood, 0.2);
    if (kind !== event.kickout && kind !== event.reversal)
      arena.crowd.flash(kind === event.danceOff ? 1 : 0.5);
  } else if (kind === event.zap) {
    effects.burst(at, ["#9fdcff", "#ffffff"], 18, 1);
    mood.flashLeft = 0.3;
    mood.flashColour = [0.6, 0.8, 1];
  } else if (kind === event.short) {
    const [x, z] = arena.fences.at[code % 16] ?? [0, 0];
    effects.burst(
      new Vector3(x, 1, z),
      ["#ffd24a", "#ffffff", "#9fdcff"],
      26,
      2,
    );
  } else if (kind >= event.news && kind < event.news + 16) {
    for (const tape of stage.tapes) tape.burst();
    warm(mood, 0.3);
    arena.crowd.flash(0.6);
  } else if (kind >= event.used && kind < event.used + 6) {
    const which = kind - event.used;
    effects.burst(
      at,
      itemColours[which] ?? ["#ffffff"],
      which === item.green ? 40 : 22,
      which === item.green ? 3 : 1,
    );
    rig.shake(which === item.green || which === item.coffin ? 0.7 : 0.3);
    warm(mood, 0.25);
    if (which === item.green) {
      mood.flashLeft = 0.5;
      mood.flashColour = [0.6, 1, 0.7];
    }
  } else if (kind >= event.grabbed && kind < event.grabbed + 6) {
    effects.burst(at, itemColours[kind - event.grabbed] ?? ["#ffffff"], 12, 2);
  }
}

// The mood settling again by `dt` seconds; `white` is how white the Fate Gate's light has the picture.
export function fadeMood(mood: Mood, dt: number, white: number): void {
  mood.finisherLeft -= dt;
  mood.flashLeft -= dt * 2.5;
  if (white > 0) {
    mood.flashColour = [1, 1, 1];
    mood.flashLeft = Math.max(mood.flashLeft, white);
  }
  mood.heat = Math.max(0.15, mood.heat - dt * 0.08);
}
