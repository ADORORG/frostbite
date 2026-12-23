import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";

import { clock } from "../matter.ts";
import { crackle } from "./energy.ts";

// What a hand leaves behind it in the air as it makes a hand-key: a ribbon of light that starts gold, cools through rose to blue as it ages,
// frays at its edges into sparks, and is gone.
export interface Trails {
  readonly group: Group;
  update(hands: readonly Vector3[], tracing: boolean): void;
}

const long = 48;
const leap = 0.35;

function ribbon(): Mesh<BufferGeometry, ShaderMaterial> {
  const shape = new BufferGeometry();
  const floats = (size: number) =>
    new BufferAttribute(new Float32Array(long * 2 * size), size);
  shape.setAttribute("position", floats(3));
  shape.setAttribute("ahead", floats(3));
  const side = floats(2);
  for (let k = 0; k < long; k += 1) {
    side.setXY(k * 2, -1, k / (long - 1));
    side.setXY(k * 2 + 1, 1, k / (long - 1));
  }
  shape.setAttribute("side", side);
  const index: number[] = [];
  for (let k = 0; k < long - 1; k += 1)
    index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  shape.setIndex(index);
  const made = new Mesh(
    shape,
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `varying vec2 vSide; varying float vNear; uniform float savageClock;
${crackle}
void main() {
  float d = abs(vSide.x); float young = vSide.y; float t = savageClock;
  float frayed = n2_(vec2(vSide.y * 60.0 - t * 5.0, vSide.x * 4.0)); float body = smoothstep(1.0, 0.1, d + (frayed - 0.5) * 0.9 * (1.0 - young * 0.6));
  vec3 tint = mix(vec3(0.16, 0.42, 1.0), vec3(1.0, 0.28, 0.62), smoothstep(0.1, 0.55, young)); tint = mix(tint, vec3(1.0, 0.72, 0.24), smoothstep(0.5, 0.95, young));
  float heart = exp(-d * d * 40.0); float spark = step(0.965, h2_(vec2(floor(vSide.y * 90.0), floor(vSide.x * 3.0) + floor(t * 16.0))));
  gl_FragColor = vec4((tint * body * (0.35 + 0.6 * frayed) + vec3(1.0, 0.95, 0.85) * (heart * 0.55 + spark * body)) * young * young * vNear, 1.0);
  #include <colorspace_fragment>
}`,
      side: 2,
      transparent: true,
      uniforms: { savageClock: clock },
      vertexShader: `attribute vec3 ahead; attribute vec2 side; varying vec2 vSide; varying float vNear;
void main() {
  vSide = side; vec4 at = modelViewMatrix * vec4(position, 1.0); vec4 to = modelViewMatrix * vec4(ahead, 1.0);
  vec3 way = to.xyz - at.xyz; vec3 across = normalize(cross(way + vec3(0.0, 1e-5, 0.0), at.xyz) + vec3(1e-6));
  at.xyz += across * side.x * 0.028 * (0.25 + 0.75 * side.y) * smoothstep(0.0, 0.004, length(way) + 0.002);
  vNear = smoothstep(0.35, 0.9, -at.z); gl_Position = projectionMatrix * at;
}`,
    }),
  );
  made.frustumCulled = false;
  made.visible = false;
  made.name = "trail";
  return made;
}

export function createTrails(): Trails {
  const group = new Group();
  const trails = [0, 1].map(() => {
    const line = ribbon();
    group.add(line);
    return { line, points: [] as Vector3[] };
  });
  return {
    group,
    update(hands, tracing) {
      trails.forEach(({ line, points }, index) => {
        const hand = hands[index];
        // A hand that is suddenly somewhere else (another scene, another lead) begins its ribbon again there.
        const was = points.at(-1);
        if (
          hand !== undefined &&
          was !== undefined &&
          was.distanceTo(hand) > leap
        )
          points.length = 0;
        if (tracing && hand !== undefined) points.push(hand.clone());
        else points.shift();
        while (points.length > long) points.shift();
        line.visible = points.length > 1;
        if (!line.visible) return;
        const at = line.geometry.getAttribute("position");
        const ahead = line.geometry.getAttribute("ahead");
        const last = points.length - 1;
        for (let k = 0; k < long; k += 1) {
          // Its young end is where the hand is; a trail not yet long starts at its oldest place.
          const point = points[Math.max(0, last - (long - 1 - k))];
          const next =
            points[Math.max(0, Math.min(last, last - (long - 2 - k)))];
          if (point === undefined || next === undefined) continue;
          for (const n of [k * 2, k * 2 + 1]) {
            at.setXYZ(n, point.x, point.y, point.z);
            ahead.setXYZ(n, next.x, next.y, next.z);
          }
        }
        at.needsUpdate = true;
        ahead.needsUpdate = true;
      });
    },
  };
}
