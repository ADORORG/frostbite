import {
  BackSide,
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  Vector3,
} from "three";

import { incubator, rooms, runHalf, runMiddle } from "../../rules/level.ts";
import { hex, mix, noise, paintByUv, shade, smooth } from "../dragon/paint.ts";
import { incubatorDrum, tree } from "./incubator.ts";
import { type Kit, solid } from "./kit.ts";

// Outside the Depths: a savanna at sunset, red earth and dry gold grass under a pink and violet sky, flat-topped trees and a red rock, a
// ruined pavilion far off, the cliff the Fire Run comes out of, and the old incubator the eggs are hatched in (a metal drum, red below,
// with a glass dome, a tube of green light and a little screen).
export interface Outside {
  readonly group: Group;
  readonly dome: Mesh;
  readonly pad: Vector3;
  readonly tubeGlow: Vector3;
  readonly sky: Mesh;
}

const metres = (mm: number): number => mm / 1000;
// The incubator is drawn a third as big again as its model, so the hatchlings have room on its pad.
export const incubatorScale = 1.35;

function earthPicture(): ReturnType<typeof paintByUv> {
  const red = hex("#9a4a30");
  const dust = hex("#c07a52");
  return paintByUv(256, 256, (u, v) => {
    const grain = noise(u * 30, v * 30, 2) * 0.5 + noise(u * 6, v * 6, 4) * 0.5;
    const track =
      1 -
      smooth(
        0.03,
        0.08,
        Math.abs(Math.sin(u * Math.PI * 2 + noise(v * 3, u, 1) * 2)) * 0.5,
      );
    return shade(
      mix(red, dust, grain * 0.7 + track * 0.25),
      0.85 + grain * 0.25,
    );
  });
}

function skyDome(): Mesh {
  const sphere = new SphereGeometry(90, 24, 16);
  const position = sphere.getAttribute("position");
  const colours: number[] = [];
  const top = new Color("#5a4a86");
  const mid = new Color("#d78ca8");
  const low = new Color("#f6b27a");
  for (let i = 0; i < position.count; i += 1) {
    const up = position.getY(i) / 90;
    const c =
      up > 0.25
        ? mid.clone().lerp(top, smooth(0.25, 0.9, up))
        : low.clone().lerp(mid, smooth(-0.05, 0.25, up));
    colours.push(c.r, c.g, c.b);
  }
  sphere.setAttribute("color", new Float32BufferAttribute(colours, 3));
  return new Mesh(
    sphere,
    new MeshBasicMaterial({
      depthWrite: false,
      fog: false,
      side: BackSide,
      vertexColors: true,
    }),
  );
}

