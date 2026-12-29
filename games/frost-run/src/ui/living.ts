import type { EffectName } from "../audio.ts";
import { interludeTicks, perRound } from "../rules/constants.ts";
import { leads } from "../rules/leads.ts";
import { totals } from "../rules/round.ts";
import type { RunState } from "../rules/types.ts";
import { faceOn } from "../screen/portrait.ts";
import { heroWords } from "../words.ts";
import type { Deal } from "./deal.ts";
import { createHelp } from "./lost.ts";
import { type Device, minuteOf, runMark } from "./seal/sealed.ts";
import { createSigns, type Where } from "./signs.ts";
import { createSpeech, type Hand } from "./speech.ts";
import { createTelling } from "./telling.ts";

// Everything on the page that keeps the player company, joined up: the hero that speaks, the buttons drawn on things, the marks for what is
// coming, the help for whoever is lost, and the cards. Nothing here reaches the run; it only watches it.
export interface Living {
  readonly begin: (
    lead: number,
    seed: number,
    portrait: HTMLCanvasElement | null,
  ) => void;
  // Watches a frame of a run; says how plainly the treasure that is left should show itself.
  readonly frame: (state: RunState, seconds: number, where: Where) => number;
  readonly earn: (id: string, title: string, state: RunState) => void;
  // Whether the run is to stand still: cards are up between two rounds.
  readonly holds: (state: RunState) => boolean;
  readonly end: () => void;
}

export interface LivingParts {
  readonly deal: Deal;
  readonly device: Device;
  readonly hand: () => Hand;
  readonly sfx: (name: EffectName) => void;
  readonly signs: HTMLElement;
  readonly speech: HTMLElement;
}

// The film between rounds is seen first; the cards are dealt just before the next round would begin.
const dealAt = interludeTicks - 6;

function faceFrom(portrait: HTMLCanvasElement): HTMLCanvasElement | null {
  const face = document.createElement("canvas");
  face.width = face.height = 168;
  face.setAttribute("aria-hidden", "true");
  const pen = face.getContext("2d");
  if (pen === null) return null;
  const across = portrait.height * faceOn.size;
  pen.drawImage(
    portrait,
    portrait.width * faceOn.x - across / 2,
    Math.max(0, portrait.height * faceOn.y - across / 2),
    across,
    across,
    0,
    0,
    face.width,
    face.height,
  );
  return face;
}

export function createLiving(parts: LivingParts): Living {
  const { deal, device, hand, sfx } = parts;
  const speech = createSpeech(parts.speech, hand);
  const telling = createTelling(speech);
  const signs = createSigns(parts.signs, hand);
  const help = createHelp();
  let run = 0;
  let full = "";
  let dealt = -1;
  return {
    begin(lead, seed, portrait) {
      const id = leads[lead]?.id ?? "pip";
      run = runMark(seed);
      full = "";
      dealt = -1;
      const voice = [`${id}Low`, `${id}Mid`, `${id}High`] as const;
      speech.speaker({
        face: portrait === null ? null : faceFrom(portrait),
        name: heroWords[id].name,
        voice: (syllable) => sfx(voice[syllable % 3] ?? voice[0]),
      });
      telling.begin(id);
      help.reset();
      signs.clear();
      deal.reset();
    },
    earn(id, title, state) {
      const sum = totals(state.tallies);
      deal.win({
        entry: {
          at: minuteOf(Date.now()),
          card: id,
          crystals: sum.crystal,
          device,
          eggs: sum.egg,
          keys: sum.key,
          lead: state.lead,
          round: state.round,
          run,
          score: state.score,
        },
        title,
      });
    },
    end() {
      signs.clear();
      speech.quiet();
    },
    frame(state, seconds, where) {
      if (deal.isOpen()) {
        signs.clear();
        return 0;
      }
      const { bright, goal, level, say } = help.update(state, seconds);
      telling.watch(state, say);
      speech.update(seconds * 1000);
      signs.update(state, where, level >= 2 ? goal : null);
      // A chime as each lantern fills.
      const tally = state.tallies[state.round];
      const kinds = (["crystal", "egg", "key"] as const).filter(
        (kind) => tally?.[kind] === perRound[kind],
      );
      const now = `${String(state.round)}${kinds.join("")}`;
      if (now !== full && kinds.length > 0 && now.length > full.length)
        sfx("lantern");
      full = now;
      return bright;
    },
    holds(state) {
      if (state.phase !== "interlude") return false;
      if (state.tick - state.phaseTick < dealAt) return false;
      if (dealt !== state.round) {
        dealt = state.round;
        deal.open(() => undefined);
      }
      return deal.isOpen();
    },
  };
}
