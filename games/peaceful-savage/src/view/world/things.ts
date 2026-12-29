import { Group, Object3D, PointLight, type Vector3 } from "three";

import type { ZoneId } from "../../rules/constants.ts";
import { zoneAt } from "../../rules/geometry.ts";
import { lamps, things } from "../../rules/things.ts";
import { turnedGrain } from "../mahogany.ts";
import { glowing, painted } from "../palette.ts";
import { metres, type Rooms } from "./rooms.ts";
import { propFor } from "./props.ts";
import { turned } from "./shapes.ts";
import { groundAt } from "./ground.ts";
import { buildLamp } from "./lamp.ts";

// Everything a hand can touch in the house and the meadow, each built from a few solids, and each answering a touch in its own way: a
// door swings, a drawer slides, a tap runs, a globe spins, a drum bounces, a plant sways and blooms, a screen lights, a seat glows, the
// traffic light cycles. Touched or not, on or off, comes from the rules; how it moves is the view's alone.
type Kind =
  | "bounce"
  | "cabinet"
  | "flow"
  | "screen"
  | "seat"
  | "signal"
  | "spinner"
  | "sway";

interface Spec extends Stood {
  readonly accent: string;
  readonly colour: string;
  readonly kind: Kind;
  readonly lift: number;
  readonly size: readonly [number, number, number];
}

// How a thing stands where the rules have it: turned (its front is +z unturned), moved a little (to sit on the box the rules block
// for it), and on a small stand of its own where it is lifted with nothing under it. A seat the furniture already draws is not drawn
// again (`drawn` false): the couch, the beds, the armchair, the bench, the porch's chairs, the swing (and the books, which have
// their shelves, the fire bowls, `fire.ts`, and the curtains, `curtain.ts`).
interface Stood {
  readonly drawn?: boolean;
  readonly shift?: readonly [number, number];
  readonly stand?: boolean;
  readonly turn?: number;
}

const spec = (
  kind: Kind,
  size: readonly [number, number, number],
  colour: string,
  accent = "#ffc75a",
  lift = 0,
  stood: Stood = {},
): Spec => ({ accent, colour, kind, lift, size, ...stood });

const quarter = Math.PI / 2;
const furnished = spec("seat", [1, 1, 1], "#999999", "#ffc75a", 0, {
  drawn: false,
});

