import { roster } from "../roster/index.ts";
import { isKindName, kindNames } from "../rules/kinds.ts";
import { throwFor, whipped } from "../rules/match/clinch.ts";
import { mode, type MatchState, type Wrestler } from "../rules/match/types.ts";
import { grappleWords, moveWords } from "./move-words.ts";

// Grappling on the HUD: the name of each throw as it lands, and in the clinch a compass of what each push of the stick will do (on the
// screen's own arrows, worked out from where the rival stands), or the hold being applied.

const arrows = ["→", "↗", "↑", "↖", "←", "↙", "↓", "↘"] as const;

// A move's name for this wrestler: one of their own named moves when it is one of theirs, the kind's name otherwise.
export function moveName(wrestler: Wrestler, kind: number): string {
  const name = kindNames[kind] ?? "";
  const own = roster[wrestler.fighter];
  const at = own?.fighter.moves.findIndex((move) => move === name) ?? -1;
  if (own !== undefined && at >= 0) return own.moves[at] ?? name;
  return isKindName(name) ? moveWords[name] : "";
}

// Who threw the wrestler a slam just landed on, and the throw's name ("" if nobody did).
export function thrownBy(match: MatchState, victim: number): string {
  const thrower = match.wrestlers.find(
    (w) => (w.mode === mode.toss || w.finishing) && w.other === victim,
  );
  if (thrower === undefined || thrower.move < 0) return "";
  return `${roster[thrower.fighter]?.name ?? ""}: ${moveName(thrower, thrower.move)}!`;
}

// What the player's stick will do from here: a line for the clinch or a hold, "" otherwise.
export function grappleTip(match: MatchState): string {
  const you = match.wrestlers[0];
  const rival = match.wrestlers[you?.other ?? -1];
  if (
    you?.flow === 1 &&
    (you.mode === mode.down || you.health * 3 < you.maxHealth)
  )
    return grappleWords.flow;
  if (you === undefined || rival === undefined) return "";
  if (you.mode === mode.holding)
    return `${moveName(you, you.move)} · ${grappleWords.holding}`;
  if (you.mode !== mode.tieLead) return "";
  const push = [0, 2, 4, 6].map((turn) => {
    const stick = (you.face + turn) % 8;
    const kind = throwFor(you, rival, stick);
    return `${arrows[stick] ?? ""} ${kind === whipped ? grappleWords.whip : moveName(you, kind)}`;
  });
  return [
    grappleWords.clinch,
    ...push,
    `${grappleWords.none}: ${moveName(you, throwFor(you, rival, 8))}`,
    grappleWords.knee,
    grappleWords.now,
  ].join(" · ");
}
