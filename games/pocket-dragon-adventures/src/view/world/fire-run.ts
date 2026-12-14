import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  Mesh,
  PlaneGeometry,
  SphereGeometry,
  Vector3,
} from "three";

import {
  blades,
  cracks,
  exitRubble,
  jets,
  rooms,
  runMiddle,
  shrineGate,
} from "../../rules/level.ts";
import { noise, paintByUv, smooth } from "../dragon/paint.ts";
import { type Kit, solid } from "./kit.ts";

// The Fire Run: a long corridor west from the shrine, with carved dragon heads in its walls that breathe fire across it, great blades
// swinging across it on chains from the roof, and cracks in its floor that glow molten once the collapse begins; rubble seals the shrine
// gate behind the dragon and, once it is out, the way back.
export interface FireRun {
  readonly group: Group;
  // Each head's mouth (where its jet comes from, in metres) and which way across the corridor it breathes (+1 south, -1 north).
  readonly mouths: readonly Vector3[];
  readonly breathe: readonly number[];
  // Each blade's swing (its rotation.x is the swing's angle), and the length of its arm.
  readonly blades: readonly Group[];
  readonly arm: number;
  // The molten floor, glowing once the collapse begins.
  readonly lava: Mesh;
  // The heaps of rubble behind the shrine gate and behind the dragon once it is out.
  readonly gateRubble: Group;
  readonly exitRubble: Group;
}

const metres = (mm: number): number => mm / 1000;
export const armLength = 3.25;

function head(kit: Kit): Group {
  const group = new Group();
  const skull = new SphereGeometry(0.36, 14, 10).scale(1, 0.85, 1.05);
  const snout = new BoxGeometry(0.42, 0.3, 0.5).translate(0, -0.06, 0.42);
  const jaw = new BoxGeometry(0.36, 0.1, 0.42).translate(0, -0.28, 0.36);
  const horns = [-1, 1].map((side) =>
    new ConeGeometry(0.08, 0.5, 8)
      .rotateX(-0.9)
      .rotateZ(side * -0.4)
      .translate(side * 0.2, 0.32, -0.12),
  );
  const brows = [-1, 1].map((side) =>
    new BoxGeometry(0.16, 0.08, 0.1)
      .rotateZ(side * 0.4)
      .translate(side * 0.14, 0.18, 0.3),
  );
  group.add(solid([skull, snout, jaw, ...horns, ...brows], kit.darkStone));
  const eyes = [-1, 1].map((side) =>
    new SphereGeometry(0.05, 8, 6).translate(side * 0.15, 0.08, 0.33),
  );
  group.add(solid(eyes, kit.redRune, false));
  return group;
}

function blade(kit: Kit): Group {
  const swing = new Group();
  const rod = new CylinderGeometry(0.035, 0.035, armLength - 0.35, 6).translate(
    0,
    -(armLength - 0.35) / 2,
    0,
  );
  swing.add(solid([rod], kit.iron));
  // A half-disc of steel, its round edge down, flat across the corridor's length so it sweeps across it.
  const edge = new CylinderGeometry(
    0.62,
    0.62,
    0.035,
    24,
    1,
    false,
    Math.PI,
    Math.PI,
  ).rotateZ(Math.PI / 2);
  const steel = kit.iron.clone();
  steel.color.set("#8c9196");
  steel.roughness = 0.25;
  steel.metalness = 1;
  const disc = solid([edge.translate(0, -armLength + 0.15, 0)], steel);
  swing.add(disc);
  return swing;
}

function rubble(
  seed: number,
  count: number,
  width: number,
  depth: number,
): DodecahedronGeometry[] {
  const rocks: DodecahedronGeometry[] = [];
  for (let i = 0; i < count; i += 1) {
    const r = 0.25 + Math.abs(Math.sin(seed + i * 3.7)) * 0.45;
    const x = (Math.abs(Math.sin(seed * 1.3 + i * 7.1)) - 0.5) * width;
    const z = (Math.abs(Math.sin(seed * 2.1 + i * 5.3)) - 0.5) * depth;
    const pile = 1 - Math.hypot(x / width, z / depth) * 1.4;
    rocks.push(
      new DodecahedronGeometry(r, 0)
        .rotateY(i)
        .rotateX(i * 0.7)
        .translate(x, r * 0.6 + Math.max(0, pile) * 1.6, z),
    );
  }
  return rocks;
}

// The molten cracks: black crust broken by veins of glowing rock.
function lavaPicture(): ReturnType<typeof paintByUv> {
  return paintByUv(256, 256, (u, v) => {
    const vein =
      Math.abs(noise(u * 9, v * 9, 3) - 0.5) +
      Math.abs(noise(u * 23, v * 23, 8) - 0.5) * 0.4;
    const glow = 1 - smooth(0.02, 0.12, vein);
    const level = 0.03 + glow * 0.97;
    return [level, level * 0.75, level * 0.45];
  });
}

export function buildFireRun(kit: Kit): FireRun {
  const group = new Group();
  group.name = "fire-run";
  const run = rooms.fireRun;
  const mouths: Vector3[] = [];
  const breathe: number[] = [];
  jets.forEach((x, index) => {
    const north = index % 2 === 0;
    const made = head(kit);
    const wallZ = metres(north ? run.z0 : run.z1);
    made.position.set(metres(x), 1.15, wallZ + (north ? 0.25 : -0.25));
    made.rotation.y = north ? 0 : Math.PI;
    group.add(made);
    mouths.push(new Vector3(metres(x), 1.05, wallZ + (north ? 0.85 : -0.85)));
    breathe.push(north ? 1 : -1);
  });
  const swings = blades.map((x) => {
    const pivot = new Group();
    pivot.position.set(metres(x), 4.4, metres(runMiddle));
    const swing = blade(kit);
    pivot.add(
      swing,
      solid(
        [new BoxGeometry(0.5, 0.25, 0.5).translate(0, 0.05, 0)],
        kit.iron,
        false,
      ),
    );
    group.add(pivot);
    return swing;
  });
  const material = kit.lava.clone();
  material.emissiveMap = lavaPicture();
  material.map = material.emissiveMap;
  material.emissiveIntensity = 0;
  const strips = cracks.map(([from, to]) =>
    new PlaneGeometry(metres(to - from), metres(run.z1 - run.z0) - 0.1)
      .rotateX(-Math.PI / 2)
      .translate(metres((from + to) / 2), 0.012, metres(runMiddle)),
  );
  const lava = solid(strips, material, false);
  group.add(lava);
  const gateRubble = new Group();
  gateRubble.add(solid(rubble(4, 26, 4, 1.6), kit.stone));
  gateRubble.position.set(
    metres((shrineGate.x0 + shrineGate.x1) / 2),
    0,
    metres((shrineGate.z0 + shrineGate.z1) / 2),
  );
  gateRubble.visible = false;
  const exitPile = new Group();
  exitPile.add(solid(rubble(9, 26, 1.6, 3.2), kit.stone));
  exitPile.position.set(
    metres((exitRubble.x0 + exitRubble.x1) / 2),
    0,
    metres((exitRubble.z0 + exitRubble.z1) / 2),
  );
  exitPile.visible = false;
  group.add(gateRubble, exitPile);
  return {
    arm: armLength,
    blades: swings,
    breathe,
    exitRubble: exitPile,
    gateRubble,
    group,
    lava,
    mouths,
  };
}
