import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  TorusGeometry,
} from "three";

import {
  fireRunWall,
  portcullis,
  rooms,
  shrineGate,
  traps,
} from "../../rules/level.ts";
import { type Kit, solid } from "./kit.ts";
import { buildSeal, type Seal } from "../core/seal.ts";

// What opens and what fires: the laser runes on the Rune Gallery's north wall with their beams, the iron portcullis of the crypt's
// sanctum, the shrine gate (a stone slab with a glowing ring that sinks into the floor), and the wall between the shrine and the Fire Run
// that falls when the Heart Egg is taken.
export interface Gates {
  readonly group: Group;
  // Each laser rune's plate (its glow follows the charge) and its beam (shown while it fires).
  readonly plates: readonly Mesh[];
  readonly beams: readonly Mesh[];
  readonly portcullis: Group;
  readonly shrineGate: Group;
  readonly seal: Seal;
  readonly fireRunWall: Group;
}

const metres = (mm: number): number => mm / 1000;
// The beams cross the gallery at the height of the dragon's chest.
export const beamHeight = 0.62;

export function buildGates(kit: Kit): Gates {
  const group = new Group();
  group.name = "gates";
  const gallery = rooms.gallery;
  const plates: Mesh[] = [];
  const beams: Mesh[] = [];
  const beamLength = metres(gallery.z1 - gallery.z0) - 0.25;
  for (const x of traps) {
    const housing = solid(
      [new BoxGeometry(0.8, 0.8, 0.14).translate(0, 0, 0.07)],
      kit.darkStone,
      false,
    );
    housing.position.set(metres(x), beamHeight, metres(gallery.z0));
    const plate = new Mesh(
      new CylinderGeometry(0.26, 0.26, 0.05, 6).rotateX(Math.PI / 2),
      kit.redRune.clone(),
    );
    plate.position.set(metres(x), beamHeight, metres(gallery.z0) + 0.16);
    const ring = solid(
      [new TorusGeometry(0.3, 0.03, 6, 6).translate(0, 0, 0.15)],
      kit.iron,
      false,
    );
    ring.position.copy(housing.position);
    const beam = new Mesh(
      new CylinderGeometry(0.035, 0.035, beamLength, 6).rotateX(Math.PI / 2),
      new MeshStandardMaterial({
        color: "#ff3020",
        emissive: "#ff1a10",
        emissiveIntensity: 6,
      }),
    );
    beam.position.set(
      metres(x),
      beamHeight,
      metres(gallery.z0) + 0.12 + beamLength / 2,
    );
    beam.visible = false;
    group.add(housing, plate, ring, beam);
    plates.push(plate);
    beams.push(beam);
  }
  // The portcullis: iron bars across the sanctum's door.
  const bars = new Group();
  const width = metres(portcullis.z1 - portcullis.z0);
  const height = 4.4;
  const pieces = [];
  for (let z = 0.15; z < width; z += 0.32)
    pieces.push(
      new CylinderGeometry(0.04, 0.04, height, 6).translate(
        0,
        height / 2,
        z - width / 2,
      ),
    );
  for (let y = 0.4; y < height; y += 0.7)
    pieces.push(new BoxGeometry(0.06, 0.07, width).translate(0, y, 0));
  bars.add(solid(pieces, kit.iron));
  bars.position.set(
    metres((portcullis.x0 + portcullis.x1) / 2),
    0,
    metres((portcullis.z0 + portcullis.z1) / 2),
  );
  group.add(bars);
  // The shrine gate: a carved slab bearing the shrine's seal on its face (a ring of runes on its back), which sinks into the floor once
  // the seal burns open.
  const gate = new Group();
  const gateWidth = metres(shrineGate.x1 - shrineGate.x0);
  gate.add(
    solid(
      [new BoxGeometry(gateWidth, 4.2, 0.5).translate(0, 2.1, 0)],
      kit.darkStone,
    ),
  );
  const seal = buildSeal(kit);
  seal.group.position.set(0, 2.1, 0.3);
  const back = new Mesh(new TorusGeometry(1.05, 0.07, 6, 40), kit.rune.clone());
  back.position.set(0, 2.1, -0.27);
  gate.add(seal.group, back);
  gate.position.set(
    metres((shrineGate.x0 + shrineGate.x1) / 2),
    0,
    metres((shrineGate.z0 + shrineGate.z1) / 2),
  );
  group.add(gate);
  // The wall onto the Fire Run: rough blocks, cracked through.
  const wall = new Group();
  const blocks = [];
  const across = metres(fireRunWall.z1 - fireRunWall.z0);
  for (let row = 0; row < 6; row += 1)
    for (let column = 0; column < 4; column += 1)
      blocks.push(
        new BoxGeometry(0.9, 0.7, across / 4 - 0.04).translate(
          ((row + column) % 2) * 0.1,
          0.35 + row * 0.72,
          -across / 2 + (column + 0.5) * (across / 4),
        ),
      );
  wall.add(solid(blocks, kit.stone));
  wall.position.set(
    metres((fireRunWall.x0 + fireRunWall.x1) / 2),
    0,
    metres((fireRunWall.z0 + fireRunWall.z1) / 2),
  );
  group.add(wall);
  return {
    beams,
    fireRunWall: wall,
    group,
    plates,
    portcullis: bars,
    seal,
    shrineGate: gate,
  };
}
