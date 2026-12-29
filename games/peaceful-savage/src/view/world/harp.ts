import {
  Box3,
  Group,
  type Material,
  Mesh,
  type MeshStandardMaterial,
  Vector3,
} from "three";

import type { EffectName } from "../../audio.ts";
import { places } from "../../rules/layout.ts";
import type { PlayState } from "../../rules/types.ts";
import { harpNotes } from "../../sound/harp.ts";
import { createDial } from "../fx/dial.ts";
import { energy, type EnergyMaterial } from "../fx/energy.ts";
import { createMotes } from "../fx/motes.ts";
import { clock } from "../matter.ts";
import { glowing, painted, type Tone } from "../palette.ts";
import { shapesOf } from "./modelled.ts";
import { metres } from "./rooms.ts";

// Mama's harp, which the threads of maridium are strung on: a ribbon of mother of pearl with a board of mahogany and a gold bow curling over it
// (art/things/harp.py). It has six courses of four silver strings. Each thread that is brought home runs down one of them as light, and the
// bead over it wakes; with all six it is ready to weave on. It is an instrument all the while: whoever walks along it draws a hand
// across its strings, and it plays by itself as the jackets are made and the threads leave it, one after another. Only seen and heard.
export interface Harp {
  readonly group: Group;
  // The notes just played, once.
  sounds(): readonly EffectName[];
  update(
    state: Pick<PlayState, "jackets" | "moment" | "threads" | "x" | "z">,
    time: number,
    dt: number,
  ): void;
}

const at = new Vector3(metres(places.loom.x), 0, metres(places.loom.z));
// It stands with its back to the wall, so what was modelled to its right is to the room's left.
const inRoom = (x: number, y: number, z: number): Vector3 =>
  new Vector3(at.x - x, y, at.z - z);

// The middle of each course, in the room.
export const courses = (): readonly Vector3[] =>
  harpNotes.map((_, k) => {
    const shape = shapesOf("harp").get(`course${String(k)}`);
    const middle = new Vector3();
    if (shape === undefined) return at.clone().setY(1);
    shape.computeBoundingBox();
    (shape.boundingBox ?? new Box3()).getCenter(middle);
    return inRoom(middle.x, middle.y, middle.z);
  });

// How a plucked string moves: most in its middle, each of a course in its own time.
const swings =
  "float swing_ = pluck * sin(uv.y * 3.14159) * sin(savageClock * 47.0 + floor(uv.x) * 2.4);";
const far = ["#ff7fc0", "#ff8f9c", "#ffc06a", "#9fe3a0", "#7fd6ff", "#b79cff"];

interface Course {
  readonly bead: MeshStandardMaterial;
  readonly floats: readonly Mesh[];
  readonly light: EnergyMaterial;
  readonly pluck: { value: number };
}

function lit(k: number, pluck: { value: number }): EnergyMaterial {
  const made = energy({
    edge: "#ffb43a",
    far: far[k] ?? "#ff7fc0",
    power: 0,
    pulses: 1.5,
    speed: 0.34 + 0.05 * k,
  });
  Object.assign(made.uniforms, { pluck });
  // What runs down each string runs a little behind the one before.
  made.fragmentShader = made.fragmentShader.replace(
    "vWay.y * pulses",
    "(vWay.y - floor(vWay.x) * 0.16) * pulses",
  );
  made.vertexShader = made.vertexShader
    .replace(
      "void main() {",
      `uniform float pluck; uniform float savageClock;\nvoid main() {\n  ${swings}`,
    )
    .replace(
      "vec4(position, 1.0)",
      "vec4(position + vec3(0.3 * swing_, 0.0, swing_), 1.0)",
    );
  return made;
}

// How near somebody walks for a hand to reach the strings, in metres from the wall side; and how near for it to greet them.
const reach = 2.1;
const greets = 2.6;
// Seconds between one string and the next as it is swept, and as the threads leave it to be woven.
const sweep = 0.085;
export const leaving = { after: 0.4, each: 0.5 } as const;

