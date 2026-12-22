import { full, maxTicks } from "./rules/constants.ts";
import { at, type Point } from "./rules/geometry.ts";
import { dragonRules } from "./rules/index.ts";
import { advanceTo } from "./rules/tick.ts";
import type { PlayState } from "./rules/types.ts";
import type { InputType, Outcome } from "./session.ts";

// After the end: the run is over, scored and sent, and the little dragon is still there with the ancient one, for as long as anybody likes,
// while the credits go by. It walks, hops, rolls and breathes by the same rules as ever, but nothing here is recorded, scored or sent, nothing
// can hurt it, and nothing can be lost. The ancient one minds it: it bows when the little one comes up, lifts it on its brow to see the stars,
// answers its fire with its own, and laughs when it bounces. And what Defu dropped can be picked up.
export const dropNames = ["codex", "teddy", "mirror", "plans", "sack"] as const;
export type DropName = (typeof dropNames)[number];
export const dropSpots: Readonly<Record<DropName, Point>> = {
  codex: at(-6_000, -176_400),
  mirror: at(-10_400, -174_600),
  plans: at(4_800, -164_200),
  sack: at(-1_400, -182_800),
  teddy: at(-3_400, -179_200),
};

// Where the ancient one sits and the way it faces (radians, from south round to the east), and where its chin comes down to.
export const elderAt: Point = at(-7_500, -164_500);
export const elderFaces = 0.62;
const ahead = (far: number, aside = 0): Point =>
  at(
    Math.round(
      elderAt.x + Math.sin(elderFaces) * far + Math.cos(elderFaces) * aside,
    ),
    Math.round(
      elderAt.z + Math.cos(elderFaces) * far - Math.sin(elderFaces) * aside,
    ),
  );
export const chinSpot = ahead(4_300);
// What of it is in the way: its body, its paws, its tail lying round.
const lumps: readonly {
  readonly where: Point;
  readonly size: number;
  readonly tail?: boolean;
}[] = [
  { size: 2_300, where: ahead(-900) },
  { size: 900, where: ahead(1_000, 1_250) },
  { size: 900, where: ahead(1_000, -1_250) },
  { size: 900, tail: true, where: ahead(-3_700, 900) },
  { size: 700, tail: true, where: ahead(-3_600, 2_900) },
  { size: 500, tail: true, where: ahead(-1_600, 3_950) },
];

export type ElderMood = "rest" | "bow" | "lift" | "fire" | "laugh";
export interface Scene {
  // Ticks since it began; what has been picked up (bits), and when the last was.
  readonly ticks: number;
  readonly got: number;
  readonly gotAt: number;
  // What the ancient one is doing, and since when; and how many things it has said.
  readonly mood: ElderMood;
  readonly since: number;
  readonly said: number;
}

export interface Encore {
  readonly act: () => void;
  readonly input: (
    type: InputType,
    fields?: Readonly<Record<string, number>>,
  ) => Outcome;
  readonly scene: () => Scene;
  // As it is drawn: the run it was, still going.
  readonly state: () => PlayState;
  readonly tick: () => void;
}

// Whether a state is one of these and not a run: the rules themselves never leave a run going that has been won.
export const inEncore = (state: PlayState): boolean =>
  state.cause === "hatched" && !state.ended;

const never = Number.MAX_SAFE_INTEGER;
const fireFor = 130;
const laughFor = 70;
const near = (state: PlayState, to: Point): number =>
  Math.hypot(state.x - to.x, state.z - to.z);

// The state the rules go on from: well, on its feet before the ancient one, and Defu gone.
function begun(won: PlayState): PlayState {
  const where = ahead(7_600, -400);
  return {
    ...won,
    airborne: 0,
    bolt: null,
    breathing: false,
    cause: null,
    charging: false,
    ended: false,
    facing: 14,
    fire: full,
    health: full,
    hurt: 0,
    lastHurt: -1,
    moment: 0,
    momentAt: 0,
    rolling: 0,
    running: false,
    stamina: full,
    tick: 600,
    way: -1,
    world: 600,
    x: where.x,
    z: where.z,
  };
}

