import { momentOf } from "../../rules/moments.ts";
import { inScene } from "../../rules/guide.ts";
import { snared } from "../../rules/snare.ts";
import { mayCarry } from "../../rules/carry.ts";
import { allTraps, rooms } from "../../rules/level.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Line } from "../../script/speech.ts";
import { carryLine, visions } from "../../script/talk.ts";
import { type Happening, happened } from "./events.ts";
import { createPrompting } from "./prompting.ts";
import { secondly, secondNudge } from "./second.ts";
import { inGallery, nudgeOf, secretNear, sightOf } from "./sights.ts";

// The dragon's running remarks. It answers what happens; beside something it could use, it says at once what to press (`prompting.ts`); it
// names what it sees for the first time and the rooms it comes into; it says when dragon vision would help, and where; and left standing
// about, it says what is still to do. What happens comes first, then what to press, which may break in on small talk; and it leaves a breath
// between one remark and the next, so it is company and not chatter.
export interface Remarks {
  // What to say now, if anything; `quiet` is whether nothing is being said, `idle` whether nothing is that may not be broken in on by
  // what to press, and `time` the page's clock.
  next(
    before: PlayState,
    after: PlayState,
    time: number,
    quiet: boolean,
    idle?: boolean,
  ): Happening | null;
  clear(): void;
}

// How long it stands about before it is nudged; and the breath it leaves after a remark, after what happened and after anything else.
const nudgeAfter = 14_000;
const breath = { calm: 2_600, happened: 350 } as const;
// It says its first words of all before any of these (ticks into the run).
const settled = 240;
// How long something that happened is worth speaking of, if something else was being said.
const fresh = 5_000;

export function createRemarks(): Remarks {
  const said = new Set<string>();
  const prompting = createPrompting();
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

  // Whenever the flute can call somebody to carry it, on the way out: a little way in, and again each time the flute has rested.
  const carrying = (state: PlayState) =>
    mayCarry(state) && state.x < rooms.fireRun.x1
      ? once(`carry${String(state.calls)}`, carryLine, true)
      : null;

  return {
    clear() {
      said.clear();
      prompting.clear();
      waiting = null;
      quietSince = 0;
      stillSince = 0;
      nudged = 0;
      visionSaid = 0;
      rested = 0;
    },
    next(before, after, time, quiet, idle = quiet) {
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
      if (busy) return null;
      const press = prompting.next(
        after,
        time,
        idle && waiting === null && after.tick >= settled,
      );
      if (press !== null) return press;
      if (!quiet) return null;
      if (waiting !== null && time - quietSince >= breath.happened) {
        const { until, what: due } = waiting;
        waiting = null;
        if (time < until) return due;
      }
      if (after.tick < settled) return null;
      const carry = carrying(after);
      if (carry !== null) return carry;
      const vision = seeing(before, after, time);
      if (vision !== null) return vision;
      if (time - quietSince < breath.calm) return null;
      if (after.phase === "escape" || snared(after)) return null;
      const sight = sightOf(after, said);
      if (sight !== null) {
        said.add(sight.key);
        return { ...sight, light: true };
      }
      if (time - stillSince < nudgeAfter || time - nudged < nudgeAfter * 2)
        return null;
      nudged = time;
      const nudge = secondNudge(after) ?? nudgeOf(after);
      return nudge === null
        ? null
        : { key: `nudge:${nudge.key}`, light: true, line: nudge.line };
    },
  };
}
