import { Vector3 } from "three";

import { ticksPerSecond } from "../../rules/constants.ts";
import { ease } from "../beast/stance.ts";
import { giantBeats } from "./giant-beats.ts";
import type { LairDraw } from "./lair.ts";
import type { LairParts } from "./parts.ts";

// The end of it on the top floor: the eggs and what they become, Defu carried off, and what she drops; and after the end, for as long as
// anybody stays, the ancient dragon with the little one about its feet, or up between its horns.
const seat = new Vector3();
const stands = new Vector3();

// `s` seconds since the rocket cracked, or without end once it is all over, or less than nothing before it.
export function finish(
  parts: LairParts,
  draw: LairDraw,
  s: number,
  from: number,
): { readonly glows: number; readonly shake: number } {
  const { dt, fire, glows, hero, lamps, scene, time } = draw;
  const { giant, rescue, surprises } = parts;
  if (s < 0) {
    giant.hide();
    rescue.hide();
    surprises.hide();
    return { glows: from, shake: 0 };
  }
  const over = !Number.isFinite(s);
  // After the end everything is long made and settled.
  const now = over ? giantBeats.bows + 60 : s;
  const end = giant.update(
    now,
    time,
    dt,
    glows,
    from,
    lamps,
    fire,
    over && scene !== null ? { hero: hero.at, scene } : undefined,
  );
  if (over) rescue.hide();
  else rescue.update(s, time, dt);
  const glow = surprises.update(
    now,
    time,
    dt,
    scene?.got ?? 0,
    glows,
    end.glows,
    fire,
  );
  if (over && scene?.mood === "lift") {
    // Up on its brow: it steps on as the great head waits, and stands there as it goes up.
    const t = ease((scene.ticks - scene.since) / ticksPerSecond / 0.7);
    stands.copy(hero.at);
    giant.elder.seat(seat);
    seat.lerpVectors(stands, seat, t);
    seat.y += 0.9 * Math.sin(t * Math.PI);
    hero.at.copy(seat);
    hero.group.position.copy(seat);
  }
  return { glows: glow, shake: end.shake };
}
