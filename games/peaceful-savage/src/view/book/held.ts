import {
  Group,
  Mesh,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";

import { library } from "../../script/books.ts";
import { createMotes } from "../fx/motes.ts";
import type { Placed } from "../family.ts";
import { eyesAhead, heldAhead, heldUnder } from "../holding.ts";
import type { Look } from "../reading.ts";
import { slotOf } from "../world/books.ts";
import { createOpenBook, page } from "./open-book.ts";

// A book the lead reads, taken down from its place on the shelf and held before their eyes. The camera is their eyes; the room behind goes
// dark, and dust hangs in the light.
export interface Framed {
  readonly eye: Vector3;
  readonly fov: number;
  readonly look: Vector3;
}

export interface Held {
  readonly group: Group;
  // Where the camera is to stand while something is looked at (null when nothing is). `wide` is the picture's width over its height.
  update(
    look: Look | null,
    lead: Placed | null,
    time: number,
    wide: number,
  ): Framed | null;
}

const ease = (t: number): number => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

// Words a second, once it is before the eyes.
const pace = 3.1;
const before = 0.9;

export function createHeld(): Held {
  const group = new Group();
  group.name = "held";
  group.visible = false;
  const book = createOpenBook();
  const stage = new Group();
  // The dark behind.
  const dark = { value: 0 };
  const veil = new Mesh(
    new PlaneGeometry(5, 4),
    new ShaderMaterial({
      depthWrite: false,
      fragmentShader:
        "varying vec2 vAt; uniform float dark; void main() { float d = length((vAt - 0.5) * vec2(2.6, 2.4)); gl_FragColor = vec4(mix(vec3(0.035, 0.022, 0.07), vec3(0.008, 0.004, 0.02), smoothstep(0.1, 0.8, d)), dark * (0.86 + 0.12 * smoothstep(0.1, 0.7, d))); }",
      transparent: true,
      uniforms: { dark },
      vertexShader:
        "varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    }),
  );
  veil.position.z = -0.3;
  const dust = createMotes({
    colours: ["#ffd98a", "#fff3cf", "#bfe8ff"],
    count: 60,
    flow: "rise",
    high: 0.7,
    seed: 919,
    size: 0.008,
    wide: 0.42,
  });
  dust.points.position.set(0, -0.35, -0.1);
  stage.add(veil, dust.points);
  group.add(stage, book.group);
  const eye = new Vector3();
  const centre = new Vector3();
  const ahead = new Vector3();
  const facing = new Quaternion();
  const slot = new Vector3();
  return {
    group,
    update(look, lead, time, wide) {
      group.visible = look !== null && lead !== null;
      if (look === null || lead === null) return null;
      const { at, near, since } = look;
      const { yaw } = lead;
      ahead.set(Math.sin(yaw), 0, Math.cos(yaw));
      // Before the face, held a little down, tilted up to the eyes.
      eye
        .copy(lead.at)
        .setY(lead.at.y + lead.height * 0.9)
        .addScaledVector(ahead, eyesAhead);
      centre
        .copy(eye)
        .addScaledVector(ahead, heldAhead - eyesAhead)
        .setY(eye.y - heldUnder);
      const away = eye.distanceTo(centre);
      stage.position.copy(centre);
      stage.lookAt(eye);
      facing.copy(stage.quaternion);
      dark.value = ease(near * 1.4);
      dust.show(near);
      const read = Math.max(0, (since - before) * pace);
      const upright = wide < 0.85;
      const aim = centre.clone();
      const title = library[at.book % library.length];
      if (title !== undefined)
        book.show(
          title,
          ease((near - 0.5) * 2),
          at.opening,
          at.turned,
          near < 1 ? 0 : read,
        );
      // Out of its place, up in an arc, and round to face the reader as it comes.
      const up = ease(near * 1.25);
      slot.copy(slotOf(at.book));
      const side = new Vector3(1, 0, 0).applyQuaternion(facing);
      const open = ease((near - 0.5) * 2);
      const goal = centre
        .clone()
        .addScaledVector(side, -(1 - open) * page.wide * 0.5);
      book.group.position
        .copy(slot)
        .lerp(goal, up)
        .setY(
          slot.y +
            (goal.y - slot.y) * up +
            0.1 * Math.sin(Math.PI * up) +
            0.003 * Math.sin(time * 1.1) * open,
        );
      book.group.quaternion
        .setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2)
        .slerp(facing, up);
      // On a picture taller than it is wide, one page at a time: the words.
      if (upright) aim.addScaledVector(side, page.wide * 0.5 * open);
      const across_ = upright ? page.wide * 1.16 : page.wide * 2.3;
      const high = page.high * 1.16;
      const half = Math.max(high, across_ / Math.max(0.2, wide)) / 2;
      return {
        eye: eye.clone(),
        fov: (Math.atan(half / away) * 360) / Math.PI,
        look: aim,
      };
    },
  };
}
