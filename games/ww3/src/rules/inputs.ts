import type { JsonValue } from "@frostbite/game-sdk/protocol";
import { refuse, tickNamed, withFields } from "@frostbite/game-sdk/run-inputs";
import type { Stepped } from "@frostbite/game-sdk/run-record";

import { maxTicks } from "./constants.ts";

// The inputs both cabinets take, each with the tick it happened on (`t`), never before the last one:
//
// - `c` `{ t, c }`: a choice on the screen the run is on.
// - `p` `{ t, p }`: play, a batch of stick moves and button presses packed in a string. Each is the ticks since the one before (since
//   `t` for the first) in base 36, then one letter: A to I set the stick to direction 0 to 7 or none, J, K and L press strike, grapple
//   and special. A whole match fits in a few kilobytes this way, well inside what a run record may hold.
// - `x` `{ t, k, s, f }`: an exhibition's setup (match type, stipulation, the wrestlers in order).
// - `end` `{ t }`: closes the run.

export const fieldsFor: Readonly<Record<string, readonly string[]>> = {
  c: ["c"],
  end: [],
  p: ["p"],
  x: ["k", "s", "f"],
};

export const maxBatch = 4_000;
const stickLetters = "ABCDEFGHI";
const buttonLetters = "JKL";

export type Play = { readonly stick: number } | { readonly button: number };

// One play as its letter.
export function letterOf(play: Play): string {
  return "stick" in play
    ? (stickLetters[play.stick] ?? "I")
    : (buttonLetters[play.button] ?? "J");
}

// Packs plays (each with its tick) after `start` into a batch's string.
export function pack(
  start: number,
  plays: readonly (readonly [number, Play])[],
): string {
  let last = start;
  return plays
    .map(([tick, play]) => {
      const text = (tick - last).toString(36) + letterOf(play);
      last = tick;
      return text;
    })
    .join("");
}

// Unpacks a batch, or says why it cannot be read.
export function unpack(
  start: number,
  text: string,
): readonly (readonly [number, Play])[] | string {
  if (text.length === 0 || text.length > maxBatch)
    return `p must be 1 to ${String(maxBatch)} characters`;
  const plays: [number, Play][] = [];
  let digits = "";
  let tick = start;
  for (const char of text) {
    if (/[0-9a-z]/u.test(char)) {
      digits += char;
      continue;
    }
    const stick = stickLetters.indexOf(char);
    const button = buttonLetters.indexOf(char);
    if (stick < 0 && button < 0)
      return `p has a letter it does not know: ${char}`;
    tick += digits === "" ? 0 : Number.parseInt(digits, 36);
    digits = "";
    if (tick > maxTicks) return "p runs past the longest a run may last";
    plays.push([tick, stick >= 0 ? { stick } : { button }]);
  }
  return digits === "" ? plays : "p ends without a letter";
}

const whole = (
  value: JsonValue | undefined,
  low: number,
  high: number,
): number | null =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= low &&
  value <= high
    ? value
    : null;

// Reads an input's fields and tick, then hands them on.
export function timed<State>(
  data: JsonValue | undefined,
  names: readonly string[],
  now: number,
  act: (
    tick: number,
    field: (name: string, low: number, high: number) => number | null,
    raw: (name: string) => JsonValue | undefined,
  ) => Stepped<State>,
): Stepped<State> {
  return withFields(data, ["t", ...names], (fields) => {
    const tick = tickNamed(fields.t, now, maxTicks);
    if (typeof tick === "string") return refuse(tick);
    return act(
      tick,
      (name, low, high) => whole(fields[name], low, high),
      (name) => fields[name],
    );
  });
}

// Plays a batch on a state: moved on to each play's tick, then the play, which may be refused.
export function playBatch<State>(
  state: State,
  start: number,
  text: JsonValue | undefined,
  to: (state: State, tick: number) => State,
  apply: (state: State, play: Play) => Stepped<State>,
): Stepped<State> {
  if (typeof text !== "string") return refuse("p must be a string");
  const plays = unpack(start, text);
  if (typeof plays === "string") return refuse(plays);
  let current = state;
  for (const [tick, play] of plays) {
    const stepped = apply(to(current, tick), play);
    if (!stepped.ok) return stepped;
    current = stepped.state;
  }
  return { ok: true, state: current };
}
