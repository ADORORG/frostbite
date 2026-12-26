import { smooth } from "../body/profile.ts";
import type { Doing } from "./gathering.ts";
import { beatsPerSecond } from "./stage.ts";
import { type Dance, danceLasts } from "./spirit-steps.ts";

// What a company of ancestors dances, and when: numbers one after another, everybody in step, a row a breath behind the row before it, so a
// swept arm goes through them like wind over grass; and each number fades into the next.
export type Numbers = readonly (readonly [left: Dance, right: Dance])[];

// Eight bars or so to a number, and how long the change from one to the next takes.
export const numberLasts = 7.2;
const change = 0.7;

// How fast a dance goes to be on the beat: its bars take a whole number of beats.
export const onBeat = (dance: Dance): number => {
  const lasts = danceLasts(dance);
  const beats = Math.max(1, Math.round(lasts * beatsPerSecond));
  return (lasts * beatsPerSecond) / beats;
};

export function inNumber(
  numbers: Numbers,
  since: number,
  behind: number,
  right: boolean,
): Doing {
  const time = Math.max(0, since - behind);
  const [only] = numbers;
  if (numbers.length === 1 && only !== undefined)
    return { at: time * onBeat(only[0]), dance: only[0] };
  const at = Math.floor(time / numberLasts);
  const danced = (which: number): Dance =>
    numbers[which % numbers.length]?.[right ? 1 : 0] ?? "praise";
  const now = danced(at);
  const into = time - at * numberLasts;
  const much = smooth(numberLasts - change, numberLasts, into);
  const next = danced(at + 1);
  // It had begun already, as the last one faded.
  const before = at > 0 ? change : 0;
  return {
    at: (into + before) * onBeat(now),
    dance: now,
    ...(much > 0 && next !== now
      ? {
          next: {
            at: (into - numberLasts + change) * onBeat(next),
            dance: next,
            left: (numberLasts - change + before) * onBeat(now),
            much,
          },
        }
      : {}),
  };
}
