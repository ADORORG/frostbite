import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";

import { standsAt } from "./chase.ts";
import type { Scene3 } from "./scene3.ts";

// The way to the quest, once the player has stood still for a while (`app-guide.ts` says which way and how plainly): two arrows of light in
// the air beside them, one after the other brightening the way to walk. Only two: enough to say which way, and no line to follow. They are
// laid like arrows on the ground and then tipped up to be looked at, so they read from wherever the camera is: up the picture is ahead, down
// it is back toward the player. (As in Peaceful Savage, and the living game kit.)

export interface Arrows {
  readonly group: Group;
  // Puts them beside the player in whatever place they are walking, or puts them away.
  show(now: Scene3, time: number): void;
}

const apart = 0.52;
const aside = 1.05;
const tipped = 0.95;

// A chevron with a cleft back, pointing along +z, lying flat, with a rim round it (its edge at 1, its middle at 0).
function chevron(): BufferGeometry {
  const outline = [
    [0, 0.22],
    [0.21, -0.01],
    [0.21, -0.16],
    [0, 0.06],
    [-0.21, -0.16],
    [-0.21, -0.01],
  ] as const;
  const at: number[] = [];
  const edge: number[] = [];
  const index: number[] = [];
  for (const [grow, rim] of [
    [1, 0],
    [1.24, 1],
  ] as const)
    for (const [x, z] of outline) {
      at.push(x * grow, 0, (z - 0.02) * grow + 0.02);
      edge.push(rim);
    }
  index.push(0, 5, 1, 5, 4, 3, 5, 3, 0, 0, 3, 1, 1, 3, 2);
  for (let k = 0; k < 6; k += 1) {
    const n = (k + 1) % 6;
    index.push(k, n, k + 6, n, n + 6, k + 6);
  }
  const made = new BufferGeometry();
  made.setAttribute("position", new Float32BufferAttribute(at, 3));
  made.setAttribute("edge", new Float32BufferAttribute(edge, 1));
  made.setIndex(index);
  return made;
}

export function createArrows(): Arrows {
  const group = new Group();
  group.visible = false;
  const shape = chevron();
  const arrows = [0, 1].map((nth) => {
    const uniforms = {
      nth: { value: nth },
      seen: { value: 0 },
      time: { value: 0 },
    };
    const mesh = new Mesh(
      shape,
      new ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        // Gold in the middle, dark violet at its edge, so it reads on pale stone as well as on grass.
        fragmentShader: `varying float vEdge; varying vec2 at; uniform float time; uniform float seen; uniform float nth;
          void main() {
            float wave = pow(0.5 + 0.5 * cos(nth * 1.5 - time * 4.6), 2.0);
            float ruled = 0.88 + 0.12 * sin(at.y * 120.0 - time * 7.0);
            vec3 light = mix(vec3(1.0, 0.56, 0.05), vec3(1.0, 0.8, 0.36), wave * 0.7) * (0.8 + 0.55 * wave) * ruled;
            float edge = smoothstep(0.88, 0.98, vEdge);
            gl_FragColor = vec4(mix(light, vec3(0.03, 0.01, 0.08), edge), seen * mix(0.92, 0.72, edge));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
        side: DoubleSide,
        transparent: true,
        uniforms,
        vertexShader:
          "attribute float edge; varying float vEdge; varying vec2 at; void main() { vEdge = edge; at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      }),
    );
    mesh.renderOrder = 20;
    mesh.scale.setScalar(1.35);
    group.add(mesh);
    return { mesh, nth, uniforms };
  });
  const up = new Vector3(0, 1, 0);
  const right = new Vector3();
  const pointing = new Vector3();
  const tip = new Quaternion();
  const turn = new Quaternion();
  return {
    group,
    show(now, time) {
      const walker = "walker" in now ? now.walker : undefined;
      const guide = walker?.guide;
      group.visible = guide !== undefined && guide.much > 0;
      if (walker === undefined || guide === undefined) return;
      const floor = now.kind === "town" ? standsAt(walker, 1.75) : 0;
      // To the right of the player as the camera sees them.
      right.set(-Math.sin(walker.look), 0, Math.cos(walker.look));
      tip.setFromAxisAngle(right, tipped);
      pointing
        .set(Math.sin(guide.yaw), 0, Math.cos(guide.yaw))
        .applyQuaternion(tip);
      turn.setFromAxisAngle(up, guide.yaw).premultiply(tip);
      for (const { mesh, nth, uniforms } of arrows) {
        // They nudge the way they point.
        const along =
          (nth - 0.5) * apart + 0.08 * Math.max(0, Math.sin(time * 4.6));
        mesh.position
          .set(walker.x, floor + 1.55, walker.z)
          .addScaledVector(right, aside)
          .addScaledVector(pointing, along);
        mesh.quaternion.copy(turn);
        uniforms.time.value = time;
        uniforms.seen.value = guide.much;
      }
    },
  };
}
