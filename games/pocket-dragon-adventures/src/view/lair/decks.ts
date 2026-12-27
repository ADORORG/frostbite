import {
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
} from "three";

import { lifts, shafts } from "../../rules/places.ts";
import { treasureClock } from "../treasures/looks.ts";
import { laidFlat, surfaced } from "../world/works.ts";
import { groundNoise, lightOf, metres, neonColours } from "./build.ts";
import { storey } from "./lift.ts";
import { brass } from "./rocket-paint.ts";

// The floors of the tower: each a square with the shaft left open round the rocket, a rail at its edge, arms that hold the rocket, and the way
// a lift comes up; and the column of light the lift goes up in.
export const half = 17;
export const hole = 4.1;
export const padWide = 1.86;
export const accents = [
  "vec3(1.0, 0.42, 0.08)",
  "vec3(0.35, 1.0, 0.30)",
  "vec3(1.0, 0.16, 0.62)",
] as const;
const spot = new Vector3();
// Where each lift stands, from the middle of its floor.
export const liftAt = lifts.map((at, k) => ({
  x: metres(at.x),
  z: metres(at.z - (shafts[k]?.z ?? 0)),
}));

// The column of light a lift goes up in, fading as it goes.
export const shaftOf = () =>
  new ShaderMaterial({
    blending: 2,
    depthWrite: false,
    fragmentShader: `
varying vec2 vUv; uniform float clock;
void main() {
  float rise = 0.5 + 0.5 * sin(vUv.y * 40.0 - clock * 6.0);
  float a = pow(max(1.0 - vUv.y, 0.0), 1.8) * (0.10 + 0.10 * rise * rise);
  gl_FragColor = vec4(vec3(0.10, 0.88, 0.84) * a, a);
}`,
    side: 2,
    transparent: true,
    uniforms: { clock: treasureClock },
    vertexShader:
      "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  });

// A floor: a square with the shaft left open, and the way a lift comes up.
export function deck(level: number): Mesh {
  const up = liftAt[level - 1];
  const open = level === 0 ? 3.4 : hole;
  const cut =
    up === undefined
      ? ""
      : `if (length(vOwn.xz - vec2(${up.x.toFixed(2)}, ${up.z.toFixed(2)})) < ${(padWide + 0.04).toFixed(2)}) discard;`;
  const floor = new Mesh(
    laidFlat(
      new PlaneGeometry(half * 2 + 1.6, half * 2 + 1.6).rotateX(-Math.PI / 2),
      "decks",
    ),
    surfaced(
      "decks",
      { envMapIntensity: 1.5, side: 2 },
      `
  float out_ = length(vOwn.xz);
  if (out_ < ${open.toFixed(2)}) discard;
  ${cut}
  // Warning stripes round the shaft, and rings of light going out from it.
  float rim_ = 1.0 - smoothstep(${(open + 0.75).toFixed(2)}, ${(open + 0.8).toFixed(2)}, out_);
  float slant = step(0.5, fract(atan(vOwn.z, vOwn.x) * 7.0 + out_ * 0.9));
  // Worn paint: it keeps the plate's own scratches and dirt.
  float worn_ = smoothstep(0.02, 0.10, dot(diffuseColor.rgb, vec3(0.4)) + 0.05 * wave_(vOwn.xz * 9.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.02), vec3(0.62, 0.34, 0.03), slant), rim_ * (0.35 + 0.5 * worn_));
  // Old scorch marks round the pit.
  diffuseColor.rgb *= mix(1.0, 0.28, smoothstep(9.0, 3.6, out_ + 2.6 * wave_(vOwn.xz * 0.9)) * ${level === 0 ? "1.0" : "0.25"});
  float ring_ = exp(-pow(abs((fract(out_ * 0.10 - treasureTime * 0.22) - 0.5) * 26.0), 2.0)) * smoothstep(17.0, 6.0, out_);
  totalEmissiveRadiance += ${accents[level] ?? accents[0]} * ring_ * 0.10;`,
      groundNoise,
    ),
  );
  floor.position.y = level * storey;
  floor.receiveShadow = true;
  return floor;
}

// What closes the corners between the round roof and the square walls under it: plates, with a ring of light where the leaves are hinged.
export function eaves(wide: number): Group {
  const group = new Group();
  const plates = new Mesh(
    laidFlat(
      new PlaneGeometry(half * 2 + 2.6, half * 2 + 2.6).rotateX(-Math.PI / 2),
      "decks",
    ),
    surfaced(
      "decks",
      { envMapIntensity: 1.3, side: 2 },
      `
  float out_ = length(vOwn.xz);
  vec2 far_ = abs(vOwn.xz) / ${(half + 1.05).toFixed(2)};
  if (out_ < ${(wide - 0.55).toFixed(2)} || max(far_.x, far_.y) > 1.0) discard;
  diffuseColor.rgb *= 0.55;
  float line_ = 1.0 - smoothstep(0.04, 0.10, abs(out_ - ${(wide - 0.32).toFixed(2)}));
  totalEmissiveRadiance += ${accents[2]} * line_ * (0.8 + 0.2 * sin(treasureTime * 2.0 + atan(vOwn.z, vOwn.x) * 6.0));`,
      groundNoise,
    ),
  );
  const ring = new Mesh(
    new TorusGeometry(wide - 0.5, 0.17, 10, 96).rotateX(Math.PI / 2),
    brass,
  );
  group.add(plates, ring);
  return group;
}

export function rails(level: number): Group {
  const group = new Group();
  const wide = hole + 0.06;
  for (const [y, thick] of [
    [0.98, 0.06],
    [0.52, 0.035],
  ] as const) {
    const rail = new Mesh(
      new TorusGeometry(wide, thick, 8, 72).rotateX(Math.PI / 2),
      brass,
    );
    rail.position.y = y;
    group.add(rail);
  }
  const glow = new Mesh(
    new TorusGeometry(hole, 0.06, 8, 72).rotateX(Math.PI / 2),
    lightOf(level === 1 ? neonColours.lime : neonColours.pink),
  );
  glow.position.y = -0.05;
  const lip = new Mesh(
    new CylinderGeometry(hole + 0.02, hole + 0.02, 0.6, 64, 1, true),
    new MeshStandardMaterial({ color: "#2a2438", metalness: 0.6, side: 2 }),
  );
  lip.position.y = -0.32;
  const posts = new InstancedMesh(
    new CylinderGeometry(0.05, 0.065, 1, 7).translate(0, 0.5, 0),
    brass,
    20,
  );
  // Arms that hold the rocket: four, from the rail in to its side.
  const arms = new InstancedMesh(
    new CylinderGeometry(0.12, 0.17, 1.5, 12)
      .rotateZ(Math.PI / 2)
      .translate(3.45, 0.2, 0),
    brass,
    4,
  );
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const one = new Vector3(1, 1, 1);
  const up = new Vector3(0, 1, 0);
  for (let k = 0; k < 20; k += 1) {
    const a = (k / 20) * Math.PI * 2;
    posts.setMatrixAt(
      k,
      matrix.compose(
        spot.set(Math.cos(a) * wide, 0, Math.sin(a) * wide),
        turn.identity(),
        one,
      ),
    );
  }
  for (let k = 0; k < 4; k += 1)
    arms.setMatrixAt(
      k,
      matrix.compose(
        spot.set(0, 0, 0),
        turn.setFromAxisAngle(up, ((k + 0.5) * Math.PI) / 2),
        one,
      ),
    );
  arms.name = "arms";
  group.add(glow, lip, posts, arms);
  group.position.y = level * storey;
  return group;
}
