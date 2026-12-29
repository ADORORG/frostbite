import {
  BufferGeometry,
  Color,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";

import type { Walker } from "../fx/rubble.ts";
import { noise, painted } from "../palette.ts";
import { groundAt, onPorch, pond } from "./ground.ts";
import type { Rooms } from "./rooms.ts";

// Fallen leaves: under the ancestor tree in the hall and out over the grass, the road and the porch. Whoever walks through them sends them up
// round their feet; and now and then another comes down, turning as it falls.
export interface Litter {
  readonly group: Group;
  // Answers how many were sent up just now.
  update(walkers: readonly Walker[], time: number, dt: number): number;
}

interface Leaf {
  readonly at: Vector3;
  readonly lie: Quaternion;
  readonly own: number;
  readonly size: number;
  readonly speed: Vector3;
  up: boolean;
}

// A leaf: a pointed oval with a fold along its rib and its tips curled, and a stalk.
function leafShape(): BufferGeometry {
  const at: number[] = [];
  const index: number[] = [];
  const rows = 6;
  for (let k = 0; k <= rows; k += 1) {
    const t = k / rows;
    const half = 0.34 * Math.sin(Math.min(1, t * 0.95 + 0.04) * Math.PI) ** 0.7;
    const curl = 0.22 * (t - 0.35) ** 2;
    at.push(-half, 0.12 * half + curl, t - 0.5, 0, curl, t - 0.5);
    at.push(half, 0.12 * half + curl, t - 0.5);
    if (k === rows) continue;
    const n = k * 3;
    index.push(n, n + 3, n + 1, n + 1, n + 3, n + 4);
    index.push(n + 1, n + 4, n + 2, n + 2, n + 4, n + 5);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

// Under the ancestor tree, gold; out of doors, all the colours of autumn.
const colours = {
  hall: ["#a86a08", "#9c4a08", "#b88a1a", "#7e3a08"],
  meadow: ["#94480c", "#862008", "#a8720c", "#701408", "#5a5a10"],
} as const;

// Somewhere a leaf may lie, in the hall or out of doors.
function spotIn(place: "hall" | "meadow", random: () => number): Vector3 {
  for (;;) {
    const x = (random() - 0.5) * (place === "hall" ? 4.8 : 29);
    const z = place === "hall" ? 1 + random() * 11 : -1 - random() * 23;
    if (place === "hall") {
      if (Math.hypot(x, z - 6) > 0.95) return new Vector3(x, 0, z);
    } else if (
      Math.hypot((x - pond.x) / pond.wide, (z - pond.z) / pond.deep) > 1.1 &&
      (z < -2.4 || onPorch(x, z))
    )
      return new Vector3(x, groundAt(x, z), z);
  }
}

export function buildLitter(rooms: Rooms, amount: number): Litter {
  const group = new Group();
  group.name = "litter";
  const random = noise(1_201);
  const shape = leafShape();
  const [matrix, turn, size] = [new Matrix4(), new Quaternion(), new Vector3()];
  const tumble = new Euler();
  const beds = (["hall", "meadow"] as const).map((place) => {
    const many = Math.round((place === "hall" ? 90 : 230) * amount);
    const mesh = new InstancedMesh(
      shape,
      painted(
        rooms.tones[place],
        { color: "#ffffff", side: 2, stuff: "leaf" },
        // The light comes through them.
        {
          glow: "totalEmissiveRadiance += diffuseColor.rgb * 0.3;",
          key: "fallen",
        },
      ),
      many,
    );
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.name = `leaves-${place}`;
    const leaves = Array.from({ length: many }, (_, k): Leaf => {
      mesh.setColorAt(
        k,
        new Color(colours[place][Math.floor(random() * colours[place].length)]),
      );
      return {
        at: spotIn(place, random),
        lie: new Quaternion().setFromEuler(
          new Euler(
            (random() - 0.5) * 0.5,
            random() * 7,
            (random() - 0.5) * 0.5,
          ),
        ),
        own: random(),
        size: 0.11 + random() * 0.09,
        speed: new Vector3(),
        up: false,
      };
    });
    group.add(mesh);
    return { leaves, mesh, place };
  });
  const put = (mesh: InstancedMesh, k: number, leaf: Leaf, time: number) => {
    turn.copy(leaf.lie);
    if (leaf.up) {
      const spin = time * (2.4 + leaf.own * 2) + leaf.own * 9;
      turn.setFromEuler(
        tumble.set(Math.sin(spin) * 0.9, spin * 0.7, spin * 0.5),
      );
    }
    size.setScalar(leaf.size);
    matrix.compose(leaf.at, turn, size);
    matrix.elements[13] = leaf.at.y + 0.014;
    mesh.setMatrixAt(k, matrix);
  };
  for (const { leaves, mesh } of beds) {
    leaves.forEach((leaf, k) => {
      put(mesh, k, leaf, 0);
    });
  }
  let nextFall = 3;
  // Sent up round the feet: out of the way, and up on the air that comes after.
  const kicked = (leaf: Leaf, walker: Walker): boolean => {
    const [dx, dz] = [leaf.at.x - walker.x, leaf.at.z - walker.z];
    const speed = Math.hypot(walker.vx, walker.vz);
    if (speed < 0.5 || dx * dx + dz * dz > 0.42) return false;
    if (leaf.at.y > walker.y + 0.5 || leaf.up) return false;
    const far = Math.hypot(dx, dz) || 0.1;
    const push = Math.min(2.6, speed) * (0.35 + leaf.own * 0.4);
    leaf.speed.set(
      (dx / far) * push + walker.vx * 0.35,
      0.7 + push * 0.7,
      (dz / far) * push + walker.vz * 0.35,
    );
    leaf.up = true;
    return true;
  };
  const drift = (leaf: Leaf, hall: boolean, time: number, dt: number): void => {
    const { at, speed, own } = leaf;
    const slow = Math.exp(-2.2 * dt);
    speed.x = speed.x * slow + Math.sin(time * 2.1 + own * 20) * 0.9 * dt;
    speed.z = speed.z * slow + Math.cos(time * 1.7 + own * 14) * 0.9 * dt;
    speed.y = Math.max(-0.55 - own * 0.3, speed.y - 3.1 * dt);
    at.addScaledVector(speed, dt);
    if (hall) at.x = Math.max(-2.7, Math.min(2.7, at.x));
    const low = hall ? 0 : groundAt(at.x, at.z);
    if (at.y > low) return;
    at.y = low;
    leaf.up = false;
    speed.set(0, 0, 0);
  };
  return {
    group,
    update(walkers, time, dt) {
      let sent = 0;
      const falls = time > nextFall;
      if (falls) nextFall = time + 1.6 + random() * 2.4;
      for (const { leaves, mesh, place } of beds) {
        const hall = place === "hall";
        if (falls && leaves.length > 0) {
          const leaf = leaves[Math.floor(random() * leaves.length)];
          const by = walkers[0];
          // Never one that is being looked at.
          if (
            leaf !== undefined &&
            !leaf.up &&
            (by === undefined ||
              Math.hypot(leaf.at.x - by.x, leaf.at.z - by.z) > 6)
          ) {
            leaf.at.copy(spotIn(place, random));
            leaf.at.y += hall ? 2.6 : 3.4 + random() * 1.5;
            leaf.up = true;
          }
        }
        let moved = false;
        leaves.forEach((leaf, k) => {
          if (walkers.some((walker) => kicked(leaf, walker))) sent += 1;
          if (!leaf.up) return;
          drift(leaf, hall, time, dt);
          put(mesh, k, leaf, time);
          moved = true;
        });
        if (moved) mesh.instanceMatrix.needsUpdate = true;
      }
      return sent;
    },
  };
}
