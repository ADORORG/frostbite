import { byInput } from "@frostbite/game-sdk/touch";

import { ticksPerSecond } from "../rules/constants.ts";
import { vaultDue } from "../rules/loft.ts";
import { momentOf } from "../rules/moments.ts";
import { mayCarry } from "../rules/carry.ts";
import { flutePieces, relicNames } from "../rules/relics.ts";
import { countOf, has } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import type { Find } from "../script/finds.ts";
import { momentWords, relicPack, relicWords } from "../script/relics.ts";
import { element } from "./elements.ts";

// The relics on the page: their count and list in the backpack (each one found named with what it does, the rest a question mark); the
// Dragon Flute's button by the potions, hidden until a piece is found, counting its pieces, then glowing to be played (Z, or a tap), brighter than anything on the screen while it would open the way to the secret garden, then
// dim with the seconds it must rest; and the caption each of the Depths' moments plays under. All of it from the run's state.
export interface RelicShelf {
  show(state: PlayState): void;
}

export function createRelicShelf(look: (find: Find) => void): RelicShelf {
  const count = element("pack-relic-count", "strong");
  const list = element("pack-relics", "ul");
  const flute = element("flute", "p");
  const word = element("flute-word", "strong");
  const caption = element("moment", "p");
  element("pack-relics-head", "p").textContent = relicPack.head;
  let listed = -1;
  let fluteKey = "";
  let momentKey = "";
  return {
    show(state) {
      if (state.relics !== listed) {
        listed = state.relics;
        count.textContent = `${String(countOf(state.relics))}/13`;
        list.replaceChildren(
          ...relicNames.map((relic, index) => {
            const item = document.createElement("li");
            const found = has(state.relics, index);
            item.dataset.found = String(found);
            if (found) {
              const held = document.createElement("button");
              held.type = "button";
              held.className = "pack-look";
              held.textContent = relicWords[relic].name;
              held.addEventListener("click", () => look(relic));
              item.append(held);
              const does = document.createElement("small");
              does.textContent = relicWords[relic].does;
              item.append(does);
            } else item.textContent = relicPack.missing;
            return item;
          }),
        );
      }
      const pieces = countOf(state.relics & flutePieces);
      const resting = Math.ceil(state.callRest / ticksPerSecond);
      const mode = vaultDue(state)
        ? "secret"
        : pieces < 4
          ? "pieces"
          : resting > 0
            ? "resting"
            : mayCarry(state)
              ? "carry"
              : "ready";
      const text =
        mode === "pieces"
          ? `${String(pieces)}/4`
          : mode === "resting"
            ? `${String(resting)}s`
            : byInput(
                "Z",
                mode === "secret"
                  ? "SECRET"
                  : mode === "carry"
                    ? "FLY"
                    : "CALL",
              );
      const key = `${mode}|${text}`;
      if (key !== fluteKey) {
        fluteKey = key;
        flute.hidden = pieces === 0;
        flute.dataset.state = mode;
        word.textContent = text;
        flute.setAttribute(
          "aria-label",
          mode === "secret"
            ? `${relicPack.flute}: ${relicPack.secret}`
            : mode === "ready" || mode === "carry"
              ? `${relicPack.flute}: ${relicPack.ready}`
              : `${relicPack.flute}: ${mode === "resting" ? relicPack.resting : text}`,
        );
      }
      const moment = momentOf(state);
      const now =
        moment === "none" ? "" : `${moment}|${String(state.momentAt)}`;
      if (now !== momentKey) {
        momentKey = now;
        const words = momentWords[moment];
        caption.hidden = words === undefined;
        if (words !== undefined) {
          caption.textContent = words;
          // Its animation plays again from the start.
          caption.classList.remove("moment");
          void caption.offsetWidth;
          caption.classList.add("moment");
        }
      }
    },
  };
}
