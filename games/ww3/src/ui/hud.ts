import { roster } from "../roster/index.ts";
import { fullHealth, fullMomentum, fullStamina } from "../rules/constants.ts";
import {
  cueOpen,
  drillTicks,
  liftAt,
  liftHalfWidth,
} from "../rules/road/drills.ts";
import type { Drill } from "../rules/road/types.ts";
import { event, mode, type MatchState } from "../rules/match/types.ts";
import { bar, el, setBar } from "./dom.ts";
import { brawlWords } from "./brawl.ts";
import { breathView } from "./breath.ts";
import { climbClock, climbView } from "./climb-view.ts";
import { climbGym } from "../rules/road/climb.ts";
import { walkoutGym } from "../rules/road/walkout.ts";
import { battleGym } from "../rules/road/battle.ts";
import { bowlGym } from "../rules/road/bowl.ts";
import { classGym, runwayGym } from "../rules/road/practice.ts";
import { battleView, bowlView } from "./practice.ts";
import { walkoutClock, walkoutView } from "./walkout-view.ts";
import { grappleTip, thrownBy } from "./grapple.ts";
import { townWords } from "./town-words.ts";
import { breathGym, breathTicks } from "../rules/road/flow.ts";
import { danceWindow, studio } from "../rules/road/dance.ts";
import {
  dances,
  feedWords,
  headlines,
  items,
  studioWords,
} from "./feed-words.ts";
import { words } from "./words.ts";

// The heads-up display over a live match or drill. In a match: each wrestler's name with health, stamina and momentum (momentum glows
// gold when the finisher is ready), the clock, and big call-outs for the moments (a finisher, a near fall, one, two, three). In a
// drill: the gym's task drawn as a bar, an arrow or a code. Built once and updated each frame by changing only numbers and widths.

export interface Hud {
  readonly root: HTMLElement;
  match(match: MatchState): void;
  // A drill on: its gym, and the player's wrestler and the climb's power-up (for practice and the WAGMI climbs).
  drill(drill: Drill, gym: number, fighter?: number, surge?: number): void;
  callout(events: readonly number[], match: MatchState): void;
  clear(): void;
}

const arrows = ["→", "↗", "↑", "↖", "←", "↙", "↓", "↘"];
const buttonsNamed = ["Strike", "Grapple", "Special"];

