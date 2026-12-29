import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
} from "three";

import { metal } from "../clay.ts";
import { walkWidth, walkways } from "./layout.ts";

// The electric fences across the walkways: two steel posts and four wires that glow white-blue and crackle with arcs while the fence is
// live, and go dark and spit sparks when it short-circuits.

export interface Fences {
  readonly group: Group;
  // Each fence live or not, and the time, to set the glow and the arcs.
  update(live: readonly boolean[], time: number): void;
  // Where each fence stands (its middle), for the sparks.
  readonly at: readonly (readonly [number, number])[];
}

const wireHeights = [0.28, 0.58, 0.88, 1.18] as const;
const arcPoints = 14;

export function createFences(): Fences {
  const group = new Group();
  const live = new MeshBasicMaterial({ color: "#bfe8ff", fog: false });
  const dead = new MeshBasicMaterial({ color: "#3a3f4a" });
  const steel = metal("#6e7480");
  const fences = walkways.map(({ mx, mz, ux, uz }) => {
    const fence = new Group();
    fence.position.set(mx, 0, mz);
    fence.rotation.y = Math.atan2(ux, uz);
    for (const side of [-1, 1]) {
      const post = new Mesh(new CylinderGeometry(0.06, 0.07, 1.5, 10), steel);
      post.position.set((side * walkWidth) / 2, 0.75, 0);
      post.castShadow = true;
      fence.add(post);
    }
    const wires = wireHeights.map((y) => {
      const wire = new Mesh(
        new CylinderGeometry(0.018, 0.018, walkWidth, 6),
        live,
      );
      wire.rotation.z = Math.PI / 2;
      wire.position.y = y;
      fence.add(wire);
      return wire;
    });
    const glow = new LineBasicMaterial({
      blending: AdditiveBlending,
      color: "#9fdcff",
      depthWrite: false,
      transparent: true,
    });
    const arcs = [0, 1].map(() => {
      const geometry = new BufferGeometry();
      geometry.setAttribute(
        "position",
        new BufferAttribute(new Float32Array(arcPoints * 3), 3),
      );
      const line = new Line(geometry, glow);
      line.frustumCulled = false;
      fence.add(line);
      return line;
    });
    group.add(fence);
    return { arcs, glow, wires };
  });
  return {
    at: walkways.map(({ mx, mz }) => [mx, mz] as const),
    group,
    update(states, time) {
      fences.forEach(({ arcs, glow, wires }, index) => {
        const on = states[index] ?? true;
        const flicker = 0.75 + 0.25 * Math.sin(time * 37 + index * 2);
        for (const wire of wires) wire.material = on ? live : dead;
        glow.opacity = on ? flicker : 0;
        arcs.forEach((line, which) => {
          const position = line.geometry.getAttribute("position");
          const from =
            wireHeights[(index + which + Math.floor(time * 9)) % 4] ?? 0.3;
          for (let point = 0; point < arcPoints; point += 1) {
            const t = point / (arcPoints - 1);
            const jitter = Math.sin(time * 60 + point * 7.3 + which * 3) * 0.09;
            position.setXYZ(
              point,
              (t - 0.5) * walkWidth,
              from + jitter,
              Math.sin(point * 1.7 + time * 41) * 0.03,
            );
          }
          position.needsUpdate = true;
        });
      });
    },
  };
}
