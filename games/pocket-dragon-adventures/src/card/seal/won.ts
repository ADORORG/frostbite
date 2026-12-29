import { hashed } from "./cipher.ts";

// The moment a card was won, for its seal: when, on what kind of device, and in which run.
export const devices = ["computer", "phone", "tablet"] as const;
export type Device = (typeof devices)[number];
export interface Won {
  // Minutes since 2026 began, UTC.
  readonly at: number;
  readonly device: Device;
  // Worked out from the run's seed (`runMark`).
  readonly run: number;
}

const minute = 60_000;
const began = Date.UTC(2026, 0, 1);
export const minuteOf = (time: number): number =>
  Math.max(0, Math.trunc((time - began) / minute));
// "25 DEC 2026 21:04", the same wherever it is read.
export function timeSaid(at: number): string {
  const time = new Date(began + at * minute);
  const day = time.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  });
  return `${day} ${time.toISOString().slice(11, 16)}`;
}

// Twenty-five bits, which are five letters.
export const runMark = (seed: number): number =>
  hashed(
    [5, 6],
    [seed >>> 24, (seed >>> 16) & 255, (seed >>> 8) & 255, seed & 255],
  )[0] >>> 7;

const whole = (value: unknown, below: number): value is number =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 0 &&
  value < below;

// What was kept of it, or null.
export function wonKept(saved: unknown): Won | null {
  if (typeof saved !== "object" || saved === null) return null;
  if (!("at" in saved) || !("device" in saved) || !("run" in saved))
    return null;
  const { at, run } = saved;
  const device = devices.find((kind) => kind === saved.device);
  return device !== undefined && whole(at, 2 ** 23) && whole(run, 2 ** 25)
    ? { at, device, run }
    : null;
}
