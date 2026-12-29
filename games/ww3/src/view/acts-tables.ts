// The tables that turn the rules' moves into poses: how each throw flies, each strike's two poses, the run-in moves, the dives off the
// top and the holds.

// How each throw flies: how high the one thrown goes (metres), how they tumble (radians, backward), and the poses of the thrower.
export interface Flight {
  readonly peak: number;
  readonly spin: number;
  readonly lift: string;
  readonly land: string;
  readonly face: -1 | 1;
}
export const flights: Readonly<Record<string, Flight>> = {
  armdrag: {
    face: 1,
    land: "grapple",
    lift: "tie",
    peak: 0.9,
    spin: Math.PI * 1.5,
  },
  backbreaker: {
    face: 1,
    land: "kneel",
    lift: "lift",
    peak: 1.2,
    spin: Math.PI / 2,
  },
  belly: { face: 1, land: "arch", lift: "lift", peak: 1.6, spin: Math.PI },
  chokeslam: {
    face: 1,
    land: "slamDown",
    lift: "liftHigh",
    peak: 1.9,
    spin: Math.PI / 2,
  },
  cutter: {
    face: -1,
    land: "fallBack",
    lift: "headlock",
    peak: 0.5,
    spin: -Math.PI / 2,
  },
  ddt: {
    face: -1,
    land: "fallBack",
    lift: "headlock",
    peak: 0.6,
    spin: -Math.PI / 2,
  },
  driver: {
    face: 1,
    land: "sitOut",
    lift: "shoulders",
    peak: 1.9,
    spin: Math.PI,
  },
  neckbreaker: {
    face: 1,
    land: "fallBack",
    lift: "headlock",
    peak: 0.5,
    spin: Math.PI / 2,
  },
  powerbomb: {
    face: 1,
    land: "sitOut",
    lift: "shoulders",
    peak: 2.0,
    spin: Math.PI / 2,
  },
  rana: { face: 1, land: "tuck", lift: "tie", peak: 1.2, spin: Math.PI * 1.5 },
  slam: {
    face: 1,
    land: "slamDown",
    lift: "lift",
    peak: 1.6,
    spin: Math.PI / 2,
  },
  snapmare: {
    face: 1,
    land: "grapple",
    lift: "headlock",
    peak: 0.7,
    spin: Math.PI * 1.5,
  },
  spinebuster: {
    face: 1,
    land: "slamDown",
    lift: "lift",
    peak: 1.0,
    spin: Math.PI / 2,
  },
  suplex: { face: 1, land: "arch", lift: "lift", peak: 1.7, spin: Math.PI },
};
export const plainFlight: Flight = {
  face: 1,
  land: "slamDown",
  lift: "lift",
  peak: 1.2,
  spin: Math.PI / 2,
};

// A strike's two poses (wind-up, contact).
export const strikes: Readonly<Record<string, readonly [string, string]>> = {
  chop: ["chopWind", "chopHit"],
  flurry: ["punchWind", "punchHit"],
  forearm: ["punchWind", "punchHit"],
  headbutt: ["headWind", "headHit"],
  jab: ["punchWind", "punchHit"],
  knee: ["kickWind", "kneeHit"],
  stomp: ["kickWind", "stompHit"],
  superkick: ["kickWind", "kickHit"],
};
export const runs: Readonly<Record<string, string>> = {
  crossbody: "spread",
  lariat: "lariat",
  shoulder: "shoulder",
  spear: "spear",
};
export const dives: Readonly<Record<string, string>> = {
  dropkick: "dropkick",
  elbowdrop: "elbowDrop",
  legdrop: "legDrop",
  moonsault: "tuck",
  splash: "spread",
};
export const holds: Readonly<
  Record<string, readonly [string, number, number]>
> = {
  armbar: ["armbar", 1, 1],
  bearhug: ["bearhug", 0, 0],
  clutch: ["sleeper", 0, 0],
  crab: ["crab", 0, -1],
  lock: ["armbar", 1, 1],
  sleeper: ["sleeper", 0, 0],
};
