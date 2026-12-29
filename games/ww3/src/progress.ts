import { jsonValueSchema, type JsonValue } from "@frostbite/game-sdk/protocol";

import { fighterCount } from "./rules/fighters.ts";

// What the game asks the platform to keep between visits: the best Legacy, the sound settings, how blinged out each wrestler has got
// on a Road (by roster number, only those past the first step), and whether a finished Road has called up the Legends. Read back field
// by field: anything missing or malformed falls back to a fresh start.
export interface Saved {
  readonly best: number;
  readonly sound: JsonValue | null;
  readonly bling: Readonly<Record<number, number>>;
  readonly legends: boolean;
}

export const freshSave: Saved = {
  best: 0,
  bling: {},
  legends: false,
  sound: null,
};

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const whole = (value: unknown, most: number): number | null =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 0 &&
  value <= most
    ? value
    : null;

export function restoreSave(raw: unknown): Saved {
  if (!isRecord(raw)) return freshSave;
  const bling: Record<number, number> = {};
  const kept = raw["bling"];
  if (isRecord(kept))
    for (const [key, value] of Object.entries(kept)) {
      const fighter = whole(Number(key), fighterCount - 1);
      const step = whole(value, 5);
      if (fighter !== null && step !== null && step > 0) bling[fighter] = step;
    }
  const sound = raw["sound"];
  return {
    best: whole(raw["best"], 1_000_000_000) ?? 0,
    bling,
    legends: raw["legends"] === true,
    sound:
      sound === undefined
        ? null
        : (jsonValueSchema.safeParse(sound).data ?? null),
  };
}

// Sound settings (or anything else plain) as JSON the platform will keep, or nothing if they are not plain.
export const plain = (value: unknown): JsonValue | null =>
  jsonValueSchema.safeParse(value).data ?? null;

export function savedWith(saved: Saved): JsonValue {
  const bling: Record<string, number> = {};
  for (const [key, value] of Object.entries(saved.bling))
    if (value > 0) bling[key] = value;
  return {
    best: saved.best,
    bling,
    legends: saved.legends,
    sound: saved.sound,
  };
}
