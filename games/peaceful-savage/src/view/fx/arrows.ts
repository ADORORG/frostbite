import {
  BufferGeometry,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Shape,
  Vector3,
} from "three";

import { alongRoute } from "../compass.ts";
import { clock } from "../matter.ts";
import { groundAt } from "../world/ground.ts";
import { createDial } from "./dial.ts";
import { createMotes } from "./motes.ts";
import { lightMesh, solidLight } from "./solid-light.ts";

// The way on, when the story has stood still for a while: arrows of light laid along the ground from the lead's feet to where it goes next,
// a wave running through them the way to walk, through the doorways and never through a wall; and over the place itself a great arrow that
// dips and turns above a dial of light, so it is seen from across the meadow.
export interface Arrows {
  readonly group: Group;
  // The way there (null for none), and the seconds since the last frame.
  update(route: readonly Vector3[] | null, time: number, dt: number): void;
}

const most = 34;
const apart = 0.62;
const first = 0.95;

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
  const face = (first: number): number[] =>
    [0, 5, 1, 5, 4, 3, 5, 3, 0, 0, 3, 1, 1, 3, 2].map((k) => first + k);
  index.push(...face(0));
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

// The great arrow, pointing down.
function marker(): ExtrudeGeometry {
  const shape = new Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.2, 0.24);
  shape.lineTo(0.085, 0.24);
  shape.quadraticCurveTo(0.07, 0.42, 0.1, 0.56);
  shape.quadraticCurveTo(0, 0.51, -0.1, 0.56);
  shape.quadraticCurveTo(-0.07, 0.42, -0.085, 0.24);
  shape.lineTo(-0.2, 0.24);
  shape.closePath();
  const made = new ExtrudeGeometry(shape, {
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    depth: 0.05,
  });
  made.translate(0, 0, -0.025);
  return made;
}

// A point of a way laid just over the ground beneath it, between one turn of the way and the next (up the porch's steps, down into the dip
// before the house, over the rise of the hill).
export const overGround = (at: Vector3): Vector3 =>
  at.setY(groundAt(at.x, at.z) + 0.05);

// Where the arrows lie along a way, and which way each points.
export function laidAlong(
  route: readonly Vector3[],
): readonly { readonly at: Vector3; readonly yaw: number }[] {
  let long = 0;
  route.forEach((point, k) => {
    const before = route[k - 1];
    if (before !== undefined) long += before.distanceTo(point);
  });
  const count = Math.min(
    most,
    Math.max(0, Math.floor((long - first - 0.5) / apart) + 1),
  );
  return Array.from({ length: count }, (_, k) => {
    const at = alongRoute(route, first + k * apart);
    const next = alongRoute(route, first + k * apart + 0.25);
    return {
      at: overGround(at),
      yaw: Math.atan2(next.x - at.x, next.z - at.z),
    };
  });
}

export function createArrows(): Arrows {
  const group = new Group();
  group.name = "arrows";
  const uniforms = {
    count: { value: 1 },
    savageClock: clock,
    seen: { value: 0 },
    tint: { value: new Color("#ffb52e") },
  };
  const laid = new InstancedMesh(
    chevron(),
    new ShaderMaterial({
      depthWrite: false,
      fragmentShader: `varying float vPlace; varying vec2 vIn; varying float vEdge; uniform vec3 tint; uniform float savageClock; uniform float seen;
void main() {
  float wave = pow(0.5 + 0.5 * cos(vPlace * 0.75 - savageClock * 6.0), 5.0);
  float ruled = 0.86 + 0.14 * sin(vIn.y * 160.0 - savageClock * 7.0);
  vec3 light = mix(tint, vec3(1.0, 0.92, 0.66), wave * 0.75) * (0.95 + 1.6 * wave) * ruled;
  // Gold in the middle, dark violet at its edge, so it reads on pale stone as well as on grass.
  float edge = smoothstep(0.88, 0.98, vEdge);
  gl_FragColor = vec4(mix(light, vec3(0.05, 0.015, 0.11), edge), seen * mix(0.86 + 0.14 * wave, 0.7, edge));
  #include <colorspace_fragment>
}`,
      side: DoubleSide,
      transparent: true,
      uniforms,
      vertexShader:
        "attribute float edge; varying float vPlace; varying vec2 vIn; varying float vEdge; void main() { vPlace = float(gl_InstanceID); vIn = position.xz; vEdge = edge; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
    }),
    most,
  );
  laid.frustumCulled = false;
  const over = new Group();
  const great = lightMesh(marker(), solidLight("#ffb52e", "#ff9a5c", 0, 1.5));
  const floor = createDial(0.7, 61.3, ["#ffbf4a", "#ff86c4"]);
  const dust = createMotes({
    colours: ["#ffd98a", "#fff3cf", "#ffb0d8"],
    count: 90,
    flow: "rise",
    high: 2.2,
    seed: 701,
    size: 0.05,
    wide: 0.45,
  });
  over.add(great, floor.mesh, dust.points);
  group.add(laid, over);
  let seen = 0;
  let shown: readonly Vector3[] | null = null;
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const one = new Vector3(1.3, 1, 1.3);
  return {
    group,
    update(route, time, dt) {
      seen += ((route === null ? 0 : 1) - seen) * (1 - Math.exp(-4 * dt));
      group.visible = seen > 0.01;
      if (!group.visible) return;
      if (route !== null && route !== shown) {
        shown = route;
        const places = laidAlong(route);
        laid.count = places.length;
        places.forEach(({ at, yaw }, k) => {
          laid.setMatrixAt(
            k,
            matrix.compose(
              at.clone().setY(at.y + 0.02),
              turn.setFromAxisAngle(up, yaw),
              one,
            ),
          );
        });
        laid.instanceMatrix.needsUpdate = true;
        over.position.copy(route[route.length - 1] ?? new Vector3());
      }
      uniforms.seen.value = seen;
      great.position.y = 2 + 0.14 * Math.sin(time * 3.2);
      great.rotation.y = time * 1.4;
      great.scale.setScalar(0.9 * seen);
      floor.show(seen * 1.1, seen);
      floor.mesh.rotation.z = time * 0.2;
      dust.show(seen);
    },
  };
}
