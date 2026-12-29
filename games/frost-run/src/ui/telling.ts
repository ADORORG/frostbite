import type { LeadId } from "../rules/leads.ts";
import { ticksPerSecond } from "../rules/constants.ts";
import type { Happening, RunState } from "../rules/types.ts";
import { type Cue, type Hint, hints, lines } from "../script/lines.ts";
import type { Speech } from "./speech.ts";

// When the hero speaks, and what about. It feels something about what has just happened; it says each new trick once, as its round begins;
// and it wonders aloud when the player seems lost. Danger is urgent, and what has been said once in a run is not said again.
const cues: Readonly<Partial<Record<Happening["kind"], Cue>>> = {
  cage: "cage",
  crate: "crate",
  "free-hit": "lucky",
  grow: "grow",
  hit: "hit",
  plunge: "splash",
  splash: "splash",
  vision: "vision",
};

export interface Telling {
  readonly begin: (lead: LeadId) => void;
  readonly watch: (state: RunState, hint: Hint | null) => void;
}

export function createTelling(speech: Speech): Telling {
  let lead: LeadId = "pip";
  let seen = -1;
  let phase = "";
  const said = new Set<string>();
  const once = (what: string, say: () => void): void => {
    if (said.has(what)) return;
    said.add(what);
    say();
  };
  const feel = (cue: Cue, urgent = false, light = false): void =>
    void speech.say({
      light,
      mood: urgent ? "urgent" : "calm",
      text: lines[lead][cue],
    });
  const teach = (hint: Hint): void =>
    once(`hint-${hint}`, () => void speech.say({ text: hints[hint] }));
  return {
    begin(next) {
      lead = next;
      seen = -1;
      phase = "";
      said.clear();
      speech.quiet();
    },
    watch(state, hint) {
      const now = `${state.phase}${String(state.round)}`;
      // (Once the banner has been read, for one thing is said at a time.)
      const waited =
        state.phase === "play" ? 150 : state.phase === "interlude" ? 96 : 0;
      if (now !== phase && state.tick - state.phaseTick >= waited) {
        phase = now;
        const cleared = state.tallies[state.round]?.cleared === true;
        if (state.phase === "interlude") {
          speech.quiet();
          feel(cleared ? "cleared" : "timeUp");
        } else if (state.phase === "over") {
          speech.quiet();
          feel(state.won ? "won" : "lost");
        } else if (state.round === 0) feel("begin");
        else teach(state.round === 1 ? "learnSound" : "learnPowers");
      }
      for (const { detail, kind, seq } of state.happenings) {
        if (seq <= seen) continue;
        seen = seq;
        const cue = kind === "take" && detail === 1 ? "egg" : cues[kind];
        if (cue === undefined || state.phase !== "play") continue;
        once(`${cue}`, () =>
          feel(cue, cue === "hit" || cue === "splash", true),
        );
      }
      if (state.phase !== "play" || now !== phase) return;
      if (state.round === 0 && state.snowballs.length > 0) teach("snowball");
      if (state.timeLeft < 12 * ticksPerSecond)
        once(`late${String(state.round)}`, () => feel("late", true));
      if (hint !== null) teach(hint);
    },
  };
}
