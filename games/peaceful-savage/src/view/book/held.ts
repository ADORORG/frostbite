import {
  Box3,
  CylinderGeometry,
  Group,
  Mesh,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";

import { relics } from "../../rules/collect.ts";
import { library } from "../../script/books.ts";
import { clueLines } from "../../script/lines.ts";
import { createDial } from "../fx/dial.ts";
import { createMotes } from "../fx/motes.ts";
import type { Placed } from "../family.ts";
import { eyesAhead, heldAhead, heldUnder } from "../holding.ts";
import type { Look } from "../reading.ts";
import { slotOf } from "../world/books.ts";
import { modelled } from "../world/modelled.ts";
import { plainStuff, relicAlone, relicStuffs } from "../world/relics.ts";
import { drawWords, type Room } from "./lettering.ts";
import { createOpenBook, page } from "./open-book.ts";
import { paper } from "./paper.ts";

// What the lead looks at closely, before their eyes: a book taken down from its place on the shelf, a clue unrolled between its rods, a
// relic turning in the light. The camera is their eyes; the room behind goes dark, and dust hangs in the light.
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
const scrollTall = 0.62;
const scrollRoom: Room = { from: 0.08, margin: 0.09, to: scrollTall - 0.08 };
const scrollWide = 0.44;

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
  // The scroll: a sheet between two rods.
  const scroll = new Group();
  const sheet = paper("scroll", "#e2c88e");
  const parchment = new Mesh(new PlaneGeometry(1, 1), sheet.material);
  const rods = [1, -1].map((s) => {
    const rod = new Group();
    const roll = new Mesh(
      new CylinderGeometry(0.017, 0.017, scrollWide * 1.005, 24).rotateZ(
        Math.PI / 2,
      ),
      paper("scroll", "#c9a86c").material,
    );
    const ends = modelled("scroll", relicStuffs(), plainStuff());
    for (const part of ends.children)
      part.visible = part.name === "wood" || part.name === "brass";
    ends.scale.set((scrollWide / 0.26) * 0.98, 1, 1);
    rod.add(roll, ends);
    rod.userData.side = s;
    scroll.add(rod);
    return rod;
  });
  scroll.add(parchment);
  // A relic, and the dial of light behind it.
  const shown = new Group();
  const dial = createDial(0.24, 71.4, ["#ffbf4a", "#7fd8ff"]);
  dial.mesh.rotation.x = 0;
  dial.mesh.position.z = -0.12;
  const floor = new Mesh(
    new CylinderGeometry(0.15, 0.156, 0.014, 56),
    relicStuffs().brass,
  );
  shown.add(dial.mesh, floor);
  const known = relics.map(({ id }) => {
    const thing = relicAlone(id);
    thing.visible = false;
    // How high its middle is, so each hangs in the middle of the light.
    const size = new Box3().setFromObject(thing);
    shown.add(thing);
    return { foot: size.min.y, middle: (size.min.y + size.max.y) / 2, thing };
  });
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
  stage.add(veil, scroll, shown, dust.points);
  group.add(stage, book.group);
  let unrolled = -1;
  let count = 0;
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
      book.group.visible = at.kind === "book";
      scroll.visible = at.kind === "clue";
      shown.visible = at.kind === "relic";
      const aim = centre.clone();
      let across_: number;
      let high: number;
      if (at.kind === "book") {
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
        across_ = upright ? page.wide * 1.16 : page.wide * 2.3;
        high = page.high * 1.16;
      } else if (at.kind === "clue") {
        const line = clueLines[at.index] ?? "";
        if (unrolled !== at.index) {
          unrolled = at.index;
          const made = drawWords(line, scrollTall, scrollRoom, () => undefined);
          count = made?.count ?? 0;
          sheet.write(made?.texture ?? null);
        }
        const open = ease(near * 1.3 - 0.3);
        const tall = scrollWide * scrollTall * Math.max(0.02, open);
        parchment.scale.set(scrollWide, tall, 1);
        rods.forEach((rod, k) => {
          rod.position.set(0, (k === 0 ? 1 : -1) * (tall / 2 + 0.012), 0.004);
          rod.rotation.x = (k === 0 ? -1 : 1) * open * 6;
        });
        sheet.read(Math.min(count + 9, read));
        scroll.scale.setScalar(0.5 + 0.5 * ease(near * 1.6));
        across_ = scrollWide * 1.42;
        high = scrollWide * scrollTall * 1.7;
      } else {
        known.forEach(({ foot, middle, thing }, k) => {
          thing.visible = k === at.index;
          if (!thing.visible) return;
          thing.position.y = -middle;
          thing.rotation.y = -0.5 + time * 0.55;
          floor.position.y = foot - middle - 0.008;
        });
        shown.scale.setScalar(Math.max(0.01, ease(near * 1.3)) * 0.92);
        dial.show(near * 1.1, 0.5);
        dial.mesh.rotation.z = time * 0.12;
        across_ = 0.42;
        high = 0.44;
      }
      const half = Math.max(high, across_ / Math.max(0.2, wide)) / 2;
      return {
        eye: eye.clone(),
        fov: (Math.atan(half / away) * 360) / Math.PI,
        look: aim,
      };
    },
  };
}
