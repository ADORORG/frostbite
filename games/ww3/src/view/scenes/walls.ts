import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Matrix4,
  Vector3,
} from "three";

// Buildings, put together from flat pieces that know how far along and up their wall each corner is, so one paint (`facade.ts`) can draw
// every window, door, brick and plank of the whole city, sharp from arm's length, in one go.

export const styles = {
  plain: 0,
  glass: 1,
  brick: 2,
  strip: 3,
  house: 4,
  works: 5,
  barn: 6,
  shop: 7,
} as const;
export type StyleName = keyof typeof styles;

export interface Stand {
  readonly turn: number;
  readonly x: number;
  readonly y?: number;
  readonly z: number;
}

export interface Walls {
  // A block standing at a place, `w` across its front, `d` deep and `h` high from `from` up: its four sides in a style, its top plain.
  block(
    at: Stand,
    size: readonly [number, number, number],
    style: StyleName,
    colour: string,
    own: number,
    from?: number,
    shift?: readonly [number, number],
  ): void;
  // A pitched roof over a block, its ridge along the front, hanging out `eaves`.
  roof(
    at: Stand,
    size: readonly [number, number, number],
    colour: string,
    from: number,
    eaves: number,
  ): void;
  // A plain turned piece: a ledge, a tank, a chimney (rounded by `sides`).
  drum(
    at: Stand,
    radius: number,
    height: number,
    colour: string,
    from: number,
    shift: readonly [number, number],
    sides?: number,
    lit?: number,
  ): void;
  // A round tower, its wall in a style all the way about.
  round(
    at: Stand,
    radius: number,
    height: number,
    style: StyleName,
    colour: string,
    own: number,
    from?: number,
  ): void;
  made(): BufferGeometry;
}

