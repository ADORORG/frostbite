import {
  answerTicks,
  callTicks,
  phrases,
  rivalScores,
} from "../rules/road/battle.ts";
import {
  hover,
  letters,
  lipTick,
  lipWindow,
  playersLip,
} from "../rules/road/bowl.ts";
import { danceWindow } from "../rules/road/dance.ts";
import { nextOf } from "../rules/road/practice.ts";
import type { Drill, RoadState } from "../rules/road/types.ts";
import { button, el } from "./dom.ts";
import {
  battlerOf,
  nameOf,
  practiceWords,
  riderOf,
  trickNames,
} from "./practice-words.ts";

// Practice on the page: the Dance Studio's card and the Hover Park's, and the heads-up panels while a dance battle or a game of
// H.O.V.E.R. is on.

const arrows = ["→", "↗", "↑", "↖", "←", "↙", "↓", "↘", "●"];
const moveName = (move: number, names: readonly string[]): string =>
  `${arrows[move >> 2] ?? "●"} ${names[move & 3] ?? ""}`;
const danceButtons = ["Strike", "Grapple", "Special"];

export interface StudioChoices {
  readonly runway: () => void;
  readonly danceClass: () => void;
  readonly battle: () => void;
  // The week's training here, if the Road is ready for it.
  readonly train: (() => void) | null;
  readonly back: () => void;
}

export function studioCard(road: RoadState, does: StudioChoices): HTMLElement {
  const made = el("div", "card low counter-card practice-card");
  const actions = el("div", "choices");
  const next = nextOf(road.battles);
  actions.append(
    button(practiceWords.runway, does.runway, "primary"),
    button(practiceWords.danceClass, does.danceClass),
  );
  if (next < 3)
    actions.append(
      button(
        `${practiceWords.battle} ${practiceWords.vs} ${nameOf(battlerOf(next, road.fighter))}`,
        does.battle,
      ),
    );
  if (does.train !== null)
    actions.append(button(practiceWords.train, does.train));
  actions.append(button(practiceWords.back, does.back));
  made.append(
    el("p", "eyebrow", practiceWords.studio),
    el("p", "", practiceWords.studioLine),
    actions,
  );
  return made;
}

export function parkCard(
  road: RoadState,
  play: () => void,
  ride: () => void,
  back: () => void,
): HTMLElement {
  const made = el("div", "card low counter-card practice-card");
  const actions = el("div", "choices");
  const next = nextOf(road.bowl);
  actions.append(
    next < 3
      ? button(
          `${practiceWords.game} ${practiceWords.vs} ${nameOf(riderOf(next, road.fighter))}`,
          play,
          "primary",
        )
      : el("p", "", `${practiceWords.game}: ${practiceWords.allBeaten}`),
    button(practiceWords.ride, ride),
    button(practiceWords.back, back),
  );
  made.append(
    el("p", "eyebrow", practiceWords.park),
    el("p", "", practiceWords.parkLine),
    actions,
  );
  return made;
}

// Which round of the battle `tick` is in, where its phrase starts among the fifteen moves, and whether the dancer is calling.
export function battleRound(tick: number): {
  readonly round: number;
  readonly from: number;
  readonly length: number;
  readonly calling: boolean;
} {
  let from = 0;
  let round = 0;
  for (const length of phrases) {
    const last = answerTicks[from + length - 1] ?? 0;
    if (tick <= last + danceWindow || round === phrases.length - 1)
      return {
        calling: tick < (answerTicks[from] ?? 0) - 8,
        from,
        length,
        round,
      };
    from += length;
    round += 1;
  }
  return { calling: false, from: 0, length: 0, round: 0 };
}

export function battleView(drill: Drill, fighter: number): HTMLElement {
  const box = el("div", "practice-hud");
  const { calling, from, length } = battleRound(drill.tick);
  const phrase = el("p", "code");
  for (let move = from; move < from + length; move += 1) {
    const called = (callTicks[move] ?? 0) <= drill.tick;
    const state = calling
      ? called
        ? "now"
        : ""
      : move < drill.at
        ? "done"
        : move === drill.at
          ? "now"
          : "";
    phrase.append(
      el(
        "span",
        state,
        called || !calling
          ? moveName(drill.code[move] ?? 0, danceButtons)
          : "·",
      ),
    );
  }
  box.append(
    el(
      "p",
      "eyebrow",
      `${practiceWords.battle} ${practiceWords.vs} ${nameOf(battlerOf(drill.zone, fighter))}`,
    ),
    el("p", "", calling ? practiceWords.watch : practiceWords.answer),
    phrase,
    el(
      "p",
      "tally",
      `${practiceWords.you} ${String(drill.score)} · ${String(rivalScores[drill.zone] ?? 0)}`,
    ),
  );
  return box;
}

const lettersOf = (count: number): string =>
  [...hover].map((letter, at) => (at < count ? letter : "·")).join(" ");

export function bowlView(drill: Drill, fighter: number): HTMLElement {
  const box = el("div", "practice-hud");
  const rider = nameOf(riderOf(drill.zone, fighter));
  const mine = playersLip(drill.at);
  const away = lipTick(drill.at) - drill.tick;
  const atLip = Math.abs(away) <= lipWindow;
  const doing = !mine
    ? `${rider} ${practiceWords.theyRide}`
    : drill.cue >= 0
      ? `${practiceWords.landTrick}: ${moveName(drill.cue, trickNames)}`
      : practiceWords.setTrick;
  box.append(
    el("p", "eyebrow", `${practiceWords.game} ${practiceWords.vs} ${rider}`),
    el("p", "letters", `${practiceWords.you} ${lettersOf(drill.misses)}`),
    el("p", "letters", `${rider} ${lettersOf(drill.score)}`),
    el("p", "", doing),
    el("p", mine && atLip ? "cue on" : "cue", mine ? practiceWords.lip : "·"),
  );
  if (drill.misses >= letters || drill.score >= letters)
    box.append(
      el(
        "p",
        "tally",
        drill.score >= letters ? practiceWords.won : practiceWords.lost,
      ),
    );
  return box;
}
