import { kartMoment, momentTicks } from "../rules/moments.ts";
import { novaCost, ticksPerSecond } from "../rules/constants.ts";
import { plasmaLeft } from "../rules/plasma.ts";
import { allRelics, fluteWhole } from "../rules/relics.ts";
import { allScrolls, allWalls } from "../rules/secrets.ts";
import type { PlayState } from "../rules/types.ts";
import { type TrophyId, isTrophy } from "../script/cards.ts";

// The cards won for what no milestone marks: each step up of a skill, the flute made whole, the first full bar of plasma, every secret of
// the Depths, the drive to the Lair (with its time), and the first quest finished (the second's are given as the run ends, `page/winnings.ts`). Worked out from the run as it goes by, state after state.
export interface Trophy {
  readonly id: TrophyId;
  // The card's own time (seconds), when it is not the run's.
  readonly seconds?: number;
}

// More ticks between two states than this and it is not one run going on.
const leap = 90;
const skills = ["wings", "speed", "sight"] as const;
const secretsFound = (state: PlayState): boolean =>
  state.broken === allWalls &&
  state.scrolls === allScrolls &&
  state.relics === allRelics;
const novaFull = (state: PlayState): boolean => plasmaLeft(state) >= novaCost;

// What has just been won between two states of a run.
export function trophiesOf(
  before: PlayState,
  after: PlayState,
): readonly TrophyId[] {
  const won: TrophyId[] = [];
  skills.forEach((skill, k) => {
    for (
      let level = (before.felt[k] ?? 0) + 1;
      level <= (after.felt[k] ?? 0);
      level += 1
    ) {
      const id = `${skill}-${String(level)}`;
      if (isTrophy(id)) won.push(id);
    }
  });
  const newly = (id: TrophyId, now: (state: PlayState) => boolean): void => {
    if (now(after) && !now(before)) won.push(id);
  };
  newly("flute-whole", fluteWhole);
  newly("nova-bar", novaFull);
  newly("all-secrets", secretsFound);
  newly("quest-one", (state) => state.bornTick >= 0);
  return won;
}

// Watches a run: told each state as it is shown, it says what has been won. The kart is timed from when it is let go to the Lair's door
// (from the start again, if the drive is).
export function watchTrophies(): (state: PlayState) => readonly Trophy[] {
  let last: PlayState | null = null;
  let from = 0;
  let along = 0;
  return (state) => {
    const before = last;
    last = state;
    // (Another run, or one taken up from somewhere else: there is nothing to compare.)
    const on = state.tick - (before?.tick ?? 0);
    if (before === null || on <= 0 || on > leap) return [];
    const won: Trophy[] = trophiesOf(before, state).map((id) => ({ id }));
    const now = state.chase?.s ?? 0;
    if (state.phase === "chase") {
      if (before.phase !== "chase" || now < along)
        from =
          state.moment === kartMoment
            ? state.momentAt + (momentTicks[kartMoment] ?? 0)
            : state.tick;
      along = now;
    } else if (before.phase === "chase" && state.phase === "lair")
      won.push({
        id: "kart-time",
        seconds: Math.max(1, Math.round((state.tick - from) / ticksPerSecond)),
      });
    return won;
  };
}
