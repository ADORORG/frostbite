import { full, maxTicks } from "./rules/constants.ts";
import { at, type Point } from "./rules/geometry.ts";
import { dragonRules } from "./rules/index.ts";
import { advanceTo } from "./rules/tick.ts";
import type { PlayState } from "./rules/types.ts";
import { aheadOf, clearOf, seated, type Stead, stepOn } from "./riding.ts";
import type { InputType, Outcome } from "./session.ts";

// After the end: the run is over, scored and sent, and the little dragon is still there with the ancient one, for as long as anybody likes,
// while the credits go by. It walks, hops, rolls and breathes by the same rules as ever, but nothing here is recorded, scored or sent, nothing
// can hurt it, and nothing can be lost. The ancient one minds it: it bows when the little one comes up, answers its fire with its own, and
// laughs when it bounces. The little one can climb up its back, or step on to its brow, and from there it can be ridden (`riding.ts`), and
// flown away on, which is how it all ends. And what Defu dropped can be picked up.
export const dropNames = ["codex", "teddy", "mirror", "plans", "sack"] as const;
export type DropName = (typeof dropNames)[number];
export const dropSpots: Readonly<Record<DropName, Point>> = {
  codex: at(-6_000, -176_400),
  mirror: at(-10_400, -174_600),
  plans: at(4_800, -164_200),
  sack: at(-1_400, -182_800),
  teddy: at(-3_400, -179_200),
};

// Where its chin comes down to, and where its back can be climbed from, by its tail.
export const chinSpot = aheadOf(seated, 4_300);
export const backOf = (stead: Stead): Point => aheadOf(stead, -2_000);

// `climb`: the little one is on its way up its back; `ride`: up on its brow, telling it where to go; `fly`: they are away, over the wall and
// over the land (a film, `flightFor` ticks of it); `title`: and that is the end.
export type ElderMood =
  "rest" | "bow" | "climb" | "ride" | "fire" | "laugh" | "fly" | "title";
export interface Scene {
  // Ticks since it began; what has been picked up (bits), and when the last was.
  readonly ticks: number;
  readonly got: number;
  readonly gotAt: number;
  // What the ancient one is doing, and since when; and how many things it has said.
  readonly mood: ElderMood;
  readonly since: number;
  readonly said: number;
  // Where it is and how it goes; whether it is breathing fire at a word from its brow; and whether the little one came up by its back.
  readonly stead: Stead;
  readonly blowing: boolean;
  readonly behind: boolean;
}
// How long the climb up its back takes, and the flight.
export const climbFor = 150;
export const flightFor = 930;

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

// Whether the little one is up on it.
export const aloft = (mood: ElderMood): boolean =>
  mood === "climb" || mood === "ride" || mood === "fly" || mood === "title";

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
  const where = aheadOf(seated, 7_600, -400);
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

export function createEncore(won: PlayState): Encore {
  let state = calm(begun(won));
  let scene: Scene = {
    got: 0,
    gotAt: -999,
    mood: "rest",
    said: 0,
    since: 0,
    ticks: 0,
    behind: false,
    blowing: false,
    stead: seated,
  };
  // Where it has been told to go, and whether to hurry.
  let way = -1;
  let fast = false;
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
  const held = (): number => scene.ticks - scene.since;
  const settled = (): number => near(state, aheadOf(scene.stead, 4_300));
  // Up on to its brow, or on to its tail and up its back.
  const mount = (behind: boolean): void => {
    way = -1;
    fast = false;
    apply("fire", { on: 0 });
    apply("move", { way: -1 });
    scene = { ...scene, behind, blowing: false };
    turn(behind ? "climb" : "ride", true);
  };
  const setDown = (): void => {
    const where = aheadOf(scene.stead, 5_300);
    state = { ...state, airborne: 0, way: -1, x: where.x, z: where.z };
    scene = {
      ...scene,
      blowing: false,
      stead: { ...scene.stead, pace: 0, spin: 0 },
    };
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
    const off = settled();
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
    switch (scene.mood) {
      case "rest":
        if (off < 2_600 && held() > 20) turn("bow", true);
        break;
      case "bow":
        if (off > 4_600) turn("rest");
        break;
      case "fire":
        if (held() > fireFor) turn("rest");
        break;
      case "laugh":
        if (held() > laughFor) turn("rest");
        break;
      case "climb": {
        // Its paws go as if it walked that far over the floor.
        const { face } = scene.stead;
        state = {
          ...state,
          x: state.x + Math.round(Math.sin(face) * 46),
          z: state.z + Math.round(Math.cos(face) * 46),
        };
        if (held() >= climbFor) turn("ride");
        break;
      }
      case "ride":
        scene = { ...scene, stead: stepOn(scene.stead, way, fast) };
        break;
      case "fly":
        if (held() >= flightFor) turn("title");
        break;
      case "title":
        break;
    }
    if (aloft(scene.mood)) return;
    dropNames.forEach((name, k) => {
      if (((scene.got >> k) & 1) === 1 || near(state, dropSpots[name]) > 1_000)
        return;
      scene = { ...scene, got: scene.got | (1 << k), gotAt: scene.ticks };
    });
  };
  return {
    act() {
      if (scene.mood === "bow" && held() > 24 && settled() < 4_600)
        mount(false);
      else if (
        (scene.mood === "rest" || scene.mood === "bow") &&
        near(state, backOf(scene.stead)) < 3_500
      )
        mount(true);
      else if (scene.mood === "ride" && held() > 45) setDown();
      // The film can be cut short.
      else if (scene.mood === "fly" && held() > 30) turn("title");
    },
    input(type, fields = {}) {
      if (!aloft(scene.mood)) return apply(type, fields);
      if (scene.mood === "ride") {
        if (type === "move") way = fields.way ?? -1;
        else if (type === "run") fast = fields.on === 1;
        else if (type === "fire")
          scene = { ...scene, blowing: fields.on === 1 };
        else if ((type === "hop" || type === "fly") && held() > 45)
          turn("fly", false);
      }
      return { ok: false, reason: "it is a long way down" };
    },
    scene: () => scene,
    // Up there, what it has been told to do is what it is seen to want.
    state: () => ({
      ...state,
      ...(scene.mood === "ride"
        ? { breathing: scene.blowing, running: fast, way }
        : {}),
      cause: "hatched",
      lair: state.lair === null ? null : { ...state.lair, spilled: true },
    }),
    tick() {
      scene = { ...scene, ticks: scene.ticks + 1 };
      state = calm(advanceTo(state, state.tick + 1));
      if (!aloft(scene.mood))
        state = { ...state, ...clearOf(state, scene.stead) };
      if (state.ended) state = { ...state, cause: null, ended: false };
      mind();
    },
  };
}
