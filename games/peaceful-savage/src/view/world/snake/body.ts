import {
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  Vector3,
} from "three";

import type { Tone } from "../../palette.ts";
import { groundAt } from "../ground.ts";
import { snakeFacts, snakeShape, type SnakePart } from "./shapes.ts";
import { type SnakeLight, snakeShade, snakeSkin } from "./skin.ts";
import type { Spine } from "./spine.ts";

// The great snake's body: the two lengths, turn and turn about, all down its spine. Whatever is near is drawn whole and whatever is far off
// more simply; and what is under the ground is not drawn at all.
export interface SnakeBody {
  readonly group: Group;
  // Chooses what to draw, seen from `eye`, now the spine is laid; `from` is where along the pattern of sleepers the tail is.
  settle(eye: Vector3 | null, from?: number): void;
}

const near = 13;
const buried = 1.7;

export function buildSnakeBody(
  spine: Spine,
  tone: Tone,
  light: SnakeLight,
  fine: boolean,
): SnakeBody {
  const group = new Group();
  const { long } = snakeFacts;
  const most = Math.ceil(spine.long / long) + 1;
  const skin = snakeSkin(tone, light, spine, spine.long);
  const shade = snakeShade(spine);
  const make = (part: SnakePart) => {
    const from = snakeShape(part);
    const shape = new InstancedBufferGeometry();
    for (const name of ["position", "normal", "about"] as const)
      shape.setAttribute(name, from.getAttribute(name));
    shape.setIndex(from.index);
    const run = new InstancedBufferAttribute(new Float32Array(most), 1);
    shape.setAttribute("run", run);
    shape.instanceCount = 0;
    const mesh = new Mesh(shape, skin);
    mesh.name = `snake-${part}`;
    mesh.customDepthMaterial = shade;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // It is wherever its spine is, which three cannot know.
    mesh.frustumCulled = false;
    group.add(mesh);
    return { put: 0, run, shape };
  };
  const kinds = [
    { far: make("one-far"), near: make("one") },
    { far: make("two-far"), near: make("two") },
  ];
  const at = new Vector3();
  const above = (far: number): boolean => {
    spine.place(Math.max(0, Math.min(spine.long, far)), at);
    return at.y > groundAt(at.x, at.z) - buried;
  };
  return {
    group,
    settle(eye, from = 0) {
      for (const kind of kinds)
        for (const one of [kind.near, kind.far]) one.put = 0;
      const first = -(((from % long) + long) % long);
      const which = Math.floor(from / long);
      for (let k = 0; k < most; k += 1) {
        const start = first + k * long;
        if (start > spine.long - 0.3) break;
        if (![0.1, 0.5, 0.9].some((t) => above(start + t * long))) continue;
        above(start + long / 2);
        const close = fine && (eye === null || eye.distanceTo(at) < near);
        const kind = kinds[(((which + k) % 2) + 2) % 2];
        const one = close ? kind?.near : kind?.far;
        if (one === undefined) continue;
        one.run.setX(one.put, start);
        one.put += 1;
      }
      for (const kind of kinds)
        for (const { put, run, shape } of [kind.near, kind.far]) {
          shape.instanceCount = put;
          run.needsUpdate = true;
        }
    },
  };
}
