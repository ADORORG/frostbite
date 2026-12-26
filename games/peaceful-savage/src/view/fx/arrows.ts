import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";

import { alongRoute } from "../compass.ts";
import { clock } from "../matter.ts";
import { groundAt } from "../world/ground.ts";

// The way on, when the lead has stood still for a while: two arrows of light in the air beside them, one after the other brightening the way
// to walk. Only two: enough to say which way, and no line to follow. They stand at the lead's side as the camera sees them, laid like
// arrows on the ground and then tipped up to be looked at, so they are read from wherever the player has turned the camera: up the
// picture is ahead, down it is back toward them.
export interface Arrows {
  readonly group: Group;
  // The way there (null for none), who stands at its start and where they are seen from, and the seconds since the last frame.
  update(shown: Shown | null, dt: number): void;
}

export interface Shown {
  readonly camera: Vector3;
  // The way the camera looks, so the arrows stand on the side of the lead where there is more of the picture.
  readonly looking?: Vector3;
  readonly lead: { readonly at: Vector3; readonly height: number };
  readonly route: readonly Vector3[];
}

export const most = 2;
const apart = 0.3;
const aside = 0.6;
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

// A point of a way laid just over the ground beneath it, between one turn of the way and the next (up the porch's steps, down into the dip
// before the house, over the rise of the hill).
export const overGround = (at: Vector3): Vector3 =>
  at.setY(groundAt(at.x, at.z) + 0.05);

// Where each arrow is and how it is turned.
export function placedBy({ camera, lead, looking, route }: Shown): readonly {
  readonly at: Vector3;
  readonly turn: Quaternion;
}[] {
  const up = new Vector3(0, 1, 0);
  const way = alongRoute(route, 2.4).sub(lead.at).setY(0);
  const ahead = lead.at.clone().sub(camera).setY(0);
  if (way.lengthSq() < 1e-6 || ahead.lengthSq() < 1e-6) return [];
  way.normalize();
  ahead.normalize();
  const right = ahead.clone().cross(up);
  // How far off the middle of the picture the lead is (to the right, above nothing).
  const off = looking === undefined ? 0 : -looking.dot(right);
  const side =
    Math.abs(off) > 0.1 ? -Math.sign(off) : way.dot(right) < -0.2 ? -1 : 1;
  const tip = new Quaternion().setFromAxisAngle(right, tipped);
  const turn = tip
    .clone()
    .multiply(new Quaternion().setFromAxisAngle(up, Math.atan2(way.x, way.z)));
  const pointing = way.clone().applyQuaternion(tip);
  const middle = lead.at
    .clone()
    .setY(lead.at.y + lead.height * 0.86)
    .addScaledVector(right, side * aside);
  return Array.from({ length: most }, (_, k) => ({
    at: middle.clone().addScaledVector(pointing, (k - (most - 1) / 2) * apart),
    turn,
  }));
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
  float wave = pow(0.5 + 0.5 * cos(vPlace * 1.5 - savageClock * 4.6), 2.0);
  float ruled = 0.86 + 0.14 * sin(vIn.y * 160.0 - savageClock * 7.0);
  vec3 light = mix(tint, vec3(1.0, 0.92, 0.66), wave * 0.75) * (0.8 + 0.5 * wave) * ruled;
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
  group.add(laid);
  let seen = 0;
  const matrix = new Matrix4();
  const size = new Vector3(0.68, 1, 0.68);
  const ahead = new Vector3();
  return {
    group,
    update(shown, dt) {
      seen += ((shown === null ? 0 : 1) - seen) * (1 - Math.exp(-5 * dt));
      group.visible = seen > 0.01;
      if (!group.visible) return;
      uniforms.seen.value = seen;
      if (shown === null) return;
      const places = placedBy(shown);
      laid.count = places.length;
      // They nudge the way they point.
      const nudge = 0.05 * Math.max(0, Math.sin(clock.value * 4.6));
      places.forEach(({ at, turn }, k) => {
        ahead.set(0, 0, nudge).applyQuaternion(turn);
        laid.setMatrixAt(k, matrix.compose(at.add(ahead), turn, size));
      });
      laid.instanceMatrix.needsUpdate = true;
    },
  };
}
