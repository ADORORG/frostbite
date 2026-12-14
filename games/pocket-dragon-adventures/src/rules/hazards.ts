import { blades, cracks, jets, runHalf, runMiddle, traps } from "./level.ts";

// When each trap of the Forgotten Depths is dangerous, as pure functions of the tick, shared by the rules (which judge a hit) and the view
// (which draws the warning glow, the beam, the jet and the blade where the rules say they are). Each runs on its own cycle, staggered
// from its neighbours, so a careful dragon can read the rhythm and time its run.

// A laser rune: it charges (glowing) for 24 ticks, fires for 30, then rests for 36; each trap is 15 ticks behind the one before.
export const laserPeriod = 90;
export type LaserPhase = "charging" | "firing" | "resting";
export function laserPhase(trap: number, tick: number): LaserPhase {
  const into = (tick + trap * 15) % laserPeriod;
  return into < 24 ? "charging" : into < 54 ? "firing" : "resting";
}
// How far through its charge a laser is, out of a thousand (0 when not charging), for the glow.
export function laserCharge(trap: number, tick: number): number {
  const into = (tick + trap * 15) % laserPeriod;
  return into < 24 ? Math.trunc((into * 1000) / 24) : 0;
}
// A laser beam is thin; a body is hit when it stands this near the beam's line.
export const laserReach = 450;
export const laserTrapCount = traps.length;

// A dragon-head statue in the Fire Run: sparks for 16 ticks, a jet of fire for 24, then 26 at rest; each 11 ticks behind the one before.
export const jetPeriod = 66;
export type JetPhase = "sparking" | "burning" | "resting";
export function jetPhase(jet: number, tick: number): JetPhase {
  const into = (tick + jet * 11) % jetPeriod;
  return into < 16 ? "sparking" : into < 40 ? "burning" : "resting";
}
export const jetReach = 650;
export const jetCount = jets.length;

// A blade swings across the Fire Run and back, its edge running from one wall to the other along a triangle wave (whole millimetres).
export const bladePeriod = (blade: number): number => 50 + blade * 8;
export function bladeZ(blade: number, tick: number): number {
  const period = bladePeriod(blade);
  const into = (tick + blade * 17) % period;
  const half = Math.trunc(period / 2);
  const along = into < half ? into : period - into;
  return runMiddle - runHalf + Math.trunc((2 * runHalf * along) / half);
}
export const bladeReachX = 380;
export const bladeReachZ = 500;
export const bladeCount = blades.length;

// Which molten crack (if any) lies under an x in the Fire Run, or -1.
export function crackAt(x: number): number {
  return cracks.findIndex(([from, to]) => x >= from && x <= to);
}
