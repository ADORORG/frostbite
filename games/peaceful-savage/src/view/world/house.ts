import {
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  TorusGeometry,
  Vector3,
} from "three";

import { zoneAt } from "../../rules/geometry.ts";
import { shell } from "../../rules/layout.ts";
import { taperedTube } from "../body/tube.ts";
import { glowing, painted, starMap } from "../palette.ts";
import { buildGreatWindow } from "./house-end.ts";
import { fuse } from "./fuse.ts";
import { buildFront, oval } from "./house-front.ts";
import { buildSliders, glazedWall } from "./house-glass.ts";
import { buildOutside } from "./house-outside.ts";
import { doorways, floors } from "./house-plan.ts";
import { buildShell } from "./house-shell.ts";
import { buildSkin } from "./house-skin.ts";
import { buildPorch } from "./porch.ts";
import { metres, type Rooms } from "./rooms.ts";
import { archway, prism, roundPlan } from "./shapes.ts";

// The Savage house, a home of the future with no right angle in it: the rules' walls stood up three and a half metres in warm plaster,
// every end of a wall rolled round; the corners of every room swept into a curve; a soft vault over every room and a barrel vault
// over the hall, with gold ribs; a tall oval arch over every doorway. Outside (house-outside.ts): the long wave of the roof in purple
// scales, its cream lip, the glowing windows and the round-topped front door. Only the walls and furniture of the plan block a body; the curves
// here take a hand's breadth off a corner at most.
export const wallHeight = 3.5;

// How far a room's corner is swept round, and how high its vault rises in the middle.
export const sweep = 0.75;
const rise = 0.8;

export interface House {
  readonly group: Group;
  // Where the lead is (metres), for the sliding panes.
  update(x: number, z: number, dt: number): void;
}

