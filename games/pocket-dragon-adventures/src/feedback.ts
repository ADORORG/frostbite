import type { EffectName } from "./audio.ts";
import type { News } from "./page/news.ts";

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
    default:
      return null;
  }
}
