import type { Vector3 } from "three";

import type { EffectName } from "../audio.ts";
import type { Player, RunState } from "../rules/types.ts";
import type { Effects } from "./fx.ts";
import type { HeroFrame, HeroView } from "./hero.ts";
import { eyesOn } from "./looking.ts";
import type { Shown } from "./screen.ts";
import { headingOfWay, mix, setScene } from "./space.ts";
import type { Prints } from "./things/prints.ts";

// From the rules' player to the hero on the screen: where it is between two ticks, what it is doing, and the marks its feet leave.

// Millimetres a tick are this many metres a second.
const speedOf = 0.06;

// The player a tick ago, unless it was carried somewhere new since: a fall into the water, a new round.
export function wasOf({ before, now }: Shown): {
  readonly jumped: boolean;
  readonly was: Player;
} {
  const p = now.player;
  const was = before.round === now.round ? before.player : p;
  const jumped = Math.abs(was.x - p.x) + Math.abs(was.y - p.y) > 1500;
  return { jumped, was: jumped ? p : was };
}

export function placeBetween(
  { now, share }: Shown,
  was: Player,
  place: Vector3,
  velocity: Vector3,
): void {
  const p = now.player;
  setScene(
    place,
    mix(was.x, p.x, share),
    mix(was.y, p.y, share),
    mix(was.z, p.z, share),
  );
  if (now.phase === "play") velocity.set(p.vx * speedOf, 0, p.vy * speedOf);
  else velocity.set(0, 0, 0);
}

export function heroFrame(
  now: RunState,
  seen: {
    readonly eye: Vector3;
    // Somewhere to work out what the hero looks at.
    readonly eyesOn: Vector3;
    readonly place: Vector3;
    readonly shooting: boolean;
    readonly velocity: Vector3;
  },
): HeroFrame {
  const { player: p, tick } = now;
  const over = now.phase === "over";
  const playing = now.phase === "play";
  const resting = now.phase === "interlude";
  const cleared = now.tallies[now.round]?.cleared === true;
  return {
    airborne: p.airborne && playing,
    ducking: p.ducking && playing,
    eyesOn: playing ? eyesOn(now, seen.eyesOn) : seen.eye,
    // Between rounds and at the end the hero turns to the camera.
    facing: playing ? headingOfWay(p.facing) : over ? 0 : 0.35,
    grown: tick < p.growUntil && !over,
    hovering: p.hovering,
    lost: over && !now.won,
    place: seen.place,
    rolling: tick < p.rollUntil && playing,
    safe: tick < p.safeUntil && tick >= p.stunUntil && playing,
    select: resting && !cleared,
    shooting: seen.shooting,
    stunned: tick < p.stunUntil && playing,
    velocity: seen.velocity,
    won: (over && now.won) || (resting && cleared),
  };
}

// Where its feet have come down since the last frame: a print, a puff of snow when it runs, a step to hear, and the ground shaking a little
// when it is a giant.
export function footfalls(
  hero: HeroView,
  velocity: Vector3,
  world: {
    readonly ashore: (x: number, z: number) => boolean;
    readonly fx: Effects;
    readonly prints: Prints;
    readonly sfx: (name: EffectName) => void;
    readonly shake: (amount: number) => void;
  },
): void {
  const { grown } = hero;
  const speed = Math.hypot(velocity.x, velocity.z);
  const wide = 0.17 * grown;
  for (const { at, left } of hero.trodden) {
    if (!world.ashore(at.x, at.z)) continue;
    world.prints.mark(at.x, at.z, hero.root.rotation.y, wide, wide * 1.7, 0.55);
    if (speed > 2.5) {
      world.fx.burst({
        at,
        colour: "#f2f8ff",
        count: grown > 1.4 ? 7 : 3,
        life: 0.4,
        lift: 1.2 * grown,
        size: 0.045 * grown,
        speed: 0.9 * grown,
      });
      world.sfx(left ? "stepLeft" : "stepRight");
    }
    if (grown > 1.4) world.shake(0.12);
  }
}
