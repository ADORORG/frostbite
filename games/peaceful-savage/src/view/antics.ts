import type { HeroId } from "../rules/constants.ts";
import { type Acting, being, moving } from "./acting.ts";
import { danceOf, type MoveName, moveOf, waveOf } from "./body/moves.ts";
import {
  clapping,
  feeling,
  type Quiet,
  singing,
  sitting,
  tracing,
} from "./body/quiet.ts";

// What each of the family gets up to when nobody is going anywhere: a wave at whoever is watching, a song, a clap, a stretch, exercises,
// air drums, sitting down to breathe. Each has their own, one after another with a rest between, and every so often all of them do one
// together. Seen only: it changes nothing in the run, and ends the moment anyone moves.
type Antic = (hero: HeroId, since: number, legs: number) => Acting;

const quietly =
  (
    pose: (since: number, legs: number) => Quiet,
    more: Partial<Acting> = {},
  ): Antic =>
  (_hero, since, legs) => ({
    arms: true,
    expression: "calm",
    ...pose(since, legs),
    ...more,
  });
const move =
  (name: MoveName): Antic =>
  () =>
    moving(name);

const clap = quietly(clapping, { expression: "smile" });
const sing = quietly(singing, { expression: "smile", singing: true });
const sit = quietly(sitting, { shut: true });
const breathe = quietly(feeling, { shut: true });
const trace = quietly(tracing);
const dance: Antic = (hero) => moving(danceOf[hero]);
const wave: Antic = (hero) => moving(waveOf[hero]);

const own: Readonly<Record<HeroId, readonly Antic[]>> = {
  ali: [
    wave,
    move("slow"),
    clap,
    move("yawn"),
    breathe,
    move("squats"),
    dance,
    move("laugh"),
    sit,
  ],
  heerah: [
    wave,
    sing,
    move("sun"),
    breathe,
    dance,
    clap,
    move("yawn"),
    sing,
    move("cheer"),
  ],
  kai: [
    wave,
    move("drums"),
    sit,
    move("groove"),
    trace,
    move("twists"),
    dance,
    move("yawn"),
    move("jacks"),
  ],
  zora: [
    wave,
    clap,
    move("hop"),
    move("peek"),
    dance,
    trace,
    move("jacks"),
    sing,
    move("swing"),
    sit,
  ],
};
// What they all do together, each time it comes round.
const together: readonly Antic[] = [dance, clap, breathe, move("jacks")];

// How long each turn lasts, how much of it is a rest at its end, and how many turns of their own before one together.
const turn = 9;
const pause = 1.6;
const turns = 4;
// How long after everyone stops the first begins, and each of the others after that.
export const settles = 4;
const after = 1.3;

// What one of them is up to, `still` seconds after everyone stopped: null while they simply stand. `place` is theirs among the ones there
// (the lead first).
export function anticOf(
  hero: HeroId,
  still: number,
  place: number,
  legs: number,
): Acting | null {
  const since = still - settles;
  if (since < 0) return null;
  const round = Math.floor(since / turn);
  const shared = round % (turns + 1) === turns;
  const within = (since % turn) - (shared ? 0 : place * after);
  if (within < 0 || since % turn > turn - pause) return null;
  const list = own[hero];
  const mine = round - Math.floor(round / (turns + 1));
  const antic = shared
    ? together[Math.floor(round / (turns + 1)) % together.length]
    : list[mine % list.length];
  return antic?.(hero, within, legs) ?? null;
}

// The line-up before anyone leads: the one stepped forward waves, then shows what they are like; the others watch, or stretch.
export function lineUpOf(
  hero: HeroId,
  since: number,
  chosen: boolean,
  legs: number,
): Acting {
  const mood = chosen ? (hero === "kai" ? "smirk" : "smile") : "calm";
  if (chosen && since < moveOf(waveOf[hero]).seconds)
    return moving(waveOf[hero], mood);
  return anticOf(hero, since, chosen ? 0 : 3, legs) ?? being(mood);
}