const specs: Readonly<Record<string, Spec>> = {
  armchair: furnished,
  bench: furnished,
  bigbed: furnished,
  bluebells: spec("sway", [1.2, 0.6, 1.2], "#4f6fd8", "#9fb6ff"),
  books: furnished,
  fireeast: furnished,
  firewest: furnished,
  chair: spec("seat", [0.44, 0.46, 0.44], "#d79b4a", "#ffc75a", 0, {
    turn: quarter,
  }),
  // What hangs on a wall hangs flat against it, facing the room.
  clock: spec("spinner", [0.45, 0.45, 0.08], "#c99a52", "#2a1b10", 1.9, {
    shift: [0.15, 0],
    turn: -quarter,
  }),
  coats: spec("cabinet", [1.16, 1.75, 0.3], "#7d5a8c", "#e0b45a", 0, {
    shift: [-0.1, 0.36],
    turn: quarter,
  }),
  couch: furnished,
  curtain: furnished,
  drum: spec("bounce", [0.45, 0.35, 0.45], "#d94f2f", "#ffe4b0"),
  fridge: spec("cabinet", [0.9, 2.0, 0.7], "#e9e6df", "#bfe9ff", 0, {
    shift: [-0.1, 0],
    turn: quarter,
  }),
  globe: spec("spinner", [0.35, 0.35, 0.35], "#2f8fa6", "#7bd17b", 0.75, {
    stand: true,
  }),
  hallplant: spec("sway", [0.5, 1.4, 0.5], "#3f8a4a", "#f2c14e", 0, {
    shift: [0.14, 0],
  }),
  ice: spec("flow", [0.3, 0.4, 0.3], "#cfe8f2", "#e8fbff", 0.92),
  juice: spec("flow", [0.18, 0.3, 0.18], "#f2a33a", "#ffb84a", 0.95),
  kaibed: furnished,
  monitor: spec("screen", [0.6, 0.4, 0.05], "#1a1d24", "#7fd0ff", 0.78),
  musicbox: spec("spinner", [0.25, 0.15, 0.2], "#b23a6a", "#ffd27a", 0.75, {
    stand: true,
  }),
  photos: spec("screen", [1.2, 0.8, 0.05], "#6b4a2c", "#ffd9a0", 1.5, {
    shift: [-0.06, 0],
    turn: quarter,
  }),
  plant: spec("sway", [0.45, 1.2, 0.45], "#2f7d4f", "#ff9ec9", 0, {
    shift: [0, 0.12],
  }),
  poppies: spec("sway", [1.4, 0.6, 1.4], "#d8402f", "#ffcf5a"),
  porchchair: furnished,
  porchpod: furnished,
  postbox: spec("cabinet", [0.45, 1.2, 0.45], "#3a6fb5", "#ffc75a"),
  projector: spec("spinner", [0.3, 0.3, 0.3], "#2b2f6e", "#fff3c4", 0.05),
  records: spec("spinner", [0.42, 0.12, 0.42], "#1b1b1b", "#d24a4a", 0.7, {
    stand: true,
  }),
  rocket: spec("bounce", [0.25, 0.65, 0.25], "#e85d4a", "#ffd27a"),
  swing: furnished,
  tap: spec("flow", [0.18, 0.4, 0.18], "#b9c4cc", "#9fdcff", 0.92),
  toaster: spec("bounce", [0.3, 0.2, 0.2], "#c7c9cc", "#ffb84a", 0.92),
  toychest: spec("cabinet", [1.0, 0.6, 0.6], "#b5793a", "#ffd27a", 0, {
    shift: [0, -0.3],
  }),
  trafficlight: spec("signal", [0.3, 3.2, 0.3], "#2f3138", "#ff5a4a"),
  vanity: spec("cabinet", [0.9, 0.8, 0.45], "#d8b48a", "#ffd27a", 0, {
    shift: [-0.075, 0],
    turn: quarter,
  }),
  wardrobe: spec("cabinet", [1.6, 2.1, 0.6], "#8a5a3a", "#ffd27a", 0, {
    shift: [0.3, 0],
    turn: -quarter,
  }),
  whiteboard: spec("screen", [1.4, 0.9, 0.05], "#f4f4f0", "#ffcf5a", 1.2, {
    shift: [-0.06, 0],
    turn: quarter,
  }),
  window: spec("screen", [0.88, 1.2, 0.06], "#7aa6c9", "#ffe9a8", 1.4, {
    shift: [0.16, 0.04],
    turn: -quarter,
  }),
  zorabed: furnished,
};

export interface Thing {
  readonly group: Object3D;
  update(
    on: boolean,
    touched: boolean,
    time: number,
    dt: number,
    people: readonly Vector3[],
  ): void;
}

