import {
  type BufferGeometry,
  Group,
  Mesh,
  type MeshStandardMaterial,
  type Object3D,
  Vector3,
} from "three";

import { taperedTube } from "../body/tube.ts";
import { painted, type Tone } from "../palette.ts";
import type { Stuff } from "../stuff.ts";
import { rosette } from "./plants.ts";
import { block, drum, turned } from "./shapes.ts";

// What the things of the house look like: a toaster that is a toaster, a globe with land on it, coats on their pegs. Each stands on its own
// middle, facing +z, as wide, high and deep as `size`; what moves on it is named, for whoever moves it (things.ts).
export interface Making {
  // What lights as it is used.
  readonly accent: MeshStandardMaterial;
  readonly body: MeshStandardMaterial;
  readonly size: readonly [number, number, number];
  readonly tone: Tone;
}
export interface Prop {
  readonly door?: Object3D;
  readonly lid?: Object3D;
  readonly lights?: readonly Object3D[];
  readonly parts: readonly Object3D[];
  readonly stream?: Object3D;
  readonly turns?: Object3D;
}

export const gathered = (...parts: readonly Object3D[]): Group => {
  const group = new Group();
  group.add(...parts);
  return group;
};
export const stuffOf =
  (tone: Tone) =>
  (color: string, stuff: Stuff): MeshStandardMaterial =>
    painted(tone, { color, side: 2, stuff });

export type Builder = (making: Making) => Prop;

// A cupboard with a door hung at its left edge.
export const cupboard =
  (colour: string, stuff: Stuff, inside: string): Builder =>
  ({ accent, size: [w, h, d], tone }) => {
    const made = stuffOf(tone);
    const skin = made(colour, stuff);
    const brass = made("#d9973f", "brass");
    const door = gathered(
      block(skin, [w * 0.95, h * 0.94, 0.045], [w * 0.475, h / 2, 0]),
      drum(brass, 0.012, h * 0.3, [w * 0.86, h * 0.52, 0.045], 8),
    );
    door.position.set(-w * 0.475, 0, d / 2 + 0.03);
    const light = block(accent, [w * 0.84, h * 0.84, 0.02], [0, h / 2, d / 2]);
    return {
      door,
      parts: [
        block(skin, [w, h, d], [0, h / 2, 0]),
        block(
          made(inside, "plain"),
          [w * 0.88, h * 0.88, 0.02],
          [0, h / 2, d / 2 - 0.004],
        ),
        light,
        door,
      ],
    };
  };

export const screen =
  (frame: string): Builder =>
  ({ accent, size: [w, h, d], tone }) => ({
    parts: [
      block(stuffOf(tone)(frame, "lacquer"), [w, h, d], [0, h / 2, 0]),
      block(accent, [w * 0.93, h * 0.9, 0.012], [0, h / 2, d / 2 + 0.004]),
    ],
  });

export const leafy =
  (
    pot: string,
    leaves: number,
    long: number,
    wide: number,
    colour: string,
  ): Builder =>
  ({ size: [w], tone }) => {
    const made = stuffOf(tone);
    const plant = new Mesh(
      rosette(leaves, long, wide, leaves),
      made(colour, "leaf"),
    );
    plant.position.y = w * 0.72;
    plant.castShadow = true;
    return {
      parts: [
        turned(
          made(pot, "lacquer"),
          [
            [0, 0],
            [w * 0.28, 0],
            [w * 0.42, w * 0.3],
            [w * 0.4, w * 0.68],
            [w * 0.45, w * 0.78],
            [w * 0.36, w * 0.74],
            [0, w * 0.68],
          ],
          [0, 0, 0],
        ),
        plant,
      ],
    };
  };

// Water, ice or juice from a spout.
export const spout =
  (colour: string, stuff: Stuff): Builder =>
  ({ accent, size: [w, h], tone }) => {
    const made = stuffOf(tone);
    const pipe = (
      [
        [0, 0.1],
        [0, h * 0.85],
        [w * 0.25, h * 1.08],
        [w * 0.7, h * 0.98],
        [w * 0.78, h * 0.78],
      ] as const
    ).map(([x, y]) => new Vector3(0, y, x));
    const metal = made("#c9c9d2", "metal");
    const stream = drum(accent, 0.012, h * 0.72, [0, h * 0.42, w * 0.78], 8);
    return {
      parts: [
        turned(
          made(colour, stuff),
          [
            [0, 0],
            [w * 0.42, 0],
            [w * 0.46, h * 0.12],
            [w * 0.32, h * 0.5],
            [w * 0.12, h * 0.62],
            [0, h * 0.62],
          ],
          [0, 0, 0],
        ),
        new Mesh(taperedTube(pipe, { radius: () => 0.018, sides: 10 }), metal),
        stream,
      ],
      stream,
    };
  };

// A patch of one flower, thickest in the middle.
export const patch =
  (
    flower: () => BufferGeometry,
    color: string,
    many: number,
    size: number,
  ): Builder =>
  ({ size: [w], tone }) => ({
    parts: Array.from({ length: many }, (_, k) => {
      const one = new Mesh(
        flower(),
        // (Each stands alone, so it wears its own colour.)
        painted(tone, { color, stuff: "petal", vertexColors: true }),
      );
      const r = Math.sqrt((k + 0.5) / many) * w * 0.5;
      one.position.set(Math.cos(k * 2.4) * r, 0, Math.sin(k * 2.4) * r);
      one.scale.setScalar(size + (k % 4) * 0.14);
      one.rotation.y = k;
      return one;
    }),
  });
