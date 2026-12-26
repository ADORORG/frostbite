import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  TorusGeometry,
  Vector3,
} from "three";

import { shellHalf } from "../hatch.ts";
import { brass } from "../lair/rocket-paint.ts";
import { eggPile } from "../lair/rocket.ts";
import type { Lamp } from "../lights.ts";
import { eggMaterial, neon } from "../world/eggs.ts";
import { laidFlat, surfaced, surfaceSpan } from "../world/works.ts";
import { ease, lostBeats } from "./beats.ts";

// Inside the rocket's glass belly, among the stolen eggs: a deck of tread plate, a wall of riveted plates with gold ribs going up from it and
// the glass between them, eggs heaped against it; three of them by themselves on a ring of quilted velvet; and a red lamp going round. Built
// about its own middle.
export interface Hold {
  readonly group: Group;
  readonly eggs: readonly {
    readonly at: Vector3;
    // When it breaks, in seconds of the film.
    readonly cracks: number;
  }[];
  update(s: number, time: number, lamps: Lamp[], middle: Vector3): void;
}

const wide = 3.35;
const high = 4.2;
const bit = (k: number): number => {
  const v = Math.sin(k * 63.1 + 2.9) * 43758.5453;
  return v - Math.floor(v);
};

export function buildHold(): Hold {
  const group = new Group();
  const deck = new Mesh(
    laidFlat(
      new CylinderGeometry(wide, wide, 0.1, 64).translate(0, -0.05, 0),
      "decks",
    ),
    surfaced("decks", { envMapIntensity: 1.6 }),
  );
  const [across, up] = surfaceSpan.walls;
  const plates = new CylinderGeometry(wide, wide, 0.72, 72, 1, true);
  const uv = plates.getAttribute("uv");
  for (let i = 0; i < uv.count; i += 1)
    uv.setXY(
      i,
      uv.getX(i) * ((Math.PI * 2 * wide) / across),
      uv.getY(i) * (0.72 / up),
    );
  const wall = new Mesh(
    plates,
    surfaced("walls", { envMapIntensity: 1.4, side: 2 }),
  );
  wall.position.y = 0.36;
  const roof = new Mesh(
    laidFlat(
      new CylinderGeometry(wide, wide, 0.1, 48).translate(0, high, 0),
      "decks",
    ),
    surfaced("decks", { envMapIntensity: 0.8 }),
  );
  group.add(deck, wall, roof);
  for (const [y, thick] of [
    [0.74, 0.07],
    [2.35, 0.045],
    [high - 0.08, 0.12],
  ] as const) {
    const ring = new Mesh(
      new TorusGeometry(wide - 0.04, thick, 10, 96).rotateX(Math.PI / 2),
      brass,
    );
    ring.position.y = y;
    group.add(ring);
  }
  const ribs = new InstancedMesh(new BoxGeometry(0.13, high, 0.2), brass, 14);
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const size = new Vector3(1, 1, 1);
  const spot = new Vector3();
  const upright = new Vector3(0, 1, 0);
  for (let k = 0; k < 14; k += 1) {
    const a = ((k + 0.5) / 14) * Math.PI * 2;
    ribs.setMatrixAt(
      k,
      matrix.compose(
        spot.set(Math.sin(a) * wide, high / 2, Math.cos(a) * wide),
        turn.setFromAxisAngle(upright, a),
        size,
      ),
    );
  }
  const glass = new Mesh(
    new CylinderGeometry(wide - 0.02, wide - 0.02, high, 64, 1, true).translate(
      0,
      high / 2,
      0,
    ),
    new MeshStandardMaterial({
      color: "#bfe9ff",
      depthWrite: false,
      envMapIntensity: 4,
      metalness: 0,
      opacity: 0.1,
      roughness: 0.05,
      side: 2,
      transparent: true,
    }),
  );
  glass.renderOrder = 3;
  group.add(ribs, glass);
  // The rest of the eggs, heaped round the wall, highest at the sides so the sky can be seen between.
  const heap = eggPile(74);
  const axis = new Vector3();
  for (let k = 0; k < 74; k += 1) {
    const layer = k < 34 ? 0 : k < 58 ? 1 : 2;
    const a =
      layer === 0
        ? (k / 34) * Math.PI * 2
        : (bit(k) > 0.5 ? 1 : -1) * (0.75 + 1.35 * bit(k + 11)) + Math.PI;
    const r = wide - 0.42 - 0.34 * bit(k + 5) - 0.16 * layer;
    heap.setMatrixAt(
      k,
      matrix.compose(
        spot.set(
          Math.sin(a) * r,
          0.02 + layer * 0.55 + 0.06 * bit(k + 7),
          Math.cos(a) * r,
        ),
        turn.setFromAxisAngle(
          axis.set(bit(k + 1) - 0.5, 0.4, bit(k + 2) - 0.5).normalize(),
          1.5 * (bit(k + 3) - 0.5),
        ),
        size.setScalar(0.68 + 0.16 * bit(k + 4)),
      ),
    );
  }
  heap.instanceMatrix.needsUpdate = true;
  group.add(heap);
  const velvet = new MeshStandardMaterial({
    color: "#5a1240",
    roughness: 0.85,
  });
  const places = [
    { at: new Vector3(-0.5, 0.05, 0.06), cracks: lostBeats.crack },
    { at: new Vector3(0.08, 0.05, 0.34), cracks: lostBeats.others + 0.1 },
    { at: new Vector3(0.62, 0.05, -0.02), cracks: lostBeats.others + 0.65 },
  ];
  const bottom = shellHalf(false);
  const cap = shellHalf(true);
  const eggs = places.map(({ at }, k) => {
    const colour = neon[[3, 1, 0][k] ?? 0] ?? [1, 1, 1];
    const look = eggMaterial(colour);
    const holder = new Group();
    const top = new Mesh(cap, look);
    const base = new Mesh(bottom, look);
    holder.add(base, top);
    holder.scale.setScalar(0.74);
    holder.position.copy(at);
    const pad = new Mesh(
      new TorusGeometry(0.25, 0.085, 14, 40).rotateX(Math.PI / 2),
      velvet,
    );
    pad.position.copy(at);
    group.add(holder, pad);
    return { colour: new Color(...colour), holder, look, top };
  });
  group.traverse((part) => {
    if (part instanceof Mesh && part !== glass) {
      part.castShadow = part !== roof && part !== wall;
      part.receiveShadow = true;
    }
  });
  const beacon: Lamp & { power: number } = {
    at: new Vector3(),
    colour: new Color("#ff2a1a"),
    flicker: 0,
    power: 0,
    reach: 9,
  };
  const within = { at: new Vector3(), flicker: 0.4, power: 0, reach: 3 };
  return {
    eggs: places,
    group,
    update(s, time, lamps, middle) {
      eggs.forEach(({ colour, holder, look, top }, k) => {
        const crackAt = places[k]?.cracks ?? 0;
        const own = s - crackAt;
        // It rocks, in fits, harder and harder; and light shows in every line of it.
        const near = ease((own + 1.9) / 1.7) * (own < 0 ? 1 : 0);
        const fit = Math.max(0, Math.sin(s * 5.2 + k)) * near;
        holder.rotation.set(
          0.2 * fit * Math.sin(s * 33),
          0,
          0.24 * fit * Math.cos(s * 27),
        );
        look.emissiveIntensity = 2 + 5 * near + (own > 0 ? 1.5 : 0);
        const flown = Math.max(0, own);
        const side = k === 0 ? -1 : k === 1 ? 0.5 : 1;
        top.position.set(
          flown * 0.9 * side,
          flown * 3 - flown * flown * 4.4,
          flown * -0.5,
        );
        top.rotation.set(flown * -5, 0, flown * -6 * side);
        top.visible = top.position.y > -1.4;
        if (near > 0.05 && k === (s < lostBeats.others ? 0 : own < 0 ? k : -1))
          lamps.push({
            ...within,
            at: new Vector3().copy(middle).add(holder.position).setY(0.6),
            colour,
            power: 2.6 * near,
          });
      });
      const round = time * 4.2;
      beacon.at
        .set(Math.sin(round) * 0.7 - 1.7, 2.3, Math.cos(round) * 0.7 - 0.6)
        .add(middle);
      beacon.power = 7 * (0.55 + 0.45 * Math.sin(round));
      lamps.push(beacon);
    },
  };
}