export function buildHarp(tone: Tone): Harp {
  const group = new Group();
  group.name = "harp";
  group.position.copy(at);
  group.rotation.y = Math.PI;
  const shapes = shapesOf("harp");
  const add = (name: string, material: Material, shade = false): Mesh => {
    const mesh = new Mesh(shapes.get(name), material);
    mesh.name = name;
    mesh.castShadow = shade;
    mesh.receiveShadow = shade;
    group.add(mesh);
    return mesh;
  };
  const soft = { beckons: 0.3, key: "harp" } as const;
  const gold = painted(tone, {
    color: "#ffffff",
    stuff: "brass",
    vertexColors: true,
  });
  add("shell", painted(tone, { color: "#efe6f7", stuff: "nacre" }, soft), true);
  // The grain runs the length of the board.
  add(
    "board",
    painted(
      tone,
      { color: "#7c2f1a", stuff: "wood" },
      {
        ...soft,
        key: "harp-board",
        move: "vRest = vec3((position.x + position.y) * 0.7, (position.y - position.x) * 0.7, position.z);",
      },
    ),
    true,
  );
  add("brass", gold, true);
  const sail = painted(
    tone,
    {
      color: "#8fdcd6",
      opacity: 0.42,
      side: 2,
      stuff: "nacre",
      transparent: true,
    },
    { ...soft, key: "harp-sail" },
  );
  sail.depthWrite = false;
  add("sail", sail);
  const line = glowing("#ffab2e", 0);
  add("light", line);
  const heart = glowing("#ffd27a", 0);
  add("heart", heart);
  const strings = harpNotes.map((_, k): Course => {
    const pluck = { value: 0 };
    const name = String(k);
    add(
      `wire${name}`,
      painted(
        tone,
        { color: "#ffffff", stuff: "metal", vertexColors: true },
        {
          key: "plucked",
          move: `  ${swings}\n  transformed += vec3(0.3 * swing_, 0.0, swing_);`,
          uniforms: { pluck },
          vertexHead: "uniform float pluck;",
        },
      ),
    );
    const light = lit(k, pluck);
    add(`course${name}`, light);
    const bead = glowing("#ffd9a0", 0);
    const floats = [add(`bead${name}`, bead), add(`ring${name}`, gold)];
    return { bead, floats, light, pluck };
  });
  const dial = createDial(0.6, 17.3, ["#ffbf4a", "#ff8ad0"]);
  dial.mesh.rotation.x = -Math.PI / 2;
  dial.mesh.position.set(-0.2, 0.062, 0);
  const dust = createMotes({
    colours: ["#ffe2a0", "#ffb52e", "#c9a0ff"],
    count: 60,
    flow: "rise",
    high: 1.8,
    seed: 4_211,
    size: 0.032,
    wide: 0.72,
  });
  dust.points.position.set(0, 0.1, 0);
  group.add(dial.mesh, dust.points);

  // How far the light has run down each course (0 to 1), and when each is to be plucked next.
  const strung = harpNotes.map(() => 0);
  const across = courses().map(({ x }) => x);
  let due: { readonly k: number; readonly when: number }[] = [];
  let heard: EffectName[] = [];
  let begun = false;
  let was: { by: boolean; step: number; x: number } | null = null;
  let wovenAt: number | null = null;
  const play = (k: number): void => {
    const [course, note] = [strings[k], harpNotes[k]];
    if (course === undefined || note === undefined) return;
    course.pluck.value = 0.013;
    heard.push(note);
  };
  const strum = (time: number, back = false): void => {
    due = harpNotes.map((_, k) => ({
      k,
      when: time + (back ? harpNotes.length - 1 - k : k) * sweep,
    }));
  };
  return {
    group,
    sounds() {
      const out = heard;
      heard = [];
      return out;
    },
    update(state, time, dt) {
      if (!state.jackets) wovenAt = null;
      else if (wovenAt === null) wovenAt = begun ? time : -99;
      const [x, z] = [metres(state.x), metres(state.z)];
      const by = Math.hypot(x - at.x, z - at.z) < greets;
      const step = state.moment?.kind === "weave" ? state.moment.step : -1;
      if (was !== null) {
        // It greets whoever comes up to it, and answers every movement of the weaving.
        if (by && !was.by) strum(time);
        else if (step > was.step && step > 0) strum(time, step % 2 === 0);
        else if (at.z - z < reach && Math.abs(x - was.x) < 0.5) {
          const from = was.x;
          across.forEach((one, k) => {
            if ((from - one) * (x - one) < 0) play(k);
          });
        }
      }
      was = { by, step, x };
      for (const { k, when } of due) if (when <= time) play(k);
      due = due.filter(({ when }) => when > time);
      let whole = 0;
      strings.forEach(({ bead, floats, light, pluck }, k) => {
        const gone = wovenAt ?? Number.POSITIVE_INFINITY;
        const here =
          k < state.threads && time < gone + leaving.after + k * leaving.each;
        const before = strung[k] ?? 0;
        const now = begun
          ? Math.min(1, Math.max(0, before + (here ? dt : -dt) / 0.9))
          : Number(here);
        // A thread lets go of its strings with a note.
        if (before === 1 && now < 1) play(k);
        strung[k] = now;
        whole += now / harpNotes.length;
        light.uniforms.drawn.value = now * 1.001;
        light.uniforms.strength.value =
          Math.min(1, now * 3) * (0.9 + pluck.value * 130);
        light.visible = now > 0;
        bead.emissiveIntensity = 0.06 + now * 1.5 + pluck.value * 110 * now;
        for (const part of floats)
          part.position.y = 0.008 * Math.sin(time * 1.1 + k * 1.3);
        pluck.value *= Math.exp(-dt * 3.2);
      });
      begun = true;
      line.emissiveIntensity =
        0.5 + 0.9 * whole + 0.15 * whole * Math.sin(clock.value * 1.7);
      const ready = Math.max(0, whole * harpNotes.length - 5);
      heart.emissiveIntensity =
        0.1 + ready * (2.2 + 0.5 * Math.sin(clock.value * 2.4));
      dial.show(whole, 0.25 + 0.55 * ready);
      dust.show(0.25 * whole + 0.75 * ready);
    },
  };
}