// Kept so, whatever it gets up to: no rocket to crack again, no Defu, nothing spent, no end.
function calm(state: PlayState): PlayState {
  const { lair } = state;
  return {
    ...state,
    fire: full,
    health: full,
    stamina: full,
    lair:
      lair === null
        ? null
        : {
            ...lair,
            aim: null,
            laserAt: never,
            launchAt: never,
            spilled: false,
            waveAt: never,
          },
    plasma: Math.max(state.plasma, 0),
    ...(state.tick > maxTicks - 900 ? { tick: 600, world: 600 } : {}),
  };
}

// Out of the ancient one's way.
function clear(state: PlayState): PlayState {
  let { x, z } = state;
  for (const { size, tail, where } of lumps) {
    // Its tail can be hopped over.
    if (tail === true && state.airborne > 0) continue;
    const dx = x - where.x;
    const dz = z - where.z;
    const far = Math.hypot(dx, dz);
    if (far >= size) continue;
    const out = far < 1 ? { x: 0, z: 1 } : { x: dx / far, z: dz / far };
    x = Math.round(where.x + out.x * size);
    z = Math.round(where.z + out.z * size);
  }
  return x === state.x && z === state.z ? state : { ...state, x, z };
}

export function createEncore(won: PlayState): Encore {
  let state = calm(begun(won));
  let scene: Scene = {
    got: 0,
    gotAt: -999,
    mood: "rest",
    said: 0,
    since: 0,
    ticks: 0,
  };
  // How long it has been breathing, and how many hops it has made, near the ancient one.
  let blown = 0;
  let hops = state.hops;
  const turn = (mood: ElderMood, says = false): void => {
    scene = {
      ...scene,
      mood,
      said: scene.said + (says ? 1 : 0),
      since: scene.ticks,
    };
  };
  const setDown = (): void => {
    const where = ahead(5_300);
    state = { ...state, airborne: 0, way: -1, x: where.x, z: where.z };
    turn("bow");
  };
  const apply = (
    type: InputType,
    fields: Readonly<Record<string, number>> = {},
  ): Outcome => {
    const stepped = dragonRules.step(state, {
      data: { ...fields, tick: state.tick },
      type,
    });
    if (!stepped.ok) return stepped;
    state = calm(stepped.state);
    return { ok: true };
  };
  const mind = (): void => {
    const off = near(state, chinSpot);
    if (state.breathing && off < 9_000) blown += 1;
    else {
      if (blown > 12 && (scene.mood === "rest" || scene.mood === "bow"))
        turn("fire");
      blown = 0;
    }
    if (off > 6_500) hops = state.hops;
    const idle = scene.mood === "rest" || scene.mood === "bow";
    if (idle && state.hops - hops >= 3 && state.airborne === 0) {
      hops = state.hops;
      turn("laugh");
    }
    const held = scene.ticks - scene.since;
    switch (scene.mood) {
      case "rest":
        if (off < 2_600 && held > 20) turn("bow", true);
        break;
      case "bow":
        if (off > 4_600) turn("rest");
        break;
      case "fire":
        if (held > fireFor) turn("rest");
        break;
      case "laugh":
        if (held > laughFor) turn("rest");
        break;
      case "lift":
        break;
    }
    dropNames.forEach((name, k) => {
      if (((scene.got >> k) & 1) === 1 || near(state, dropSpots[name]) > 1_000)
        return;
      scene = { ...scene, got: scene.got | (1 << k), gotAt: scene.ticks };
    });
  };
  return {
    act() {
      if (scene.mood === "bow" && scene.ticks - scene.since > 24)
        turn("lift", true);
      else if (scene.mood === "lift" && scene.ticks - scene.since > 45)
        setDown();
    },
    input(type, fields) {
      if (scene.mood !== "lift") return apply(type, fields);
      // Up there it can only hop down.
      if (type === "hop" && scene.ticks - scene.since > 45) setDown();
      return { ok: false, reason: "it is a long way down" };
    },
    scene: () => scene,
    state: () => ({
      ...state,
      cause: "hatched",
      lair: state.lair === null ? null : { ...state.lair, spilled: true },
    }),
    tick() {
      scene = { ...scene, ticks: scene.ticks + 1 };
      state = clear(calm(advanceTo(state, state.tick + 1)));
      if (state.ended) state = { ...state, cause: null, ended: false };
      mind();
    },
  };
}
