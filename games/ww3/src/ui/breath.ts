import {
  breathAt,
  breathEvery,
  breaths,
  breathWindow,
} from "../rules/road/flow.ts";
import type { Drill } from "../rules/road/types.ts";
import { el } from "./dom.ts";
import { townWords } from "./town-words.ts";

// The meditation on the HUD: a circle that swells as the breath comes in and settles as it goes out, glowing when the breath turns (the
// moment to press), the words for in or out, and a bead for each of the six breaths, gold for the ones caught on time.

export function breathView(drill: Drill): HTMLElement {
  const made = el("div", "breath");
  const next = breathAt(Math.min(drill.at, breaths - 1));
  const into = (drill.tick % (breathEvery * 2)) / breathEvery;
  const swell = into < 1 ? into : 2 - into;
  const circle = el(
    "div",
    Math.abs(drill.tick - next) <= breathWindow ? "lung turn" : "lung",
  );
  circle.style.transform = `scale(${(0.55 + swell * 0.45).toFixed(3)})`;
  const beads = el("p", "beads");
  for (let at = 0; at < breaths; at += 1)
    beads.append(
      el(
        "span",
        at < drill.at ? (at < drill.score ? "caught" : "missed") : "",
        "●",
      ),
    );
  made.append(
    circle,
    el("p", "cue", into < 1 ? townWords.inhale : townWords.exhale),
    beads,
    el("p", "", townWords.breathe),
  );
  return made;
}
