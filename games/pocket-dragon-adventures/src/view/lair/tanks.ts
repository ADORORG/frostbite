import {
  CapsuleGeometry,
  CatmullRomCurve3,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from "three";

import { dressed } from "../treasures/looks.ts";
import { shafts } from "../../rules/places.ts";
import { tanks } from "../../rules/scenery.ts";
import { groundNoise, metres } from "./build.ts";
import { brass } from "./rocket-paint.ts";

// The engine floor's machinery: fuel tanks standing round the walls, banded in brass with a window that shows how full each is, and a fat
// hose from every one, sagging across the floor and in over the edge of the blast pit to the rocket.
export function buildTanks(): Group {
  const group = new Group();
  group.name = "tanks";
  const middle = metres(shafts[0]?.z ?? 0);
  const places = tanks.map(
    (tank) => [metres(tank.x), metres(tank.z) - middle] as const,
  );
  const body = new InstancedMesh(
    new CapsuleGeometry(1.25, 3.4, 10, 32),
    dressed(
      new MeshStandardMaterial({ metalness: 0.45, roughness: 0.4 }),
      `
  float a = atan(vOwn.z, vOwn.x);
  float grime = wave_(vec2(a * 4.0, vOwn.y * 1.4)) * 0.6 + wave_(vec2(a * 15.0, vOwn.y * 6.0)) * 0.4;
  float seam = 1.0 - smoothstep(0.0, 0.03, abs(fract(a * 1.27) - 0.5) - 0.47);
  vec3 coat = mix(vec3(0.42, 0.07, 0.03), vec3(0.62, 0.16, 0.05), grime);
  coat = mix(coat, vec3(0.72, 0.52, 0.10), step(abs(vOwn.y + 0.9), 0.24) * step(0.5, fract(a * 3.0 + vOwn.y * 1.6)));
  diffuseColor.rgb = coat * (0.55 + 0.45 * seam) * (0.7 + 0.4 * grime);
  // The window, and what is in the tank bubbling.
  float window_ = (1.0 - smoothstep(0.10, 0.12, abs(vOwn.x * -sign(vOwn.x)) * 0.0 + abs(vOwn.z))) * step(abs(vOwn.y), 1.35);
  float level_ = 0.55 + 0.25 * sin(treasureTime * 0.5 + vSeed * 20.0) + 0.05 * sin(treasureTime * 6.0 + vOwn.z * 30.0);
  totalEmissiveRadiance += window_ * mix(vec3(0.02, 0.05, 0.08), vec3(1.0, 0.42, 0.06) * (0.9 + 0.5 * wave_(vec2(vOwn.z * 20.0, vOwn.y * 8.0 - treasureTime * 2.0))), step(vOwn.y / 1.35, level_));`,
      {},
      groundNoise,
    ),
    places.length,
  );
  body.castShadow = true;
  body.frustumCulled = false;
  const bands = new InstancedMesh(
    new TorusGeometry(1.27, 0.07, 8, 40).rotateX(Math.PI / 2),
    brass,
    places.length * 2,
  );
  bands.frustumCulled = false;
  const matrix = new Matrix4();
  const still = new Quaternion();
  const one = new Vector3(1, 1, 1);
  const rubber = new MeshStandardMaterial({
    color: "#1a1620",
    roughness: 0.7,
  });
  places.forEach(([x, z], k) => {
    body.setMatrixAt(k, matrix.compose(new Vector3(x, 2.75, z), still, one));
    for (const [j, y] of [1.35, 4.15].entries())
      bands.setMatrixAt(
        k * 2 + j,
        matrix.compose(new Vector3(x, y, z), still, one),
      );
    // Its hose.
    const side = Math.sign(x);
    const angle = Math.atan2(z, x);
    const hose = new CatmullRomCurve3([
      new Vector3(x - side * 1.1, 0.9, z),
      new Vector3(x - side * 2.6, 0.16, z + 0.4),
      new Vector3(x * 0.55, 0.15, z * 0.75 + 0.5 * Math.sin(k * 2.3)),
      new Vector3(Math.cos(angle) * 4.3, 0.2, Math.sin(angle) * 4.3),
      new Vector3(Math.cos(angle) * 3.2, 0.75, Math.sin(angle) * 3.2),
      new Vector3(Math.cos(angle) * 1.9, 2.9, Math.sin(angle) * 1.9),
    ]);
    const tube = new Mesh(new TubeGeometry(hose, 60, 0.15, 9), rubber);
    tube.castShadow = true;
    group.add(tube);
    for (let j = 1; j < 6; j += 1) {
      const clip = new Mesh(new TorusGeometry(0.17, 0.035, 6, 16), brass);
      const t = j / 6;
      clip.position.copy(hose.getPointAt(t));
      clip.lookAt(clip.position.clone().add(hose.getTangentAt(t)));
      group.add(clip);
    }
  });
  group.add(body, bands);
  return group;
}
