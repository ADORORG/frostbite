import {
  AdditiveBlending,
  ConeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  SphereGeometry,
} from "three";

import { smooth } from "../body/profile.ts";
import { noise } from "../palette.ts";
import {
  ball,
  block,
  circle,
  type Diorama,
  drum,
  enamel,
  lit,
  metal,
  point,
  put,
  wooden,
} from "./kit.ts";

// Jones's cooler: a truck crosses the hot country with it humming over the cab; through its glass side the frost can be seen falling on
// oranges, milk and medicine, as fresh when it arrives as when it left.
export function jones(): Diorama {
  const group = new Group();
  // The country goes by underneath: sand, tall cactus and low hills, turning past.
  const country = new Group();
  const green = enamel("#4f8a5a");
  for (let k = 0; k < 16; k += 1) {
    const round = (k / 16) * Math.PI * 2 + (k % 3) * 0.1;
    const at = circle(k % 2 === 0 ? 0.92 : 0.5, round);
    if (k % 3 === 0)
      country.add(
        put(new ConeGeometry(0.16, 0.2, 7), wooden("#a8623a"), [
          at.x,
          0.08,
          at.z,
        ]),
      );
    else {
      const high = 0.11 + (k % 4) * 0.03;
      country.add(
        drum(0.018, high, green, [at.x, high / 2, at.z], 12),
        ball(0.018, green, [at.x, high, at.z]),
        drum(0.011, 0.05, green, [at.x + 0.035, high * 0.72, at.z], 10),
        block([0.035, 0.018, 0.018], green, [at.x + 0.018, high * 0.56, at.z]),
      );
    }
  }
  group.add(country);
  const truck = new Group();
  const paint = enamel("#2f7f86");
  const chrome = metal("#d8dce8", 0.18);
  truck.add(
    block([0.27, 0.03, 0.86], metal("#2a2834", 0.5), [0, 0.09, 0]),
    block([0.25, 0.15, 0.19], paint, [0, 0.19, 0.31]),
    block([0.21, 0.1, 0.13], paint, [0, 0.15, 0.45]),
    block([0.225, 0.075, 0.012], lit("#bfe8ff", 0.75), [0, 0.225, 0.404]),
    block([0.2, 0.02, 0.02], chrome, [0, 0.105, 0.52]),
    ball(0.018, lit("#ffe9b0", 2.6), [-0.075, 0.15, 0.515]),
    ball(0.018, lit("#ffe9b0", 2.6), [0.075, 0.15, 0.515]),
  );
  const box = new MeshPhysicalMaterial({
    clearcoat: 1,
    color: "#bfe6ff",
    depthWrite: false,
    opacity: 0.16,
    roughness: 0.05,
    transparent: true,
  });
  truck.add(
    block([0.27, 0.02, 0.52], enamel("#a9b6c4"), [0, 0.115, -0.09]),
    block([0.27, 0.02, 0.52], enamel("#a9b6c4"), [0, 0.415, -0.09]),
    block([0.27, 0.29, 0.02], enamel("#a9b6c4"), [0, 0.265, 0.165]),
    block([0.01, 0.29, 0.52], enamel("#a9b6c4"), [-0.13, 0.265, -0.09]),
    block([0.006, 0.28, 0.51], box, [0.132, 0.265, -0.09]),
  );
  // The cooler itself, over the cab, its fan turning.
  const cooler = new Group();
  cooler.add(block([0.2, 0.09, 0.09], enamel("#b4bfcc"), [0, 0, 0]));
  const fan = new Group();
  for (let k = 0; k < 4; k += 1) {
    const blade = block([0.066, 0.016, 0.004], chrome);
    blade.rotation.z = (k * Math.PI) / 4;
    fan.add(blade);
  }
  fan.position.z = 0.05;
  cooler.add(fan);
  cooler.position.set(0, 0.36, 0.225);
  truck.add(cooler);
  // What it carries.
  const orange = enamel("#ff8f2a");
  for (let k = 0; k < 14; k += 1)
    truck.add(
      ball(0.022, orange, [
        0.075 - (k % 3) * 0.04,
        0.15 + Math.floor(k / 9) * 0.036,
        -0.3 + (Math.floor(k / 3) % 3) * 0.045,
      ]),
    );
  for (let k = 0; k < 6; k += 1)
    truck.add(
      drum(0.02, 0.075, enamel("#d8d8cc"), [
        0.08 - (k % 2) * 0.05,
        0.165,
        -0.13 + Math.floor(k / 2) * 0.05,
      ]),
    );
  truck.add(
    block([0.1, 0.085, 0.1], enamel("#cfd2d6"), [0.05, 0.17, 0.075]),
    block([0.004, 0.05, 0.016], lit("#ff4a4a", 1.3), [0.102, 0.17, 0.075]),
    block([0.004, 0.016, 0.05], lit("#ff4a4a", 1.3), [0.102, 0.17, 0.075]),
  );
  const wheels = [-0.115, 0.115].flatMap((x) =>
    [-0.27, -0.16, 0.37].map((z) => {
      const wheel = new Group();
      const tyre = drum(0.056, 0.036, enamel("#17151d"));
      const hub = drum(0.026, 0.04, chrome, [0, 0, 0], 6);
      tyre.rotation.z = Math.PI / 2;
      hub.rotation.z = Math.PI / 2;
      wheel.add(tyre, hub);
      wheel.position.set(x, 0.056, z);
      truck.add(wheel);
      return wheel;
    }),
  );
  group.add(truck);
  const flakes = 110;
  const snow = new InstancedMesh(
    new SphereGeometry(1, 6, 4),
    new MeshBasicMaterial({
      blending: AdditiveBlending,
      color: "#bfeaff",
      depthWrite: false,
      transparent: true,
    }),
    flakes,
  );
  snow.frustumCulled = false;
  truck.add(snow);
  const random = noise(808);
  const own = Array.from({ length: flakes }, () => [
    random(),
    random(),
    random(),
  ]);
  const matrix = new Matrix4();
  const sun = ball(0.13, lit("#ffb04a", 2.8), [-1.1, 0.95, -1.3]);
  group.add(sun);
  return {
    day: 1,
    glow: "#9fe4ff",
    group,
    sky: "#a3542e",
    update(since, time) {
      const fast = 1 - smooth(5.6, 7, since);
      country.rotation.x = 0;
      country.rotation.y = -since * 0.42 * (0.55 + 0.45 * fast);
      truck.position.y = Math.abs(Math.sin(time * 13)) * 0.004 * fast;
      for (const wheel of wheels) wheel.rotation.x = since * 9;
      fan.rotation.z = time * 14;
      own.forEach(([x = 0, y = 0, z = 0], k) => {
        const fall = (y + time * (0.12 + 0.1 * z)) % 1;
        const size = 0.0022 + 0.0026 * x;
        matrix
          .makeScale(size, size, size)
          .setPosition(
            -0.11 + x * 0.23 + Math.sin(time * 1.7 + k) * 0.008,
            0.4 - fall * 0.27,
            -0.33 + z * 0.48,
          );
        snow.setMatrixAt(k, matrix);
      });
      snow.instanceMatrix.needsUpdate = true;
      // From the cooler over the cab, down its side to what it keeps cold, and out to see the road.
      const down = smooth(1.2, 2.8, since);
      const out = smooth(4.4, 6.2, since);
      const at = point(0.62, 0.62, 0.95)
        .lerp(point(0.86, 0.34, 0.02), down)
        .lerp(point(1.5, 0.8, 1.5), out);
      return {
        at,
        fov: 40,
        to: point(0, 0.36, 0.2)
          .lerp(point(0, 0.24, -0.1), down)
          .lerp(point(0, 0.18, 0), out),
      };
    },
  };
}
