import { byInput } from "@frostbite/game-sdk/touch";

import type { EffectName } from "../audio.ts";
import { dropNames, type Scene } from "../encore.ts";
import type { PlayState } from "../rules/types.ts";
import {
  dropLines,
  dropsDone,
  elderLines,
  encoreHints,
  encoreWords,
} from "../script/credits.ts";
import type { Line } from "../script/speech.ts";
import { deedsOf, fillCredits } from "./credits.ts";
import { element } from "./elements.ts";
import { writeWithCaps } from "./keycaps.ts";

// The page after the end: the credits and the player's deeds rolling at one side; what there is to do with the ancient dragon; what either
// of them says; how many of Defu's surprises are found; and the way back to the dragons, or straight into another run.
export interface After {
  begin(state: PlayState, best: number, newBest: boolean, star: string): void;
  end(): void;
  // Shows the scene; what somebody has just said, if anybody has.
  show(scene: Scene): Line | null;
}

export function createAfter(
  sfx: (effect: EffectName) => void,
  choose: () => void,
  again: () => void,
): After {
  const box = element("after", "section");
  const roll = element("credits-roll", "div");
  const hint = element("after-hint", "p");
  const found = element("after-found", "p");
  const fresh = element("after-dragon", "button");
  const once = element("after-again", "button");
  fresh.textContent = encoreWords.dragon;
  once.textContent = encoreWords.again;
  fresh.addEventListener("click", choose);
  once.addEventListener("click", again);
  let last: Scene | null = null;
  let hinted = "";
  const waiting: Line[] = [];
  return {
    begin(state, best, newBest, star) {
      fillCredits(roll, deedsOf(state, best, newBest), star);
      last = null;
      waiting.length = 0;
      box.hidden = false;
      // The roll begins again from the bottom.
      roll.classList.remove("rolling");
      void roll.offsetWidth;
      roll.classList.add("rolling");
    },
    end() {
      box.hidden = true;
    },
    show(scene) {
      const before = last;
      last = scene;
      const [keyboard, touch] = encoreHints[scene.mood];
      const text = byInput(keyboard, touch);
      if (text !== hinted) {
        hinted = text;
        writeWithCaps(hint, text);
      }
      hint.hidden = text === "";
      const count = dropNames.filter((_, k) => (scene.got >> k) & 1).length;
      found.textContent = `${encoreWords.surprises}: ${String(count)}/${String(dropNames.length)}`;
      if (before === null) return null;
      if (scene.mood !== before.mood) {
        if (scene.mood === "fire") sfx("elderRoar");
        else if (scene.mood === "laugh") sfx("elderLaugh");
        else if (scene.mood !== "rest") sfx("elder");
      }
      if (scene.got !== before.got) {
        sfx("stash");
        dropNames.forEach((name, k) => {
          if ((((scene.got & ~before.got) >> k) & 1) === 0) return;
          waiting.unshift(dropLines[name]);
          if (name === "sack") sfx("coinRainA");
        });
        if (count === dropNames.length) waiting.push(dropsDone);
      }
      if (scene.said > before.said) {
        const said = elderLines[(scene.said - 1) % elderLines.length];
        if (said !== undefined) waiting.push(said);
      }
      return waiting.shift() ?? null;
    },
  };
}
