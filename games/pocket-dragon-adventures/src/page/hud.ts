import { byInput } from "@frostbite/game-sdk/touch";

import { blastFull, full, novaCost } from "../rules/constants.ts";
import { plasmaLeft } from "../rules/plasma.ts";
import { countOf } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import { scoreOf } from "../rules/score.ts";
import { inScene } from "../rules/guide.ts";
import { allRead, inMoment, mayCut } from "../rules/moments.ts";
import { createCue } from "./cue.ts";
import { createLifeWarning } from "./life.ts";
import { createGauges } from "./gauges.ts";
import { type Ground, north } from "./steer.ts";
import { createGrown } from "./grown.ts";
import { element } from "./elements.ts";
import { readingNow } from "../view/reading.ts";
import { skipWords, stability } from "../script/speech.ts";
import { drawMinimap } from "./minimap.ts";
import { writeWithCaps } from "./keycaps.ts";
import { promptOf, questOf } from "./quest.ts";

// Everything over the picture and in the bar above it, as page elements so the words stay sharp: the readouts (eggs, shards, score,
// best), the quest tracker, the round map, the dragon's four bars (health red, fire blue, plasma cyan, filling toward a nova and glowing
// once one is ready, and stamina gold) and its potions, the prompt for
// what it can reach, a toast for what just happened, a rune stone's clue while it is being read, and a warning when the shrine is coming
// down close behind, with the escape's cue for what to do next. It writes to an element only when what it shows changes.
export interface Hud {
  // `forward` is the way the camera looks, for the arrow that shows the way out.
  show(state: PlayState, best: number, time: number, forward?: Ground): void;
  toast(text: string, time: number): void;
  // Shows a clue; one the dragon reads itself stays a while after it has been read.
  clue(text: string, time: number): void;
}

const toastMs = 3_600;
const clueMs = 9_000;
// How long the picture takes to open again once it has read.
const wakingMs = 420;

