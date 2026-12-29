import { BufferGeometry, Euler, Matrix4, Quaternion, Vector3 } from "three";

import type { Frame } from "./frame.ts";
import { at } from "./joints.ts";
import { rigid, type Paint } from "./parts.ts";

// Everything hard a wrestler wears or holds (hats, masks, chains, hammers, the hair's caps), placed on the joint it follows and kept
// as geometry, so it all merges into one mesh drawn with the body's own material. A piece is placed in a space of the joint's: the
// joint's own frame, or, for things on the head, the skull's, where the skull is a ball of radius 1 (squashed to the species' skull)
// centred at the origin with the face toward +z.

export interface Placed {
  readonly at?: readonly [number, number, number];
  readonly size?: readonly [number, number, number];
  readonly turn?: readonly [number, number, number];
}

export type Put = (
  shape: BufferGeometry,
  paint: Paint,
  placed?: Placed,
) => void;

export interface Kit {
  readonly frame: Frame;
  readonly pieces: BufferGeometry[];
  // A way to place pieces on a joint, in `space` (a matrix from the joint's frame; none is the joint's own).
  on(bone: string, space?: Matrix4): Put;
}

const euler = new Euler();

export function placement(placed: Placed = {}): Matrix4 {
  const [x, y, z] = placed.at ?? [0, 0, 0];
  const [sx, sy, sz] = placed.size ?? [1, 1, 1];
  const [rx, ry, rz] = placed.turn ?? [0, 0, 0];
  return new Matrix4().compose(
    new Vector3(x, y, z),
    new Quaternion().setFromEuler(euler.set(rx, ry, rz)),
    new Vector3(sx, sy, sz),
  );
}

export function createKit(frame: Frame): Kit {
  const pieces: BufferGeometry[] = [];
  return {
    frame,
    on(bone, space) {
      const index = at(bone);
      const world = frame.world[index] ?? new Matrix4();
      return (shape, paint, placed) => {
        const local = placement(placed);
        pieces.push(
          rigid(
            shape,
            space === undefined
              ? local
              : new Matrix4().multiplyMatrices(space, local),
            world,
            index,
            paint,
          ),
        );
      };
    },
    pieces,
  };
}

// The skull's space for a head: centred where the skull is and squashed to its radii (head units, scaled by the head's proportion).
export function skullSpace(
  frame: Frame,
  centre: readonly [number, number, number],
  radii: readonly [number, number, number],
): Matrix4 {
  const h = frame.proportions.head;
  return new Matrix4().compose(
    new Vector3(centre[0] * h, centre[1] * h, centre[2] * h),
    new Quaternion(),
    new Vector3(radii[0] * h, radii[1] * h, radii[2] * h),
  );
}

// A joint's own space, shifted and scaled: for pieces held in a hand or worn on the chest, measured in metres from the joint.
export function jointSpace(
  offset: readonly [number, number, number],
  scale = 1,
  turn: readonly [number, number, number] = [0, 0, 0],
): Matrix4 {
  return placement({ at: offset, size: [scale, scale, scale], turn });
}
