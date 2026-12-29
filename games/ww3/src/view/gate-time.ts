// The Fate Gate's way in, in seconds from when the gate comes on screen, shared by the page's title card and the picture. The player's
// figure walks out of the old way into the cave with the great doors before them, the spark going on ahead round the gate; the title
// lands over the doors, and its line under it; they stop, and hold a device up; its light strikes the doors, whose power wakes and climbs
// them, and the twenty-one symbols round the gate come to life one after another; then the light comes back down to the device and
// opens out over it into the hologram of the symbol the player is on; and the panel to choose with comes up. A visit after the first
// starts ready.

export const gateTimes = {
  // The camera goes from behind them to the whole gate, and the title lands.
  title: 3.6,
  // The title's line flashes in.
  huss: 5,
  // Close on them as the device goes up, and its light strikes.
  raise: 7,
  strike: 8.1,
  // The symbols come to life, from the foot of the left pillar, over the arch and down the right.
  wake: 9,
  woken: 12,
  // The light comes down from the doors, and has opened into the hologram.
  drop: 12.4,
  ready: 14.4,
} as const;

export type GateStage =
  "flight" | "title" | "huss" | "raise" | "wake" | "turn" | "ready";

export function gateStage(t: number): GateStage {
  if (t < gateTimes.title) return "flight";
  if (t < gateTimes.huss) return "title";
  if (t < gateTimes.raise) return "huss";
  if (t < gateTimes.wake) return "raise";
  if (t < gateTimes.drop) return "wake";
  return t < gateTimes.ready ? "turn" : "ready";
}

const through = (t: number, from: number, to: number): number =>
  Math.max(0, Math.min(1, (t - from) / (to - from)));

// How far the symbols have come to life at `t` (0 to 1), and how far the doors' power has climbed.
export const wakeAt = (t: number): number =>
  through(t, gateTimes.wake, gateTimes.woken);
export const powerAt = (t: number): number =>
  through(t, gateTimes.strike + 0.1, gateTimes.woken - 0.4);
