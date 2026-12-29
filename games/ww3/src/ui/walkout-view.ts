import {
  beat,
  catwalkCool,
  ramp,
  styleCap,
  walkoutTicks,
} from "../rules/road/walkout.ts";
import type { Drill } from "../rules/road/types.ts";
import { el } from "./dom.ts";
import { walkoutWords } from "./town-words.ts";

// The walkout on the HUD: the clock line (the seconds left and the style so far), the beat (four lights, the one now lit, and the moves
// that score on it), the style meter with CAT WALK's mark, and how far down to the ring.

export function walkoutClock(drill: Drill): string {
  const left = Math.max(0, Math.ceil((walkoutTicks - drill.tick) / 30));
  return `${walkoutWords.title} · ${String(left)}s · ${walkoutWords.style} ${String(drill.score)}`;
}

export function walkoutView(drill: Drill): HTMLElement {
  const box = el("div", "walkout-view");
  const beats = el("p", "beats");
  const now = Math.floor(drill.tick / beat) % 4;
  for (let at = 0; at < 4; at += 1)
    beats.append(el("i", at === now ? "beat on" : "beat"));
  const meter = el("div", "style-meter");
  const fill = el("i", drill.score >= catwalkCool ? "style cool" : "style");
  fill.style.width = `${String((100 * drill.score) / styleCap)}%`;
  const mark = el("b", "cool-mark");
  mark.style.left = `${String((100 * catwalkCool) / styleCap)}%`;
  meter.append(fill, mark);
  const way = el("div", "way-down");
  const walked = el("i", "");
  walked.style.width = `${String((100 * drill.at) / ramp)}%`;
  way.append(walked);
  box.append(
    beats,
    el("p", "walkout-hint", walkoutWords.hint),
    meter,
    el(
      "p",
      "cool-line",
      drill.score >= catwalkCool ? walkoutWords.cool : walkoutWords.goal,
    ),
    way,
  );
  return box;
}
