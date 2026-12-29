import {
  checkmarkTick,
  checkmarks,
  climbTicks,
  failing,
  heaveTicks,
  summit,
  trail,
} from "../rules/road/climb.ts";
import type { Drill } from "../rules/road/types.ts";
import { el } from "./dom.ts";
import { climbWords, townWords } from "./town-words.ts";

// A WAGMI climb on the HUD: the clock line (which climb, the seconds left), and under it the trail as a bar (the summit in the middle,
// the climber's mark moving out and back), which way to hold the stick, the chains' heave running down on the second climb, and the six
// checkmarks on the third, each made, missed, or counting down to its time.

// The power-up's words: the call when failing, and while it runs.
export const climbPower = {
  press: "Failing! Press Special to power up",
  on: "POWERED UP: finish strong",
} as const;

export function climbClock(drill: Drill): string {
  const left = Math.max(0, Math.ceil((climbTicks - drill.tick) / 30));
  return `${townWords.climb} ${String(drill.zone + 1)}/3 · ${String(left)}s`;
}

export function climbView(drill: Drill, surge = 0): HTMLElement {
  const box = el("div", "climb-view");
  const bar = el("div", "climb-bar");
  const mark = el("i", "climber");
  mark.style.left = `${String((100 * drill.at) / trail)}%`;
  const top = el("i", "summit-mark");
  top.style.left = `${String((100 * summit) / trail)}%`;
  bar.append(top, mark);
  const up = drill.at < summit;
  box.append(
    el("p", "climb-what", climbWords[drill.zone] ?? ""),
    bar,
    el(
      "p",
      "climb-way",
      up ? "↑ hold up to the summit" : "↓ hold down to the trailhead",
    ),
  );
  if (surge > 0) box.append(el("p", "cue on", climbPower.on));
  else if (surge === 0 && failing(drill))
    box.append(el("p", "cue on", climbPower.press));
  if (drill.zone === 1) {
    const heave = el("div", "heave");
    const left = el("i", "");
    left.style.width = `${String((100 * drill.cue) / heaveTicks)}%`;
    heave.append(left);
    box.append(heave);
  }
  if (drill.zone === 2) {
    const marks = el("p", "checkmarks");
    marks.append(
      ...checkmarks.map((at, index) => {
        const done = index < drill.cueAt;
        const missed = drill.code[index] === 0;
        const secs = Math.max(
          0,
          Math.ceil((checkmarkTick(at) - drill.tick) / 30),
        );
        return el(
          "span",
          done ? (missed ? "miss" : "made") : "",
          done ? (missed ? "✗" : "✓") : `${String(secs)}s`,
        );
      }),
    );
    box.append(marks);
  }
  return box;
}