export function buildHouse(rooms: Rooms, amount = 1): House {
  const group = new Group();
  group.name = "house";
  const plaster = Object.fromEntries(
    (["hall", "kitchen", "kids", "office", "parents", "meadow"] as const).map(
      (zone) => [
        zone,
        painted(rooms.tones[zone], {
          color: "#cbb394",
          side: DoubleSide,
          stuff: "plaster",
        }),
      ],
    ),
  );
  const line = glowing("#ffb75e", 0.9);
  const rib = painted(rooms.tones.hall, { color: "#c98a3c", stuff: "brass" });
  floors.forEach((floor) => {
    const wide = floor.x1 - floor.x0;
    const deep = floor.z1 - floor.z0;
    const middle = [(floor.x0 + floor.x1) / 2, (floor.z0 + floor.z1) / 2];
    const mesh = new Mesh(
      new PlaneGeometry(wide, deep),
      painted(rooms.tones[floor.zone], {
        color: floor.colour,
        stuff: floor.stuff,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(middle[0] ?? 0, 0.001, middle[1] ?? 0);
    mesh.receiveShadow = true;
    group.add(mesh);
    // Each corner of the room swept round, floor to ceiling.
    for (const [sx, sz] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const) {
      const cx = (sx > 0 ? floor.x1 : floor.x0) - sx * 0.09;
      const cz = (sz > 0 ? floor.z1 : floor.z0) - sz * 0.09;
      const outline: [number, number][] = [
        [cx, cz],
        ...Array.from({ length: 9 }, (_, step): [number, number] => {
          const angle = (step / 8) * (Math.PI / 2);
          return [
            cx - sx * sweep * (1 - Math.sin(angle)),
            cz - sz * sweep * (1 - Math.cos(angle)),
          ];
        }),
      ];
      const corner = new Mesh(prism(outline, wallHeight), plaster[floor.zone]);
      corner.receiveShadow = true;
      group.add(corner);
    }
    if (floor.zone === "hall" || floor.zone === "office") return;
    // The room's vault: a soft dome that meets every wall, highest in the middle.
    const vault = new PlaneGeometry(wide, deep, 20, 20);
    const position = vault.getAttribute("position");
    for (let at = 0; at < position.count; at += 1) {
      const u = Math.cos((position.getX(at) / wide) * Math.PI);
      const v = Math.cos((position.getY(at) / deep) * Math.PI);
      // The kitchen's sweeps up on toward its great window.
      const toWindow =
        floor.zone === "kitchen"
          ? 1.15 *
            Math.max(0, (deep / 2 - position.getY(at)) / deep - 0.45) ** 1.4
          : 0;
      position.setZ(
        at,
        -rise * Math.max(0, u) ** 0.7 * Math.max(0, v) ** 0.7 - toWindow * 2.2,
      );
    }
    vault.computeVertexNormals();
    const ceiling = new Mesh(
      vault,
      painted(rooms.tones[floor.zone], {
        color: "#efe0c6",
        emissive: "#5a4030",
        emissiveIntensity: 0.35,
        side: DoubleSide,
        stuff: "plaster",
      }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(middle[0] ?? 0, wallHeight, middle[1] ?? 0);
    group.add(ceiling);
  });
  // The walls of the house (not the meadow's hedges, which the meadow draws), each end rolled round, and a line of gold round each at
  // the top and at hand height: the house's own line-work.
  for (const wall of shell) {
    // The front of the house is one wall of its own (house-front.ts).
    if (wall.z1 <= 100) continue;
    const [x0, z0, x1, z1] = [wall.x0, wall.z0, wall.x1, wall.z1].map(metres);
    const zone = zoneAt({
      x: (wall.x0 + wall.x1) / 2,
      z: Math.max(1, (wall.z0 + wall.z1) / 2),
    });
    const outline = roundPlan(x0 ?? 0, z0 ?? 0, x1 ?? 0, z1 ?? 0, 0.1);
    // An outer wall with windows is built with them cut through it and glazed; any other, plain.
    const glazed = glazedWall(wall, wallHeight, plaster[zone], rib);
    if (glazed === null) {
      const mesh = new Mesh(prism(outline, wallHeight), plaster[zone]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    } else group.add(glazed);
    if (glazed !== null) continue;
    // The line stands a little proud of the wall's faces indoors only, and stops short of its ends, where a doorway's arch begins.
    const along = wall.x1 - wall.x0 > wall.z1 - wall.z0 ? "x" : "z";
    const proud = (outside: boolean, end: boolean): number =>
      outside ? -0.05 : end ? -0.075 : 0.015;
    const band = roundPlan(
      (x0 ?? 0) - proud(wall.x0 < -12_000, along === "x"),
      (z0 ?? 0) - proud(wall.z0 < 0, along === "z"),
      (x1 ?? 0) + proud(wall.x1 > 12_000, along === "x"),
      (z1 ?? 0) + proud(wall.z1 > 14_000, along === "z"),
      0.08,
    );
    for (const height of [wallHeight - 0.18, 1.0]) {
      // Under the ceiling it is a line of light; at the height of a hand, a rail of brass with only a thread of light let into it.
      const rail = height < 2;
      const strip = new Mesh(prism(band, rail ? 0.005 : 0.035), line);
      strip.position.y = height + (rail ? 0.013 : 0);
      group.add(strip);
      for (const up of rail ? [0, 0.018] : []) {
        const brass = new Mesh(prism(band, 0.013), rib);
        brass.position.y = height + up;
        group.add(brass);
      }
    }
  }
  // Over every doorway, the wall comes down in a tall oval arch, edged in gold on both faces.
  for (const door of doorways) {
    const opening = archway(door.from, door.to, door.top);
    const shape = new Shape();
    shape.moveTo(door.from - 0.06, 0);
    for (const [across, up] of opening) shape.lineTo(across, up);
    shape.lineTo(door.to + 0.06, 0);
    shape.lineTo(door.to + 0.06, wallHeight);
    shape.lineTo(door.from - 0.06, wallHeight);
    const geometry = new ExtrudeGeometry(shape, {
      bevelEnabled: false,
      depth: 0.2,
    }).translate(0, 0, -0.1);
    const lintel = new Mesh(geometry, plaster.hall);
    const edge = opening.map(([across, up]) => new Vector3(across, up, 0));
    const trims = [0.11, -0.11].map((off) => {
      const trim = new Mesh(
        taperedTube(edge, { radius: () => 0.04, sides: 6 }),
        rib,
      );
      trim.position.z = off;
      return trim;
    });
    const arch = new Group();
    arch.add(lintel, ...trims);
    if (door.along === "z") {
      arch.rotation.y = -Math.PI / 2;
      arch.position.x = door.at;
    } else arch.position.z = door.at;
    group.add(arch);
  }
  // The hall's barrel vault, its inside painted as a night sky with glowing stars, and gold ribs every two metres.
  const vault = new Mesh(
    new CylinderGeometry(3, 3, 14, 32, 1, true, -Math.PI / 2, Math.PI),
    painted(rooms.tones.hall, {
      color: "#1c2257",
      emissive: "#fff3d6",
      emissiveIntensity: 1.4,
      emissiveMap: starMap(71),
      side: DoubleSide,
    }),
  );
  vault.rotation.x = -Math.PI / 2;
  // A low vault, half as high as it is wide, under the dip of the roof.
  vault.scale.z = 0.5;
  vault.position.set(0, wallHeight - 0.3, 7);
  group.add(vault);
  for (let z = 1; z < 14; z += 2) {
    const ring = new Mesh(new TorusGeometry(2.98, 0.05, 6, 40, Math.PI), rib);
    ring.scale.y = 0.5;
    ring.position.set(0, wallHeight - 0.3, z);
    group.add(ring);
  }
  // The vault is closed at both ends, over the front door and over the window at the back, so nobody in the hall sees up under the roof.
  for (const z of [0.06, 13.94]) {
    const end = new Shape();
    end.moveTo(-3, wallHeight - 0.4);
    end.absellipse(0, wallHeight - 0.3, 3, 1.5, Math.PI, 0, true, 0);
    end.lineTo(3, wallHeight - 0.4);
    const wall = new Mesh(new ShapeGeometry(end, 32), plaster.hall);
    wall.position.z = z;
    group.add(wall);
  }
  // Between the kitchen's rising vault and the walls at its ends.
  for (const x of [-3.02, -11.98]) {
    const fin = new Shape();
    fin.moveTo(0, 3.35);
    fin.lineTo(4.2, 3.35);
    fin.lineTo(4.2, 3.6);
    fin.lineTo(0, 5.4);
    group.add(
      new Mesh(
        new ShapeGeometry(fin).rotateY(-Math.PI / 2).translate(x, 0, 0),
        plaster.kitchen,
      ),
    );
  }
  // And over the front wall, up to the ceiling, either side of the great window's top.
  const over = new Shape();
  const low = Math.asin((wallHeight - 0.15 - oval.up) / oval.high);
  over.moveTo(-12, wallHeight - 0.15);
  for (let step = 0; step <= 24; step += 1) {
    const angle = Math.PI - low - (step / 24) * (Math.PI - low * 2);
    over.lineTo(
      oval.at + Math.cos(angle) * oval.wide,
      oval.up + Math.sin(angle) * oval.high,
    );
  }
  over.lineTo(-3, wallHeight - 0.15);
  over.lineTo(-3, wallHeight + 1.15);
  over.lineTo(-12, wallHeight + 1.15);
  const brow = new Mesh(new ShapeGeometry(over), plaster.kitchen);
  brow.position.z = 0.09;
  group.add(
    brow,
    buildShell(rooms),
    buildSkin(rooms),
    buildFront(rooms),
    buildPorch(rooms, amount),
    buildOutside(rooms),
    buildGreatWindow(rooms, rib),
  );
  // All of it stands still but what slides, which comes after.
  fuse(group);
  const sliders = buildSliders(rooms, rib);
  group.add(sliders.group);
  sliders.update(0, 0, 1);
  return { group, update: sliders.update };
}
