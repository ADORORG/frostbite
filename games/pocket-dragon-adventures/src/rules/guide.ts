import { escapeScene, rockReach, rockWarning } from "./constants.ts";
import { bladeReachZ, bladeZ, jetPhase } from "./hazards.ts";
import { gateShut, gateSpot, snared } from "./snare.ts";
import {
  blades,
  cracks,
  exitLine,
  jets,
  pits,
  portcullis,
  runMiddle,
} from "./level.ts";
import type { PlayState } from "./types.ts";

// The escape, guided: what the next danger on the way out is and what gets the dragon past it, worked out from the run's state alone so
// the page can show it and the world can slow down for it. A rock about to land on the dragon is dodged (step aside, or blast it apart);
// a gap in the floor is hopped and the great drop flown over; a molten crack is hopped; a blade or a burning jet is rolled through; and with nothing in the way the dragon runs west.
export type Cue = "run" | "hop" | "roll" | "dodge" | "fly" | "blast";

export interface Guide {
  readonly cue: Cue;
  // Where the danger is (or, for running, a point on the way out), in millimetres.
  readonly x: number;
  readonly z: number;
  // Whether it is time to do it now.
  readonly now: boolean;
}

// How far ahead the guide looks, and how near a danger must be for it to say "now".
export const guideAhead = 3_500;
export const guideNow = 1_300;
// The first ticks after the escape's opening scene run slowly, so the dragon can get its bearings.
export const guideCalm = 90;

// Whether the escape's opening scene is playing: the world and the dragon hold still while the camera shows the Depths coming down.
export const inScene = (state: PlayState): boolean =>
  state.phase === "escape" && state.tick - state.escapeAt < escapeScene;

// The rock about to land nearest the dragon, if one will land on it.
function rockOver(state: PlayState): Guide | null {
  let best: Guide | null = null;
  let bestLands = Number.POSITIVE_INFINITY;
  for (const rock of state.rocks) {
    const near = Math.hypot(rock.x - state.x, rock.z - state.z);
    if (near < rockReach + 400 && rock.lands < bestLands) {
      bestLands = rock.lands;
      best = {
        cue: "dodge",
        now: rock.lands - state.world <= rockWarning,
        x: rock.x,
        z: rock.z,
      };
    }
  }
  return best;
}

// Whether a jet or blade at `x` (index `index`) is a danger the dragon should roll through now or soon.
function jetLive(state: PlayState, index: number): boolean {
  return jetPhase(index, state.world) !== "resting";
}
function bladeNear(state: PlayState, index: number): boolean {
  return Math.abs(state.z - bladeZ(index, state.world)) < bladeReachZ * 3;
}

// The way out of the sanctum's snare: over the crack, under the gate before it slams (or through it, once it has), over the drop, and on.
function outOfTheSnare(state: PlayState): Guide {
  const [, , crack, drop] = pits;
  const z = gateSpot.z;
  if (crack !== undefined && state.x > crack.x0)
    return {
      cue: "hop",
      now: state.x - crack.x1 < guideNow,
      x: state.x > crack.x1 ? crack.x1 : crack.x0 - 500,
      z,
    };
  if (state.x > portcullis.x0 - 100)
    return {
      cue: gateShut(state) ? "blast" : "run",
      now: gateShut(state),
      x: gateSpot.x,
      z,
    };
  return {
    cue: "fly",
    now: drop !== undefined && state.x - drop.x1 < guideNow,
    x: (drop?.x0 ?? state.x) - 600,
    z,
  };
}

export function guideOf(state: PlayState): Guide | null {
  if (snared(state)) return outOfTheSnare(state);
  if (state.phase !== "escape" || inScene(state)) return null;
  const rock = rockOver(state);
  if (rock !== null) return rock;
  const ahead = (x: number): number => state.x - x;
  const found: Guide[] = [];
  pits.slice(0, 2).forEach((pit, index) => {
    const gap = ahead(pit.x1);
    if (gap > pit.x0 - pit.x1 && gap < guideAhead)
      found.push({
        cue: index === 0 ? "hop" : "fly",
        now: gap < guideNow,
        x: gap > 0 ? pit.x1 : pit.x0 - 600,
        z: runMiddle,
      });
  });
  cracks.forEach(([from, to]) => {
    const gap = ahead(to);
    if (gap > from - to && gap < guideAhead)
      found.push({ cue: "hop", now: gap < guideNow, x: to, z: state.z });
  });
  jets.forEach((x, index) => {
    const gap = ahead(x);
    if (gap > -300 && gap < guideAhead && jetLive(state, index))
      found.push({ cue: "roll", now: gap < guideNow, x, z: runMiddle });
  });
  blades.forEach((x, index) => {
    const gap = ahead(x);
    if (gap > -300 && gap < guideAhead && bladeNear(state, index))
      found.push({
        cue: "roll",
        now: gap < guideNow,
        x,
        z: bladeZ(index, state.world),
      });
  });
  const nearest = found.sort((a, b) => ahead(a.x) - ahead(b.x))[0];
  return (
    nearest ?? {
      cue: "run",
      now: false,
      x: Math.max(exitLine, state.x - guideAhead),
      z: runMiddle,
    }
  );
}

// Whether the world slows for the dragon in the escape: through the opening scene and the moments after it, and whenever a danger is
// upon it.
export function guidedSlow(state: PlayState): boolean {
  if (snared(state))
    return state.world - state.snareAt < 12 || (guideOf(state)?.now ?? false);
  if (state.phase !== "escape") return false;
  if (state.tick - state.escapeAt < escapeScene + guideCalm) return true;
  const guide = guideOf(state);
  return guide !== null && guide.now;
}
