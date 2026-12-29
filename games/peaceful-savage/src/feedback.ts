import type { EffectName } from "./audio.ts";
import { things } from "./rules/things.ts";
import type { News, NewsKind } from "./rules/types.ts";
import { voices } from "./sound/around.ts";

// What the player hears when something happens in the run: one effect for each kind of news the rules give (or nothing, for a step that
// the screen already shows).
const sounds: Readonly<Partial<Record<NewsKind, EffectName>>> = {
  "beat-good": "good",
  "beat-miss": "miss",
  "beat-perfect": "beat",
  "breath-in": "breathIn",
  "breath-miss": "miss",
  "breath-out": "breathOut",
  clue: "gather",
  deck: "gather",
  drawer: "found",
  found: "found",
  healed: "healed",
  jackets: "woven",
  lamp: "lamp",
  level: "level",
  lit: "lit",
  made: "made",
  mastered: "level",
  mirror: "healed",
  pancakes: "gather",
  plasma: "plasma",
  power: "level",
  reflected: "healed",
  relic: "gather",
  rise: "rise",
  sparky: "sparky",
  thing: "thing",
  thread: "gather",
  touch: "touch",
  tricked: "tricked",
  vision: "vision",
};

type Voice = keyof typeof voices;
const isVoice = (name: string): name is Voice => name in voices;

// A thing that is touched answers in its own voice.
export function soundOf(
  news: Pick<News, "detail" | "kind">,
): EffectName | null {
  if (news.kind === "thing") {
    const name = `thing-${things[Number(news.detail)]?.id ?? ""}`;
    if (isVoice(name)) return name;
  }
  return sounds[news.kind] ?? null;
}
