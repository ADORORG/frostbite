import { flightSeconds, inFlight } from "../flight/path.ts";
import { mounted } from "../elder/mounted.ts";
import { giantBeats } from "./giant-beats.ts";
import type { LairDraw } from "./lair.ts";
import type { LairParts } from "./parts.ts";

// The end of it on the top floor: the eggs and what they become, Defu carried off, and what she drops; and after the end, for as long as
// anybody stays, the ancient dragon with the little one about its feet, or up between its horns.
// `s` seconds since the rocket cracked, or without end once it is all over, or less than nothing before it.
export function finish(
  parts: LairParts,
  draw: LairDraw,
  s: number,
  from: number,
): { readonly glows: number; readonly shake: number } {
  const { dt, dust, fire, glows, hero, lamps, scene, time } = draw;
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
  // Told to fly, it is the film's.
  if (over && inFlight(scene)) {
    giant.hush();
    const flown = parts.flight.update(
      draw,
      flightSeconds(scene, draw.alpha),
      giant.elder,
    );
    mounted(giant.elder, scene, hero);
    return flown;
  }
  parts.flight.hide();
  if (scene !== null) parts.flight.prepare();
  const end = giant.update(
    now,
    time,
    dt,
    glows,
    from,
    lamps,
    fire,
    dust,
    over && scene !== null ? { hero: hero.at, scene } : undefined,
  );
  if (over) rescue.hide();
  else rescue.update(s, time, dt, lamps);
  const glow = surprises.update(
    now,
    time,
    dt,
    scene?.got ?? 0,
    glows,
    end.glows,
    fire,
  );
  if (over && scene !== null) mounted(giant.elder, scene, hero);
  return { glows: glow, shake: end.shake };
}
