import {
  bufferTicks,
  grappleButton,
  noStick,
  specialButton,
  tieUpTicks,
} from "../constants.ts";
import { kindIndex } from "../kinds.ts";
import { think } from "./ai.ts";
import { act } from "./attack.ts";
import { copyMatch } from "./create.ts";
import { timeUp } from "./finish.ts";
import { struggle } from "./ground.ts";
import { fenceTick } from "./fences.ts";
import { feedTick } from "./feed.ts";
import { itemsTick } from "./items.ts";
import { gweiRopes, separate, walk } from "./locomotion.ts";
import { progress } from "./progress.ts";
import { brawlTick } from "./props.ts";
import { emit, isOut, wrestlerAt } from "./shared.ts";
import { clinchStrike } from "./clinch.ts";
import { canFlow, enterFlow } from "./flow.ts";
import { beginToss, reverseTieUp, startFinisher } from "./toss.ts";
import { event, mode, type MatchState } from "./types.ts";

// One tick of a match, and what the player's stick and buttons do to it. Everything changes a copy: the state handed in is never
// touched, so a run can be replayed from any point.

function frame(match: MatchState): void {
  match.tick += 1;
  const count = match.wrestlers.length;
  for (let index = 0; index < count; index += 1) {
    const wrestler = wrestlerAt(match, index);
    if (wrestler !== null && !isOut(wrestler)) progress(match, index);
  }
  if (match.over) return;
  for (let index = 0; index < count; index += 1) think(match, index);
  for (const wrestler of match.wrestlers) {
    const waiting = wrestler.queued >= 0 && wrestler.mode === mode.idle;
    if (waiting && match.tick <= wrestler.queuedUntil) {
      const button = wrestler.queued;
      wrestler.queued = -1;
      act(match, match.wrestlers.indexOf(wrestler), button);
    } else if (match.tick > wrestler.queuedUntil) wrestler.queued = -1;
  }
  match.wrestlers.forEach((_, index) => walk(match, index));
  separate(match);
  brawlTick(match);
  gweiRopes(match);
  fenceTick(match);
  feedTick(match);
  itemsTick(match);
  if (!match.over && match.tick >= match.limit) timeUp(match);
}

export function stepMatch(match: MatchState): MatchState {
  const next = copyMatch(match);
  frame(next);
  return next;
}

// The match moved on to `tick`, one tick at a time. Only the last tick's events are kept.
export function matchTo(match: MatchState, tick: number): MatchState {
  if (match.over || match.tick >= tick) return match;
  const next = copyMatch(match);
  while (!next.over && next.tick < tick) {
    next.events = [];
    frame(next);
  }
  return next;
}

export function withStick(
  match: MatchState,
  index: number,
  direction: number,
): MatchState {
  const next = copyMatch(match);
  const wrestler = wrestlerAt(next, index);
  if (wrestler !== null)
    wrestler.stick = Math.max(0, Math.min(noStick, direction));
  return next;
}

// A strike that `index` could reverse right now: a rival winding up a strike at them, inside their window.
function reversible(match: MatchState, index: number): number {
  const self = wrestlerAt(match, index);
  if (self === null) return -1;
  const inWindow =
    match.tick >= self.reverseFrom && match.tick <= self.reverseUntil;
  if (!inWindow) return -1;
  return match.wrestlers.findIndex(
    (other) => other.mode === mode.strike && other.other === index,
  );
}

// A button the player pressed, read for what they are doing: a struggle when pinned or caught, a squeeze when holding, a reversal in
// its window, an attack when free, or saved for a moment when busy.
export function withButton(
  match: MatchState,
  index: number,
  button: number,
): MatchState {
  const next = copyMatch(match);
  const self = wrestlerAt(next, index);
  if (self === null || next.over) return next;
  const reversal =
    button === grappleButton &&
    next.tick >= self.reverseFrom &&
    next.tick <= self.reverseUntil;
  // Flow State lifts a downed wrestler straight back up.
  if (
    self.mode === mode.down &&
    button === specialButton &&
    canFlow(next, index)
  ) {
    enterFlow(next, index);
    return next;
  }
  switch (self.mode) {
    case mode.pinned:
    case mode.held:
      self.escape += struggle(self);
      break;
    case mode.holding:
      self.pressure += 10;
      break;
    case mode.tieHeld:
      if (reversal) reverseTieUp(next, index);
      break;
    // In the clinch: Strike knees the rival, Grapple throws as soon as the reversal window has passed, Special with full momentum goes
    // straight to the finisher.
    case mode.tieLead:
      if (button === grappleButton) {
        self.queued = grappleButton;
        self.queuedUntil = next.tick + tieUpTicks;
      } else if (button === specialButton && self.momentum >= 1_000)
        startFinisher(next, index, self.other);
      else clinchStrike(next, index);
      break;
    case mode.tossed:
      if (reversal && self.other >= 0) {
        beginToss(next, index, self.other, self.toss);
        emit(next, event.reversal, index);
      }
      break;
    case mode.idle: {
      const attacker = button === grappleButton ? reversible(next, index) : -1;
      if (attacker >= 0) {
        beginToss(next, index, attacker, kindIndex("armdrag"));
        emit(next, event.reversal, index);
      } else act(next, index, button);
      break;
    }
    default:
      self.queued = button;
      self.queuedUntil = next.tick + bufferTicks;
  }
  return next;
}