export function buildOutside(kit: Kit, amount: number): Outside {
  const group = new Group();
  group.name = "outside";
  const area = rooms.outside;
  const centre = new Vector3(
    metres((area.x0 + area.x1) / 2),
    0,
    metres((area.z0 + area.z1) / 2),
  );
  const earthMap = earthPicture();
  earthMap.repeat.set(12, 12);
  const ground = new Mesh(
    new PlaneGeometry(140, 140).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({ map: earthMap, roughness: 0.95 }),
  );
  ground.position.set(centre.x - 30, -0.01, centre.z);
  ground.receiveShadow = true;
  const sky = skyDome();
  sky.position.copy(centre);
  group.add(ground, sky);
  // The cliff the Fire Run comes out of: rock either side of the tunnel's mouth and over it.
  const cliffX = metres(area.x1) - 0.6;
  const mouthNorth = metres(runMiddle - runHalf);
  const mouthSouth = metres(runMiddle + runHalf);
  const cliff = [
    new BoxGeometry(2, 9, mouthNorth - metres(area.z0) + 6).translate(
      cliffX + 1,
      4.5,
      (mouthNorth + metres(area.z0) - 6) / 2,
    ),
    new BoxGeometry(2, 9, metres(area.z1) - mouthSouth + 6).translate(
      cliffX + 1,
      4.5,
      (mouthSouth + metres(area.z1) + 6) / 2,
    ),
    new BoxGeometry(2, 4.6, mouthSouth - mouthNorth).translate(
      cliffX + 1,
      6.7,
      (mouthNorth + mouthSouth) / 2,
    ),
  ];
  const red = new MeshStandardMaterial({ color: "#8e4b34", roughness: 0.9 });
  group.add(solid(cliff, red));
  const boulders = [0, 1, 2, 3, 4, 5].map((i) =>
    new DodecahedronGeometry(1 + (i % 3) * 0.7, 1)
      .scale(1.3, 0.8, 1)
      .translate(
        cliffX - 1.5 - (i % 2) * 2,
        0.4,
        metres(area.z0) + 2 + i * 3.4 + (i > 2 ? 6 : 0),
      ),
  );
  group.add(solid(boulders, red));
  const leaves = new MeshStandardMaterial({
    color: "#5e6b38",
    roughness: 0.85,
  });
  [
    [-8, -9],
    [9, -7],
    [-12, 8],
    [6, 9],
  ].forEach(([dx, dz]) => {
    const made = tree(kit, leaves);
    made.position.set(centre.x + (dx ?? 0) - 6, 0, centre.z + (dz ?? 0));
    group.add(made);
  });
  // A ruined pavilion far off: a platform, four columns and a round roof.
  const pavilion = [
    new BoxGeometry(5, 0.6, 5).translate(0, 0.3, 0),
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) =>
        new CylinderGeometry(0.25, 0.3, 3.2, 8).translate(
          sx * 1.8,
          2.2,
          sz * 1.8,
        ),
      ),
    ),
    new SphereGeometry(2.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)
      .scale(1, 0.7, 1)
      .translate(0, 3.8, 0),
  ];
  const ruin = solid(pavilion, kit.darkStone);
  ruin.position.set(centre.x - 34, 0, centre.z - 14);
  group.add(ruin);
  // Dry grass, scattered (thinned on small devices).
  const tuft = [0, 1, 2, 3, 4].map((i) =>
    new ConeGeometry(0.03, 0.55 + (i % 3) * 0.15, 3)
      .translate(0.05 * Math.cos(i * 2.4), 0.3, 0.05 * Math.sin(i * 2.4))
      .rotateZ((i - 2) * 0.18),
  );
  const grassShape = solid(tuft, kit.wood).geometry;
  const count = Math.round(500 * amount);
  const grass = new InstancedMesh(
    grassShape,
    new MeshStandardMaterial({ color: "#c9a25a", roughness: 0.9 }),
    count,
  );
  const matrix = new Matrix4();
  for (let i = 0; i < count; i += 1) {
    const x =
      centre.x -
      6 +
      (noise(i * 0.37, 1, 2) - 0.5) * 60 +
      Math.sin(i * 12.9) * 14;
    const z =
      centre.z + (noise(i * 0.53, 3, 4) - 0.5) * 50 + Math.cos(i * 7.3) * 12;
    const near =
      Math.hypot(x - metres(incubator.x), z - metres(incubator.z)) < 3 ||
      (x > metres(area.x1) - 6 && Math.abs(z - metres(runMiddle)) < 3);
    matrix
      .makeScale(near ? 0 : 1, near ? 0 : 0.7 + (i % 5) * 0.12, near ? 0 : 1)
      .setPosition(x, 0, z);
    grass.setMatrixAt(i, matrix);
  }
  group.add(grass);
  const drum = incubatorDrum(kit);
  drum.group.position.set(metres(incubator.x), 0, metres(incubator.z));
  drum.group.rotation.y = Math.PI / 2;
  drum.group.scale.setScalar(incubatorScale);
  group.add(drum.group);
  const pad = new Vector3(
    metres(incubator.x),
    0.88 * incubatorScale,
    metres(incubator.z),
  );
  const tubeGlow = new Vector3(
    metres(incubator.x) + 0.1 * incubatorScale,
    0.7 * incubatorScale,
    metres(incubator.z) + 0.78 * incubatorScale,
  );
  return { dome: drum.dome, group, pad, sky, tubeGlow };
}
