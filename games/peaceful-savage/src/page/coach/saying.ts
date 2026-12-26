import type { Line } from "../../script/speech.ts";

// One thing to say, and how much it matters. News breaks in on anything; what to do and what to press break in on small talk (`light`), and
// on a calm line that has had its moment; small talk is said only when nobody is speaking.
export interface Saying {
  readonly breaksIn?: boolean;
  readonly key: string;
  readonly light?: boolean;
  readonly line: Line;
}
