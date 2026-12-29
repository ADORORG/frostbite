import { noStick } from "../constants.ts";
import { startDrill } from "./drills.ts";
import { phase, type Drill, type RoadState } from "./types.ts";

// The walkout before each match on the Road: the player walks themselves down to the ring (any way on the stick walks on), striking
// poses and dancing on the beat as they go. A press on the beat scores style: more for a different move from the last, and most for
// stopping to dance (Special while standing). A press off the beat, or two on one beat, loses a little. The walkout ends at the ring,
// or after twenty seconds wherever they are. Style pumps the crowd (momentum and Clout into the match), and a walkout of 500 style or
// more earns CAT WALK. The drill's fields hold it: at is the way down, score the style, cue the last move, cueAt the last beat scored,
// code every move that scored, misses the presses off the beat.

export const walkoutGym = 6;
export const walkoutTicks = 600;
export const ramp = 1_000;
export const walkPace = 6;
export const beat = 15;
export const onBeat = 3;
export const styleCap = 1_000;
export const catwalkCool = 500;
const offBeat = 10;

// A walk down a ramp, the walkout's own or the Dance Studio's practice runway (`practice.ts`).
export function walkDrill(gym: number): Drill {
  const drill = startDrill(gym, 0);
  drill.at = 0;
  drill.cue = -1;
  drill.cueAt = -1;
  drill.code = [];
  return drill;
}

export function startWalkout(road: RoadState): void {
  road.drill = walkDrill(walkoutGym);
  road.phase = phase.walkout;
}

// What a move on this beat is worth: a pose while walking, a dance standing still; half again for a change of move.
export function styleOf(drill: Drill, button: number, stick: number): number {
  const base = button === 2 && stick === noStick ? 80 : 40;
  return button === drill.cue ? base : base + base / 2;
}

export function walkoutPress(
  drill: Drill,
  button: number,
  stick: number,
): void {
  const nearest = Math.round(drill.tick / beat);
  const off = Math.abs(drill.tick - nearest * beat);
  if (off > onBeat || nearest === drill.cueAt || nearest === 0) {
    drill.score = Math.max(0, drill.score - offBeat);
    drill.misses += 1;
    return;
  }
  drill.score = Math.min(styleCap, drill.score + styleOf(drill, button, stick));
  drill.cue = button;
  drill.cueAt = nearest;
  drill.code.push(button);
}

// One tick of a walk down the ramp; true once it is over (at the end, or out of time).
export function walkStep(drill: Drill, stick: number): boolean {
  drill.tick += 1;
  if (stick !== noStick) drill.at = Math.min(ramp, drill.at + walkPace);
  return drill.at >= ramp || drill.tick >= walkoutTicks;
}

// One tick of the walkout; true once it is over (the match starts then), with the style paid out.
export function walkoutTick(road: RoadState): boolean {
  const drill = road.drill;
  if (drill === null) return true;
  if (!walkStep(drill, road.stick)) return false;
  road.catwalk = Math.max(road.catwalk, drill.score);
  road.momentum = Math.min(1_000, road.momentum + Math.floor(drill.score / 4));
  road.clout += Math.floor(drill.score / 10);
  return true;
}
