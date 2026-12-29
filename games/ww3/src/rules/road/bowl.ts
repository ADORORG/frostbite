import { stepInt } from "@frostbite/game-sdk/seeded";

import { noDirection } from "./dance.ts";
import { startDrill } from "./drills.ts";
import type { Drill } from "./types.ts";

// A game of H.O.V.E.R. in the Hover Park's bowl against one of its three riders. Riding back and forth, each rider comes up to a lip in
// turn, every lipEvery ticks. Round by round one sets a trick at their lip (the rider on even rounds, the player on odd): a trick is a
// button (Strike a flip, Grapple a grab, Special a spin) with the stick held one way or let go, pressed while the board hangs at the
// lip. If the setter lands it, the other must land the same trick at their next lip or take a letter. Spell HOVER and you lose; after
// ten rounds, fewer letters wins, and a tie goes to the local. Better riders land more of their own tricks and copy more of the
// player's, and a trick with the stick held is harder to copy. The drill holds it: zone the rider, at the lip on now, score the rider's
// letters, misses the player's, cue the trick the next lip must land (or -1), code a log of every lip (the trick, plus 36 if landed,
// plus 72 if it was the player's).

export const bowlGym = 10;
export const lipEvery = 45;
export const lipWindow = 6;
export const rounds = 10;
export const letters = 5;
export const hover = "HOVER";
// Each rider's odds, in tenths, of landing a trick they set and of landing one the player set (less two if the stick is held).
export const landOwn = [6, 7, 8] as const;
export const copyOdds = [6, 7, 8] as const;
const lead = 30;
const tricks = [noDirection, 0, 2, 4, 6] as const;

// The tick of a lip, and whose it is: the setter's first in each round, then the other's.
export const lipTick = (lip: number): number => lead + lip * lipEvery;
export const playersLip = (lip: number): boolean =>
  (Math.floor(lip / 2) % 2 === 1) === (lip % 2 === 0);

export function startBowl(rider: number, seed: number): Drill {
  const drill = startDrill(bowlGym, seed);
  drill.zone = rider;
  drill.at = 0;
  drill.cue = -1;
  drill.cueAt = 0;
  drill.code = [];
  return drill;
}

const roll = (drill: Drill, below: number): number => {
  const next = stepInt(drill.rng, below);
  drill.rng = next.state;
  return next.value;
};

export const bowlOver = (drill: Drill): boolean =>
  drill.score >= letters || drill.misses >= letters || drill.at >= rounds * 2;

export const bowlWon = (drill: Drill): boolean =>
  drill.misses < letters &&
  (drill.score >= letters || drill.score > drill.misses);

// A lip settled: who rode it, the trick, whether it landed. A setter who lands it sets the trick the other must land; a trick the
// other was set and missed is a letter.
function settle(
  drill: Drill,
  player: boolean,
  trick: number,
  landed: boolean,
): void {
  const setting = drill.at % 2 === 0;
  if (trick >= 0)
    drill.code.push(trick + (landed ? 36 : 0) + (player ? 72 : 0));
  if (setting) drill.cue = landed ? trick : -1;
  else {
    if (drill.cue >= 0 && !landed) {
      if (player) drill.misses += 1;
      else drill.score += 1;
    }
    drill.cue = -1;
  }
  drill.at += 1;
}

// The rider at their lip: their own trick when setting, the player's when following.
function riderLip(drill: Drill): void {
  const odds = landOwn[drill.zone] ?? 6;
  if (drill.at % 2 === 0) {
    const trick = (tricks[roll(drill, tricks.length)] ?? noDirection) * 4;
    settle(drill, false, trick + roll(drill, 3), roll(drill, 10) < odds);
    return;
  }
  if (drill.cue < 0) return settle(drill, false, -1, true);
  const held = drill.cue >> 2 !== noDirection ? 2 : 0;
  const copy = (copyOdds[drill.zone] ?? 6) - held;
  settle(drill, false, drill.cue, roll(drill, 10) < copy);
}

// One tick of the game: the rider rides their lip when it comes; the player's lip, if they let it pass, is a bail (a letter when they
// had a trick to land). True once it is over.
export function bowlTick(drill: Drill): boolean {
  drill.tick += 1;
  while (!bowlOver(drill)) {
    const at = lipTick(drill.at);
    if (!playersLip(drill.at)) {
      if (drill.tick < at) break;
      riderLip(drill);
    } else if (drill.at % 2 === 1 && drill.cue < 0)
      settle(drill, true, -1, true);
    else if (drill.tick > at + lipWindow) settle(drill, true, -1, false);
    else break;
  }
  return bowlOver(drill);
}

// A trick pressed at the player's lip: setting, any trick lands; following, only the trick set does.
export function bowlPress(drill: Drill, button: number, stick: number): void {
  if (bowlOver(drill) || !playersLip(drill.at)) return;
  if (Math.abs(drill.tick - lipTick(drill.at)) > lipWindow) return;
  const trick = stick * 4 + button;
  settle(drill, true, trick, drill.at % 2 === 0 || trick === drill.cue);
}
