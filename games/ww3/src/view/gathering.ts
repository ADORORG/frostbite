import type { MatchState } from "../rules/match/types.ts";
import { venue } from "../rules/match/props.ts";
import type { Standing } from "./people/crowd/ensemble.ts";

// Whoever gathers round a brawl: two rows of the town's people in a ring round the floor, a gap in front for the camera, on their feet and
// louder as it heats up, and all of them roaring just after something is smashed. (A private match on the roof has nobody round it.)

const gathered = 22;
const calm = ["standEasy", "talkA", "standGlad", "standLight", "talkB"];
const warm = ["cheer", "groove", "clap", "waveGlad", "stamp"];
const roaring = ["cheer", "hop", "waveLight", "cheer", "waveGlad"];

export function gatheringAt(
  match: MatchState,
  [ringX, ringZ]: readonly [number, number],
  heat: number,
  time: number,
): readonly Standing[] {
  if (match.venue === venue.ring || match.venue === venue.roof) return [];
  const since = Math.min(...match.props.map((prop) => match.tick - prop.at));
  return Array.from({ length: gathered }, (_, at): Standing => {
    const angle = Math.PI * 0.64 + (at / (gathered - 1)) * Math.PI * 1.72;
    // (Closer in at the arcade, so nobody stands in a machine.)
    const step = match.venue === venue.arcade ? 0.35 : 0;
    const circle = (at % 2 === 0 ? 3.45 : 4.1) - step;
    const x = ringX + Math.cos(angle) * circle;
    const z = ringZ + Math.sin(angle) * circle;
    // Each changes what they are doing at their own time.
    const turn = Math.floor(time / 4.2 + at * 0.37);
    const list =
      since < 50 ? roaring : heat + ((at * 7) % 10) / 20 > 0.5 ? warm : calm;
    return {
      dance: list[(turn + at * 3) % list.length] ?? "cheer",
      id: 400 + match.venue * 40 + at,
      x,
      yaw: Math.atan2(ringX - x, ringZ - z),
      z,
    };
  });
}
