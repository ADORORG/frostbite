import type { EffectName } from "./audio.ts";
import type { News } from "./page/news.ts";
import { clues, scrollClues, toasts } from "./script/lines.ts";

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
    case "trap":
      return "fire";
    case "wall":
      return "crumble";
    case "scroll":
      return "scroll";
    case "step":
      return news.ground === "water"
        ? "splash"
        : news.ground === "stone"
          ? "stepStone"
          : news.ground === "gravel"
            ? "stepGravel"
            : "stepSoft";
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
    case "step":
    case "plasma":
    case "hatched":
      return {};
    default:
      return { toast: toasts[news.kind] };
  }
}
