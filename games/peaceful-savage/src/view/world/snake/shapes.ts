import {
  BufferGeometry,
  Float32BufferAttribute,
  Uint16BufferAttribute,
  Vector3,
} from "three";

import { bytesOf } from "../../body/people.ts";
import packed from "../data/serpent.json" with { type: "json" };

// The great snake as it was modelled in Blender (`art/serpent`): two lengths of its body, each with eight of the bloodline asleep in it, its
// head, and one of the sleepers alone. Each corner says three things of itself: how open it is to the light, what it is (the trunk's scales
// at 0, skin in the middle, cloth at 1), and whose.
export type SnakePart =
  "head" | "head-far" | "one" | "one-far" | "sleeper" | "two" | "two-far";

export const snakeFacts = {
  eye: new Vector3(...packed.facts.eye),
  eyeRound: packed.facts.eyeRound,
  // How long each length is, and how far its trunk is from the middle.
  long: packed.facts.long,
  wide: packed.facts.wide,
} as const;

const known = new Map<SnakePart, BufferGeometry>();

export function snakeShape(part: SnakePart): BufferGeometry {
  const before = known.get(part);
  if (before !== undefined) return before;
  const from = packed.shapes[part];
  const shares = (values: ArrayLike<number>, most: number) =>
    new Float32BufferAttribute(
      Float32Array.from(values, (n) => n / most),
      3,
    );
  const shape = new BufferGeometry();
  shape.setAttribute(
    "position",
    new Float32BufferAttribute(
      Float32Array.from(
        new Uint16Array(bytesOf(from.at)),
        (n, i) => (from.low[i % 3] ?? 0) + (n / 65535) * from.span,
      ),
      3,
    ),
  );
  shape.setAttribute("normal", shares(new Int8Array(bytesOf(from.to)), 127));
  shape.setAttribute("about", shares(new Uint8Array(bytesOf(from.about)), 255));
  shape.setIndex(
    new Uint16BufferAttribute(new Uint16Array(bytesOf(from.index)), 1),
  );
  known.set(part, shape);
  return shape;
}
