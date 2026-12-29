import { emit, isOut, release, teamsLeft, wrestlerAt } from "./shared.ts";
import {
  event,
  matchKind,
  method,
  mode,
  stip,
  type MatchState,
  type Method,
} from "./types.ts";

// How a match ends: a fall (a pin or a submission), a belt taken down or a door walked out of, or the bell.

export function endMatch(
  match: MatchState,
  team: number,
  how: Method,
  by: number,
): void {
  if (match.over) return;
  match.over = true;
  match.winner = team;
  match.method = how;
  match.decidedBy = by;
  emit(match, event.bell, Math.max(0, by));
  for (const wrestler of match.wrestlers)
    if (
      wrestler.team === team &&
      !isOut(wrestler) &&
      wrestler.mode === mode.idle
    )
      wrestler.mode = mode.celebrate;
}

// A fall: `winner` pinned `loser` or made them tap. In a ladder match it only leaves them down (only the belt wins it); in an Iron-Node
// match it is counted and the match goes on; in a scramble the loser is eliminated; anywhere else it ends the match.
export function fall(
  match: MatchState,
  winner: number,
  loser: number,
  how: Method,
): void {
  const victor = wrestlerAt(match, winner);
  const beaten = wrestlerAt(match, loser);
  if (victor === null || beaten === null) return;
  if (how === method.submission) emit(match, event.tap, loser);
  if (match.stip === stip.ladder || match.stip === stip.gwei) {
    release(beaten, mode.down, 60);
    release(victor, mode.idle, 0);
    return;
  }
  if (match.stip === stip.iron) {
    victor.falls += 1;
    release(beaten, mode.down, 50);
    release(victor, mode.celebrate, 30);
    return;
  }
  const finished = how === method.pin ? beaten.protect > 0 : victor.finishing;
  if (match.kind === matchKind.scramble) {
    match.finished = finished;
    release(victor, mode.celebrate, 20);
    release(beaten, mode.out, 0);
    emit(match, event.elimination, loser);
    const left = teamsLeft(match);
    const [last] = left;
    if (left.length === 1 && last !== undefined)
      endMatch(match, last, how, winner);
    else if (loser === 0)
      endMatch(match, victor.team, method.eliminated, winner);
    return;
  }
  match.finished = finished;
  release(victor, mode.idle, 0);
  release(beaten, mode.down, 90);
  endMatch(match, victor.team, how, winner);
}

// Each team's share of its health left, in thousandths, for a decision at the bell.
function standing(match: MatchState, team: number): number {
  const members = match.wrestlers.filter(
    (wrestler) => wrestler.team === team && !isOut(wrestler),
  );
  if (members.length === 0) return -1;
  const share = members.reduce(
    (sum, wrestler) =>
      sum + Math.floor((wrestler.health * 1_000) / wrestler.maxHealth),
    0,
  );
  return Math.floor(share / members.length);
}

// The bell at the time limit: most falls in an Iron-Node match, otherwise the team with the most health left. A tie goes to whoever
// is not the player's team (the house wins ties).
export function timeUp(match: MatchState): void {
  const teams = teamsLeft(match);
  const falls = (team: number): number =>
    match.wrestlers
      .filter((wrestler) => wrestler.team === team)
      .reduce((sum, wrestler) => sum + wrestler.falls, 0);
  const score = (team: number): number =>
    match.stip === stip.iron
      ? falls(team) * 10_000 + standing(match, team)
      : standing(match, team);
  let best = -1;
  let bestScore = -2;
  for (const team of teams) {
    const value = score(team);
    const beats = value > bestScore || (value === bestScore && best === 0);
    if (beats) {
      best = team;
      bestScore = value;
    }
  }
  const leader = match.wrestlers.findIndex(
    (wrestler) => wrestler.team === best,
  );
  const ironWin = match.stip === stip.iron && falls(best) > 0;
  endMatch(match, best, ironWin ? method.pin : method.decision, leader);
}
