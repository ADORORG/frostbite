import type { EffectName } from "./audio.ts";
import { nextStep } from "./sound/steps.ts";
import type { News } from "./page/news.ts";
import { relicNames } from "./rules/relics.ts";
import { relicWords } from "./script/relics.ts";
import {
  clues,
  comboWord,
  scrollClues,
  skillUp,
  skillWords,
  toasts,
} from "./script/lines.ts";

// What the player hears for each piece of news (some news is only seen).
export function soundOf(news: News): EffectName | null {
  switch (news.kind) {
    case "brazier":
    case "crossing":
      return "brazier";
    case "rune":
      return "rune";
    case "egg":
      return "egg";
    case "heart":
      return "rumble";
    case "shard":
    case "potion":
      return "shard";
    case "plasma":
      return "plasma";
    case "charged":
      return "charged";
    case "nova":
      return "nova";
    case "hurt":
      return "hurt";
    case "hatched":
      return "hatch";
    case "vine":
      return "brazier";
    case "trap":
      return "fire";
    case "wall":
      return "crumble";
    case "combo":
    case "skill":
      return "charged";
    case "scroll":
      return "scroll";
    case "relic":
      return "relic";
    case "banana":
      return "banana";
    case "bunch":
      return "coins";
    case "satchel":
      return null;
    case "aftershock":
      return "aftershock";
    case "moment":
      switch (news.moment) {
        case "call":
          return "call";
        case "shake":
          return "quake";
        case "read":
        case "scroll":
        case "ring":
        case "seal":
        case "inscription":
          return null;
        default:
          return "charged";
      }
    case "step":
      return nextStep(news.ground);
    case "landed":
      return news.ground === "water" ? "splash" : "land";
    case "snare":
    case "chain":
      return "chain";
    case "slam":
      return "slam";
    case "smashed":
      return "smashed";
    case "fell":
      return "fell";

    default:
      return null;
  }
}

// What the player reads for each piece of news: a toast, or (for a rune stone or a clue scroll) its clue; footsteps, plasma and the
// hatching say nothing.
export function wordsOf(news: News): {
  readonly clue?: string;
  readonly toast?: string;
} {
  switch (news.kind) {
    case "rune":
      return { clue: clues[news.index] ?? "" };
    case "scroll":
      return { clue: scrollClues[news.index] ?? "" };
    case "relic": {
      const words = relicWords[relicNames[news.index] ?? "mouthpiece"];
      return { clue: `${words.name}: ${words.does}` };
    }
    case "moment":
    case "banana":
      return {};
    case "combo":
      return { toast: `${comboWord} x${String(news.chain)}!` };
    case "skill":
      return {
        toast: `${skillWords[news.skill]} ${skillUp}: ${String(news.level)}`,
      };
    case "step":
    case "landed":
    case "aftershock":
    case "chain":
    case "fell":
    case "plasma":
    case "hatched":
      return {};
    default:
      return { toast: toasts[news.kind] };
  }
}
