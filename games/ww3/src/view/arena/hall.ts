import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  Vector2,
  type BufferGeometry,
} from "three";

import { paintedTexture } from "../canvas.ts";
import { clay, glow, metal } from "../clay.ts";
import { deck, ringCentres } from "./layout.ts";
import { merged } from "./rings.ts";

// The hall round the three rings: a night of purple and gold under a dome painted as a cosmic sky full of soft bokeh lights. A round
// bowl of raked stands (open at the far side, where the aisle runs from the stage), a barricade round the ringside floor, a triangle of
// trusses over the rings with a lamp over each and beams cutting down through the haze.

export interface Hall {
  readonly group: Group;
  update(time: number): void;
}

// The stands begin this far from the middle; the aisle to the stage leaves this half-angle open at the far side.
export const standsFrom = 9.6;
export const aisleHalf = 0.16;
export const stageZ = -18;

function skyTexture(): CanvasTexture | null {
  return paintedTexture(1024, 512, (ink, width, height) => {
    const sky = ink.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#0d0620");
    sky.addColorStop(0.45, "#2a0f4a");
    sky.addColorStop(0.75, "#5a1f6a");
    sky.addColorStop(1, "#1a0a2a");
    ink.fillStyle = sky;
    ink.fillRect(0, 0, width, height);
    let state = 31;
    const next = (): number => {
      state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
      return state / 2_147_483_648;
    };
    for (let at = 0; at < 140; at += 1) {
      const x = next() * width;
      const y = height * (0.15 + next() * 0.7);
      const r = 6 + next() * 26;
      const warm = next() > 0.45;
      const disc = ink.createRadialGradient(x, y, 0, x, y, r);
      disc.addColorStop(
        0,
        warm ? "rgba(255, 200, 120, 0.55)" : "rgba(170, 140, 255, 0.5)",
      );
      disc.addColorStop(1, "rgba(0, 0, 0, 0)");
      ink.fillStyle = disc;
      ink.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let at = 0; at < 260; at += 1) {
      ink.fillStyle = `rgba(255, 245, 220, ${String(0.3 + next() * 0.6)})`;
      ink.fillRect(next() * width, next() * height * 0.6, 1.5, 1.5);
    }
  });
}

// The stands' stepped profile, turned round the middle (the aisle left open).
function stands(): LatheGeometry {
  const profile: Vector2[] = [new Vector2(standsFrom - 0.2, -deck)];
  for (let row = 0; row < 11; row += 1) {
    const r = standsFrom + row * 1.05;
    const y = -deck + (row + 1) * 0.55;
    profile.push(new Vector2(r, y), new Vector2(r + 1.05, y));
  }
  profile.push(new Vector2(standsFrom + 11 * 1.05 + 0.3, -deck));
  return new LatheGeometry(
    profile,
    72,
    Math.PI + aisleHalf,
    Math.PI * 2 - aisleHalf * 2,
  );
}

export function createHall(): Hall {
  const group = new Group();
  const sky = new Mesh(
    new SphereGeometry(70, 32, 16),
    new MeshBasicMaterial({ fog: false, map: skyTexture(), side: BackSide }),
  );
  sky.position.y = 4;
  group.add(sky);
  const floor = new Mesh(
    new PlaneGeometry(90, 90),
    clay("#1a1022", { prints: 0.02, rim: 0 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -deck;
  floor.receiveShadow = true;
  group.add(floor);
  const bowl = new Mesh(stands(), clay("#2a1a3a", { prints: 0.03, rim: 0.05 }));
  bowl.receiveShadow = true;
  group.add(bowl);
  const barricade = new Mesh(
    new CylinderGeometry(
      8.9,
      8.9,
      1.1,
      72,
      1,
      true,
      Math.PI + aisleHalf * 1.6,
      Math.PI * 2 - aisleHalf * 3.2,
    ),
    metal("#3a3f4a"),
  );
  barricade.material.side = DoubleSide;
  barricade.position.y = -deck + 0.55;
  group.add(barricade);
  // The ramp from the stage to the main ring, and the stage.
  const ramp = new Mesh(
    new BoxGeometry(2.4, 0.3, 9.6),
    clay("#2a1640", { prints: 0.02 }),
  );
  ramp.position.set(0, -deck + 0.62, -12.4);
  group.add(ramp);
  const stage = new Mesh(
    new BoxGeometry(12, 1.4, 4),
    clay("#1f0f33", { prints: 0.02 }),
  );
  stage.position.set(0, -deck + 0.7, stageZ - 1);
  group.add(stage);
  // A triangle of trusses over the rings, a lamp and a beam over each.
  const truss: BufferGeometry[] = [];
  ringCentres.forEach(([ax, az], at) => {
    const [bx, bz] = ringCentres[(at + 1) % ringCentres.length] ?? [0, 0];
    const bar = new CylinderGeometry(
      0.12,
      0.12,
      Math.hypot(bx - ax, bz - az) + 2,
      8,
    );
    bar.rotateX(Math.PI / 2);
    bar.rotateY(Math.atan2(bx - ax, bz - az));
    bar.translate((ax + bx) / 2, 8, (az + bz) / 2);
    truss.push(bar);
  });
  group.add(merged(truss, metal("#3a3f4a")));
  const beam = new MeshBasicMaterial({
    blending: AdditiveBlending,
    color: "#ffd89a",
    depthWrite: false,
    opacity: 0.07,
    side: DoubleSide,
    transparent: true,
  });
  const beams = new Group();
  ringCentres.forEach(([x, z], at) => {
    const cone = new Mesh(new ConeGeometry(2.4, 8.6, 18, 1, true), beam);
    cone.position.set(x, 3.7, z);
    beams.add(cone);
    const lamp = new Mesh(
      new CylinderGeometry(0.22, 0.3, 0.4, 10),
      glow(at === 0 ? "#ffe2a8" : "#c4a8ff", 2.2),
    );
    lamp.position.set(x, 7.8, z);
    beams.add(lamp);
  });
  group.add(beams);
  return {
    group,
    update(time) {
      beams.children.forEach((piece, index) => {
        if (index % 2 === 1) return;
        piece.rotation.z = Math.sin(time * 0.6 + index) * 0.08;
      });
    },
  };
}