export function createHud(): Hud {
  const root = el("div", "hud");
  const plates = el("div", "plates");
  const clock = el("p", "clock");
  const call = el("p", "callout");
  const drillBox = el("div", "drill");
  root.append(plates, clock, call, drillBox);
  let built = -1;
  let callLeft = 0;
  let lastShown = 0;
  const holding = el("p", "holding");
  const tip = el("p", "grapple-tip");
  root.append(holding, tip);
  const say = (text: string, hot = false): void => {
    call.textContent = text;
    call.className = hot ? "callout hot" : "callout";
    callLeft = 50;
  };
  // The arena's chaos: headlines, power-ups, fences and dance-offs.
  const chaos = (kind: number, who: string): void => {
    if (kind >= event.news && kind < event.news + 16)
      say(headlines[kind - event.news]?.[0] ?? "", true);
    else if (kind >= event.used && kind < event.used + 6)
      say(`${who}: ${words.used[kind - event.used] ?? ""}`, true);
    else if (kind >= event.grabbed && kind < event.grabbed + 6)
      say(`${who} ${words.grabs} ${items[kind - event.grabbed]?.[0] ?? ""}`);
    else if (kind === event.zap) say(`${who}: ${feedWords.zapped}`);
    else if (kind === event.short) say(feedWords.shorted);
    else if (kind === event.danceOff) say(`${who}: ${words.danceOff}`, true);
    else if (kind === event.crash) say(`${who}: ${brawlWords.crashed}`, true);
    else if (kind === event.smash) say(brawlWords.smashed, true);
  };
  return {
    callout(events, match) {
      for (const code of events) {
        const kind = Math.floor(code / 16);
        const who =
          roster[match.wrestlers[code % 16]?.fighter ?? -1]?.name ?? "";
        if (kind === event.finisher) say(`${who}: FINISHER!`, true);
        else if (kind === event.count1) say("1");
        else if (kind === event.count2) say("2…");
        else if (kind === event.count3) say("3! It's over!", true);
        else if (kind === event.kickout) say("Kick out!");
        else if (kind === event.reversal) say("Reversal!");
        else if (kind === event.ropeBreak) say("Rope break!");
        else if (kind === event.tap) say(`${who} taps out!`, true);
        else if (kind === event.elimination) say(`${who} is eliminated!`, true);
        else if (kind === event.bell) say("DING DING DING!", true);
        else if (kind === event.slam) say(thrownBy(match, code % 16));
        else if (kind === event.flow)
          say(`${who}: ${townWords.flowEarned}!`, true);
        else chaos(kind, who);
      }
    },
    clear() {
      plates.replaceChildren();
      drillBox.replaceChildren();
      clock.textContent = "";
      call.textContent = "";
      holding.textContent = "";
      tip.textContent = "";
      built = -1;
    },
    drill(drill, practised, fighter = 0, surge = 0) {
      plates.replaceChildren();
      built = -1;
      // Practice shows as what it practises (`practice.ts`): the runway as a walkout, a class as a lesson.
      const gym =
        practised === runwayGym
          ? walkoutGym
          : practised === classGym
            ? studio
            : practised;
      if (gym === battleGym || gym === bowlGym) {
        clock.textContent = "";
        drillBox.replaceChildren(
          gym === battleGym
            ? battleView(drill, fighter)
            : bowlView(drill, fighter),
        );
        return;
      }
      if (gym === walkoutGym) {
        clock.textContent = walkoutClock(drill);
        drillBox.replaceChildren(walkoutView(drill));
        return;
      }
      if (gym === climbGym) {
        clock.textContent = climbClock(drill);
        drillBox.replaceChildren(climbView(drill, surge));
        return;
      }
      if (gym === breathGym) {
        clock.textContent = `${townWords.meditate} · ${String(Math.max(0, Math.ceil((breathTicks - drill.tick) / 30)))}s`;
        drillBox.replaceChildren(breathView(drill));
        return;
      }
      const left = Math.max(0, Math.ceil((drillTicks - drill.tick) / 30));
      clock.textContent = `${words.gyms[gym]?.[0] ?? ""} · ${String(left)}s · reps ${String(drill.score)}`;
      drillBox.replaceChildren();
      if (gym === 0) {
        const lane = el("div", "lane");
        const zone = el("div", "zone");
        const marker = el("div", "marker");
        const half = liftHalfWidth(drill.score) / 10;
        zone.style.left = `${String(drill.zone / 10 - half)}%`;
        zone.style.width = `${String(half * 2)}%`;
        marker.style.left = `${String(liftAt(drill.tick) / 10)}%`;
        lane.append(zone, marker);
        drillBox.append(
          lane,
          el("p", "", "Press any button in the gold zone!"),
        );
      } else if (gym === 1) {
        const open = drill.cue >= 0 && drill.tick < drill.cueAt + cueOpen;
        drillBox.append(
          el(
            "p",
            open ? "cue on" : "cue",
            open ? (arrows[drill.cue] ?? "") : "·",
          ),
          el("p", "", "Hold the stick that way, then Grapple!"),
        );
      } else if (gym === studio) {
        const step = drill.cue;
        const beat = Math.abs(drill.tick - drill.cueAt) <= danceWindow;
        drillBox.append(
          el("p", "", dances[drill.zone] ?? ""),
          el(
            "p",
            beat && step >= 0 ? "cue on" : "cue",
            step < 0
              ? "✓"
              : `${arrows[step >> 2] ?? "●"} ${buttonsNamed[step & 3] ?? ""}`,
          ),
          el("p", "", studioWords.line),
        );
      } else {
        const code = el("p", "code");
        drill.code.forEach((press, index) => {
          code.append(
            el(
              "span",
              index < drill.at ? "done" : index === drill.at ? "now" : "",
              buttonsNamed[press] ?? "",
            ),
          );
        });
        drillBox.append(code, el("p", "", "Press the code in order!"));
      }
      if (callLeft > 0) callLeft -= 1;
      else if (call.textContent !== "") call.textContent = "";
    },
    match(match) {
      drillBox.replaceChildren();
      if (built !== match.wrestlers.length) {
        plates.replaceChildren();
        match.wrestlers.forEach((w, index) => {
          const plate = el(
            "div",
            `plate team${String(w.team)}${index === 0 ? " you" : ""}`,
          );
          plate.append(
            el("p", "name", roster[w.fighter]?.name ?? ""),
            bar("health", 1),
            bar("stamina", 1),
            bar("momentum", 0),
          );
          plates.append(plate);
        });
        built = match.wrestlers.length;
      }
      match.wrestlers.forEach((w, index) => {
        const plate = plates.children[index];
        if (plate === undefined) return;
        setBar(
          plate.children[1] ?? null,
          w.health / Math.max(1, w.maxHealth || fullHealth),
        );
        setBar(plate.children[2] ?? null, w.stamina / fullStamina);
        setBar(plate.children[3] ?? null, w.momentum / fullMomentum);
        plate.classList.toggle("ready", w.momentum >= fullMomentum);
        plate.classList.toggle("out", w.mode === mode.out);
        plate.classList.toggle("flowing", w.flowing > 0);
      });
      const mine = match.wrestlers[0];
      const held =
        mine === undefined || mine.item < 0 ? null : items[mine.item];
      holding.textContent =
        held === null || held === undefined
          ? ""
          : `${words.holding}: ${held[0]} · ${held[1]}`;
      const tipped = grappleTip(match);
      if (tip.textContent !== tipped) tip.textContent = tipped;
      const seconds = Math.floor(match.tick / 30);
      if (seconds !== lastShown) {
        lastShown = seconds;
        clock.textContent = `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, "0")}`;
      }
      if (callLeft > 0) callLeft -= 1;
      else if (call.textContent !== "") call.textContent = "";
    },
    root,
  };
}