function build(id: string, zone: ZoneId, rooms: Rooms): Thing {
  const look = specs[id] ?? spec("bounce", [0.3, 0.3, 0.3], "#999999");
  const body = painted(rooms.tones[zone], {
    color: look.colour,
  });
  const accent = glowing(look.accent, 0.1);
  const group = new Group();
  const moving = new Group();
  moving.position.set(look.shift?.[0] ?? 0, look.lift, look.shift?.[1] ?? 0);
  moving.rotation.y = look.turn ?? 0;
  group.add(moving);
  let swing = 0;
  let kick = 0;
  let wasOn = false;
  if (look.drawn === false) return { group, update: () => undefined };
  const props = propFor(id, {
    accent,
    body,
    size: look.size,
    tone: rooms.tones[zone],
  });
  moving.add(...props.parts);
  // A stand of its own for what would otherwise hang in the air: a small round table on one leg.
  if (look.stand === true) {
    const lift = look.lift - 0.01;
    group.add(
      turned(
        painted(
          rooms.tones[zone],
          { color: "#ffffff", stuff: "mahogany" },
          turnedGrain,
        ),
        [
          [0.13, 0],
          [0.13, 0.02],
          [0.03, 0.05],
          [0.024, lift * 0.5],
          [0.04, lift - 0.05],
          [0.19, lift - 0.025],
          [0.19, lift],
          [0, lift],
        ],
        [0, 0, 0],
      ),
    );
  }
  return {
    group,
    update(on, touched, time, dt, people) {
      if (on !== wasOn) kick = 1;
      wasOn = on;
      kick = Math.max(0, kick - dt * 1.6);
      swing += ((on ? 1 : 0) - swing) * (1 - Math.exp(-4 * dt));
      accent.emissiveIntensity =
        (touched ? 0.15 + swing * 1.6 : 0.05) *
        (look.kind === "cabinet" || look.kind === "screen" ? 0.4 : 1);
      if (props.stream !== undefined) props.stream.visible = on;
      if (props.lid !== undefined) props.lid.rotation.x = -swing * 1.1;
      if (props.door !== undefined) props.door.rotation.y = -swing * 1.3;
      if (props.opens !== undefined) {
        const about = people
          .map((at) => moving.worldToLocal(at.clone()))
          .map(({ x, z }) => ({ across: x, out: z }));
        props.opens(swing, time, about);
      }
      if (props.turns !== undefined) props.turns.rotation.y += dt * swing * 3;
      if (look.kind === "bounce")
        moving.position.y =
          look.lift + Math.abs(Math.sin(kick * Math.PI * 3)) * kick * 0.25;
      else if (look.kind === "sway")
        moving.rotation.z =
          Math.sin(time * 2.2) * (0.03 + kick * 0.25) + swing * 0.05;
      else if (look.kind === "signal")
        props.lights?.forEach((light, index) => {
          light.visible = !on || Math.floor(time) % 3 === index;
        });
    },
  };
}

export interface ThingSet {
  readonly group: Group;
  update(
    state: {
      readonly lamps: readonly boolean[];
      readonly thingsOn: readonly boolean[];
      readonly thingsTouched: readonly boolean[];
    },
    time: number,
    dt: number,
    // Where each of the family is, for a door not to go through them.
    people?: readonly Vector3[],
  ): void;
}

// The floor (or, outside, the ground) under a place on the plan.
const floorAt = (at: { readonly x: number; readonly z: number }): number =>
  at.z < 0 ? groundAt(metres(at.x), metres(at.z)) : 0;

// Every thing and every lamp, at its place on the plan. Each lamp (lamp.ts) has a real light in it where `lights` allows.
export function buildThings(rooms: Rooms, lights: boolean): ThingSet {
  const group = new Group();
  const built = things.map((thing) => {
    const made = build(thing.id, zoneAt(thing), rooms);
    made.group.position.set(metres(thing.x), floorAt(thing), metres(thing.z));
    group.add(made.group);
    return made;
  });
  const bulbs = lamps.map((lamp) => {
    const zone = zoneAt(lamp);
    const holder = new Group();
    holder.position.set(metres(lamp.x), floorAt(lamp), metres(lamp.z));
    const { bulb, filament, group: made } = buildLamp(rooms.tones[zone]);
    holder.add(made);
    const light = lights ? new PointLight("#ffc77a", 0, 9, 1.6) : null;
    if (light !== null) {
      light.position.y = 1.6;
      holder.add(light);
    }
    group.add(holder);
    return { bulb, filament, light };
  });
  return {
    group,
    update(state, time, dt, people = []) {
      built.forEach((thing, index) =>
        thing.update(
          state.thingsOn[index] === true,
          state.thingsTouched[index] === true,
          time,
          dt,
          people,
        ),
      );
      bulbs.forEach(({ bulb, filament, light }, index) => {
        const on = state.lamps[index] === true;
        bulb.emissiveIntensity +=
          ((on ? 3 : 0.05) - bulb.emissiveIntensity) * Math.min(1, dt * 5);
        filament.uniforms.strength.value = bulb.emissiveIntensity * 0.55;
        if (light !== null) light.intensity = bulb.emissiveIntensity * 0.95;
      });
    },
  };
}