export function createHud(): Hud {
  const eggs = element("eggs", "strong");
  const shards = element("shards", "strong");
  const score = element("score", "strong");
  const packScore = element("pack-score", "strong");
  const bestOut = element("best", "strong");
  const bars = (["health", "fire", "stamina"] as const).map((name) => ({
    fill: element(`${name}-fill`, "span"),
    meter: element(`${name}-meter`, "div"),
    name,
  }));
  const potions = element("potions", "strong");
  const plasmaFill = element("plasma-fill", "span");
  const plasmaMeter = element("plasma-meter", "div");
  const blastFill = element("blast-fill", "span");
  const blastMeter = element("blast-meter", "div");
  const eye = element("vision-eye", "span");
  const questTitle = element("quest-title", "p");
  const questSteps = element("quest-steps", "ul");
  const prompt = element("prompt", "p");
  let prompted = "";
  const toast = element("toast", "p");
  const clue = element("clue", "p");
  const danger = element("danger", "p");
  const hold = element("hold", "p");
  const skip = element("skip", "p");
  const map = element("minimap", "canvas");
  const cue = createCue();
  const warnOfLife = createLifeWarning();
  const gauges = createGauges();
  const grown = createGrown();
  const mapContext = map.getContext("2d");
  const shown = new Map<HTMLElement, string>();
  const write = (into: HTMLElement, text: string): void => {
    if (shown.get(into) === text) return;
    shown.set(into, text);
    into.textContent = text;
  };
  let toastUntil = 0;
  let clueUntil = 0;
  let wasReading = false;
  let wakingUntil = 0;
  let stepsShown = "";
  return {
    clue(text, time) {
      write(clue, text);
      clue.hidden = false;
      clueUntil = time + clueMs;
    },
    show(state, best, time, forward = north) {
      write(eggs, `${String(countOf(state.eggs))}/3`);
      write(shards, `${String(countOf(state.shards))}/24`);
      write(score, String(scoreOf(state)));
      write(packScore, String(scoreOf(state)));
      write(bestOut, String(best));
      for (const bar of bars) {
        const value = state[bar.name];
        const percent = String(Math.round((Math.max(0, value) / full) * 100));
        if (shown.get(bar.fill) !== percent) {
          shown.set(bar.fill, percent);
          bar.fill.style.inlineSize = `${percent}%`;
          bar.meter.setAttribute("aria-valuenow", percent);
        }
      }
      const plasma = Math.min(
        100,
        Math.round((plasmaLeft(state) * 100) / novaCost),
      );
      if (shown.get(plasmaFill) !== String(plasma)) {
        shown.set(plasmaFill, String(plasma));
        plasmaFill.style.inlineSize = `${String(plasma)}%`;
        plasmaMeter.setAttribute("aria-valuenow", String(plasma));
      }
      // The blast's charge, filling while it is held; dragon vision's eye, ready, open or resting.
      const charge = String(Math.round((state.charge * 100) / blastFull));
      if (shown.get(blastFill) !== charge) {
        shown.set(blastFill, charge);
        blastFill.style.inlineSize = `${charge}%`;
        blastMeter.setAttribute("aria-valuenow", charge);
      }
      blastMeter.classList.toggle("full", state.charge >= blastFull);
      const seeing =
        state.vision > 0
          ? "active"
          : state.visionRest > 0
            ? "resting"
            : "ready";
      if (eye.dataset.state !== seeing) eye.dataset.state = seeing;
      plasmaMeter.classList.toggle(
        "ready",
        plasma >= 100 && state.nova === 0 && state.novaRest === 0,
      );
      write(potions, String(state.potions));
      const quest = questOf(state);
      write(questTitle, quest.title);
      const steps = quest.steps
        .map((step) => `${step.done ? "1" : "0"}${step.text}`)
        .join("|");
      if (steps !== stepsShown) {
        stepsShown = steps;
        questSteps.replaceChildren(
          ...quest.steps.map((step) => {
            const item = document.createElement("li");
            item.textContent = step.text;
            item.classList.toggle("done", step.done);
            return item;
          }),
        );
      }
      const reach = promptOf(state);
      const asked = reach === null ? "" : `${byInput("E", "Tap")} · ${reach}`;
      if (asked !== prompted) writeWithCaps(prompt, asked);
      prompted = asked;
      prompt.hidden = reach === null;
      // How the Depths hold, once they have begun not to: another crack across the word for each egg.
      const shaken = countOf(state.eggs);
      if (hold.dataset.level !== String(shaken)) {
        hold.dataset.level = String(shaken);
        hold.textContent = stability[shaken] ?? "";
      }
      hold.hidden =
        shaken === 0 ||
        (state.phase !== "explore" && state.phase !== "escape") ||
        state.aloft;
      toast.hidden = time > toastUntil;
      clue.hidden = time > clueUntil;
      cue.show(state, forward);
      warnOfLife(state);
      gauges(state);
      grown(state);
      // Bars across the picture while the escape's opening scene plays.
      danger.parentElement?.classList.toggle(
        "cinema",
        inScene(state) || inMoment(state) || state.phase === "hatching",
      );
      danger.parentElement?.classList.toggle("seeing", state.vision > 0);
      // Reading, the picture opens and closes like the dragon's own eyes.
      const reading = readingNow(state);
      if (reading !== null && clueUntil > time) clueUntil = time + clueMs;
      const over = danger.parentElement;
      if (over !== null && (reading !== null) !== wasReading) {
        wasReading = reading !== null;
        over.classList.toggle("reading", wasReading);
        if (reading !== null)
          over.style.setProperty(
            "--reads",
            `${String(reading.reading.seconds)}s`,
          );
        else wakingUntil = time + wakingMs;
      }
      over?.classList.toggle("waking", time < wakingUntil);
      const cut = mayCut(state) && !state.ended;
      if (cut) {
        const [keyed, tapped] = skipWords[allRead(state) ? "read" : "skip"];
        write(skip, byInput(keyed, tapped));
        skip.classList.toggle("read", allRead(state));
      }
      skip.hidden = !cut;
      const near = state.phase === "escape" && state.front - state.x < 4_000;
      danger.hidden = !near;
      if (mapContext !== null) drawMinimap(mapContext, state, map.width);
    },
    toast(text, time) {
      write(toast, text);
      toast.hidden = false;
      toastUntil = time + toastMs;
    },
  };
}
