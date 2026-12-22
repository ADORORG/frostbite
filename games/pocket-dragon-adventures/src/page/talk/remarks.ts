import { eggs, incubator, traps } from "../../rules/level.ts";
import { momentOf } from "../../rules/moments.ts";
import { inScene } from "../../rules/guide.ts";
import { snared } from "../../rules/snare.ts";
import { allTraps } from "../../rules/level.ts";
import type { PlayState } from "../../rules/types.ts";
import { shrineOpen } from "../../rules/world.ts";
import type { HintKey, Line } from "../../script/speech.ts";
import { type PressKey, presses, visions } from "../../script/talk.ts";
import { type Happening, happened } from "./events.ts";
import { meets } from "./meets.ts";
import { close, point } from "./near.ts";
import { secondly, secondNudge } from "./second.ts";
import { inGallery, nudgeOf, secretNear, sightOf } from "./sights.ts";

// The dragon's running remarks. It answers what happens; it names what it sees for the first time and the rooms it comes into; standing
// nine seconds by something it could use, it says just what to press; it says when dragon vision would help, and where; and left
// standing about, it says what is still to do. What happens comes first, and it leaves a breath between one remark and the next, so it is
// company and not chatter.
export interface Remarks {
  // What to say now, if anything; `quiet` is whether nothing is being said, and `time` the page's clock.
  next(
    before: PlayState,
    after: PlayState,
    time: number,
    quiet: boolean,
  ): Happening | null;
  clear(): void;
}

// Nine seconds by a thing before it says what to press, and as long again before it says so once more; how long it stands about before
// it is nudged; and the breath it leaves after a remark, after what happened and after anything else.
export const pressAfter = 9_000;
const nudgeAfter = 14_000;
const breath = { calm: 2_600, happened: 350 } as const;
// It says its first words of all before any of these (ticks into the run).
const settled = 240;
// How long something that happened is worth speaking of, if something else was being said.
const fresh = 5_000;

const pressed: Readonly<Record<PressKey, (state: PlayState) => boolean>> = {
  brazier: (state) => meets.brazier(state),
  cracks: (state) => meets.wall(state),
  egg: (state) => meets.egg(state),
  incubator: (state) =>
    state.phase === "out" && close(state, point(incubator), 2_600),
  nest: (state) =>
    shrineOpen(state) && close(state, point(eggs[2] ?? { x: 0, z: 0 }), 3_600),
  rune: (state) => meets.rune(state),
  trap: (state) =>
    inGallery(state) &&
    state.dark !== allTraps &&
    traps.some((x) => Math.abs(state.x - x) < 2_600),
  vine: (state) => meets.vine(state),
};
// The same thing's first remark, which comes before any word of what to press.
const firstWord: Readonly<Partial<Record<PressKey, HintKey>>> = {
  cracks: "wall",
};
const keys = Object.keys(presses) as readonly string[];
const isPress = (key: string): key is PressKey => key in presses;

export function createRemarks(): Remarks {
  const said = new Set<string>();
  const since = new Map<PressKey, number>();
  const pressSaid = new Map<PressKey, number>();
  let waiting: { readonly what: Happening; readonly until: number } | null =
    null;
  let quietSince = 0;
  let stillSince = 0;
  let nudged = 0;
  let visionSaid = 0;
  let rested = 0;
  const once = (
    key: string,
    line: Line,
    breaksIn = false,
  ): Happening | null => {
    if (said.has(key)) return null;
    said.add(key);
    return { breaksIn, key, line };
  };

  // When, and where, dragon vision is worth opening.
  const seeing = (before: PlayState, state: PlayState, time: number) => {
    const ready = state.vision === 0 && state.visionRest === 0;
    if (before.visionRest > 0 && ready) rested += 1;
    if (!ready || time - visionSaid < 12_000) return null;
    const pick =
      state.phase === "escape"
        ? once("vision:run", visions.run, true)
        : snared(state)
          ? once("vision:snare", visions.snare)
          : inGallery(state) && state.dark !== allTraps
            ? once("vision:lasers", visions.lasers)
            : secretNear(state)
              ? once(`vision:secrets${String(state.broken)}`, visions.secrets)
              : rested > 0
                ? once("vision:ready", visions.ready)
                : null;
    if (pick !== null) visionSaid = time;
    return pick;
  };

  const pressing = (state: PlayState, time: number): Happening | null => {
    let found: Happening | null = null;
    for (const key of keys) {
      if (!isPress(key)) continue;
      if (!pressed[key](state)) {
        since.delete(key);
        continue;
      }
      const from = since.get(key) ?? time;
      since.set(key, from);
      const last = pressSaid.get(key) ?? Number.NEGATIVE_INFINITY;
      const first = firstWord[key];
      if (first !== undefined && time - from < pressAfter) continue;
      if (time - from < pressAfter || time - last < pressAfter * 2) continue;
      if (found === null) {
        pressSaid.set(key, time);
        found = { key: `press:${key}`, line: presses[key] };
      }
    }
    return found;
  };

  return {
    clear() {
      said.clear();
      since.clear();
      pressSaid.clear();
      waiting = null;
      quietSince = 0;
      stillSince = 0;
      nudged = 0;
      visionSaid = 0;
      rested = 0;
    },
    next(before, after, time, quiet) {
      if (!quiet) quietSince = time;
      if (after.x !== before.x || after.z !== before.z || after.way >= 0)
        stillSince = time;
      const what = secondly(before, after) ?? happened(before, after);
      if (what !== null && !said.has(what.key)) {
        said.add(what.key);
        if (what.breaksIn === true) return what;
        waiting = { until: time + fresh, what };
      }
      const busy = momentOf(after) !== "none" || inScene(after);
      if (busy) stillSince = time;
      if (!quiet || busy) return null;
      if (waiting !== null && time - quietSince >= breath.happened) {
        const { until, what: due } = waiting;
        waiting = null;
        if (time < until) return due;
      }
      if (after.tick < settled) return null;
      const vision = seeing(before, after, time);
      if (vision !== null) return vision;
      if (time - quietSince < breath.calm) return null;
      const press = pressing(after, time);
      if (press !== null) return press;
      if (after.phase === "escape" || snared(after)) return null;
      const sight = sightOf(after, said);
      if (sight !== null) {
        said.add(sight.key);
        return sight;
      }
      if (time - stillSince < nudgeAfter || time - nudged < nudgeAfter * 2)
        return null;
      nudged = time;
      const nudge = secondNudge(after) ?? nudgeOf(after);
      return nudge === null
        ? null
        : { key: `nudge:${nudge.key}`, line: nudge.line };
    },
  };
}