export function createWalls(): Walls {
  const places: number[] = [];
  const outs: number[] = [];
  const walls: number[] = [];
  const tints: number[] = [];
  const sizes: number[] = [];
  const order: number[] = [];
  const stand = new Matrix4();
  const point = new Vector3();
  const out = new Vector3();
  const tint = new Color();
  const setAt = (at: Stand): void => {
    stand.makeRotationY(at.turn);
    stand.setPosition(at.x, at.y ?? 0, at.z);
  };
  // Four corners, going round, with how far along and up the wall each is.
  const quad = (
    corners: readonly (readonly [number, number, number])[],
    along: readonly (readonly [number, number])[],
    way: readonly [number, number, number],
    style: number,
    own: number,
    size: readonly [number, number],
  ): void => {
    const first = places.length / 3;
    out.set(...way).transformDirection(stand);
    corners.forEach((corner, at) => {
      point.set(...corner).applyMatrix4(stand);
      places.push(point.x, point.y, point.z);
      outs.push(out.x, out.y, out.z);
      const [u = 0, v = 0] = along[at] ?? [];
      walls.push(u, v, style, own);
      tints.push(tint.r, tint.g, tint.b);
      sizes.push(...size);
    });
    order.push(first, first + 1, first + 2);
    if (corners.length > 3) order.push(first, first + 2, first + 3);
  };
  const flat: readonly (readonly [number, number])[] = [
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
  ];
  return {
    block(at, [w, h, d], style, colour, own, from = 0, shift = [0, 0]) {
      setAt(at);
      tint.set(colour);
      const [cx, cz] = shift;
      const [x1, x2] = [cx - w / 2, cx + w / 2];
      const [z1, z2] = [cz - d / 2, cz + d / 2];
      const top = from + h;
      const kind = styles[style];
      const side = (
        a: readonly [number, number],
        b: readonly [number, number],
        way: readonly [number, number, number],
        wide: number,
        which: number,
      ): void => {
        quad(
          [
            [a[0], from, a[1]],
            [b[0], from, b[1]],
            [b[0], top, b[1]],
            [a[0], top, a[1]],
          ],
          [
            [0, from],
            [wide, from],
            [wide, top],
            [0, top],
          ],
          way,
          // (Which side it is goes with the style, so only a front has the way in.)
          kind + which * 0.1,
          own,
          [wide, top],
        );
      };
      side([x1, z2], [x2, z2], [0, 0, 1], w, 0);
      side([x2, z2], [x2, z1], [1, 0, 0], d, 1);
      side([x2, z1], [x1, z1], [0, 0, -1], w, 2);
      side([x1, z1], [x1, z2], [-1, 0, 0], d, 3);
      tint.multiplyScalar(0.55);
      quad(
        [
          [x1, top, z2],
          [x2, top, z2],
          [x2, top, z1],
          [x1, top, z1],
        ],
        flat,
        [0, 1, 0],
        0,
        own,
        [1, 1],
      );
    },
    drum(at, radius, height, colour, from, [cx, cz], sides = 10, lit = 0) {
      setAt(at);
      tint.set(colour);
      const spot = (k: number): readonly [number, number] => {
        const turn = (k / sides) * Math.PI * 2;
        return [cx + Math.sin(turn) * radius, cz + Math.cos(turn) * radius];
      };
      for (let k = 0; k < sides; k += 1) {
        const [ax, az] = spot(k);
        const [bx, bz] = spot(k + 1);
        const middle = ((k + 0.5) / sides) * Math.PI * 2;
        quad(
          [
            [ax, from, az],
            [bx, from, bz],
            [bx, from + height, bz],
            [ax, from + height, az],
          ],
          flat,
          [Math.sin(middle), 0, Math.cos(middle)],
          lit > 0 ? 9 : 0,
          lit,
          [1, 1],
        );
        quad(
          [
            [ax, from + height, az],
            [bx, from + height, bz],
            [cx, from + height, cz],
          ],
          flat,
          [0, 1, 0],
          lit > 0 ? 9 : 0,
          lit,
          [1, 1],
        );
      }
    },
    made() {
      const shape = new BufferGeometry();
      const put = (name: string, values: number[], size: number): void => {
        shape.setAttribute(
          name,
          new BufferAttribute(new Float32Array(values), size),
        );
      };
      put("position", places, 3);
      put("normal", outs, 3);
      put("wall", walls, 4);
      put("tint", tints, 3);
      put("extent", sizes, 2);
      shape.setIndex(order);
      return shape;
    },
    round(at, radius, height, style, colour, own, from = 0) {
      setAt(at);
      tint.set(colour);
      const sides = 28;
      const piece = (Math.PI * 2 * radius) / sides;
      const top = from + height;
      for (let k = 0; k < sides; k += 1) {
        const a = (k / sides) * Math.PI * 2;
        const b = ((k + 1) / sides) * Math.PI * 2;
        const middle = (a + b) / 2;
        const [ax, az] = [Math.sin(a) * radius, Math.cos(a) * radius];
        const [bx, bz] = [Math.sin(b) * radius, Math.cos(b) * radius];
        quad(
          [
            [ax, from, az],
            [bx, from, bz],
            [bx, top, bz],
            [ax, top, az],
          ],
          [
            [k * piece, from],
            [(k + 1) * piece, from],
            [(k + 1) * piece, top],
            [k * piece, top],
          ],
          [Math.sin(middle), 0, Math.cos(middle)],
          styles[style] + 0.1,
          own,
          [sides * piece, top],
        );
      }
    },
    roof(at, [w, h, d], colour, from, eaves) {
      setAt(at);
      tint.set(colour);
      const x = w / 2 + eaves;
      const z = d / 2 + eaves;
      const low = from - (eaves * h) / (d / 2);
      const steep = Math.hypot(h, d / 2);
      const slope = (s: number): void => {
        const corners: (readonly [number, number, number])[] = [
          [-x * s, low, z * s],
          [x * s, low, z * s],
          [x * s, from + h, 0],
          [-x * s, from + h, 0],
        ];
        quad(
          corners,
          [
            [0, 0],
            [w, 0],
            [w, steep],
            [0, steep],
          ],
          [0, d / 2 / steep, (h / steep) * s],
          8,
          0.5,
          [w, steep],
        );
      };
      slope(1);
      slope(-1);
      for (const s of [1, -1]) {
        const flank: readonly (readonly [number, number, number])[] = [
          [(w / 2) * s, from, (d / 2) * s],
          [(w / 2) * s, from, (-d / 2) * s],
          [(w / 2) * s, from + h, 0],
        ];
        quad(flank, flat, [s, 0, 0], 0, 0.5, [1, 1]);
      }
    },
  };
}
