import {
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  RepeatWrapping,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { doorsOpen, trainAt } from "../../world/metro.ts";
import { rooms } from "../../world/street.ts";
import { paintedTexture } from "../canvas.ts";
import { clay, glow, metal, ownClay } from "../clay.ts";
import type { Tape } from "../vhs.ts";
import { neonSign } from "./architecture.ts";
import { createCarriage } from "./carriage.ts";

// The Underground, under the Undercity: a metro station open to the camera like a diorama. The platform's yellow edge, the rails in
// the dark below it, and beyond them a wall of cream tiles with the station's sign and a screen playing TAPE-369; pillars banded in
// neon along the edge, light tubes hung overhead, benches, and the stairs back up glowing at the near end. A sleek train pulls in,
// waits with its windows lit and its doors open, and slides away, every twelve seconds; riding it, the inside of its carriage
// (`carriage.ts`).

const tiles = (): MeshBasicMaterial["map"] => {
  const texture = paintedTexture(64, 64, (ink, width, height) => {
    ink.fillStyle = "#e8e0cc";
    ink.fillRect(0, 0, width, height);
    ink.fillStyle = "#b8ad96";
    for (let at = 0; at < width; at += 32) {
      ink.fillRect(at, 0, 2, height);
      ink.fillRect(0, at, width, 2);
    }
  });
  if (texture === null) return null;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(20, 5);
  return texture;
};

export function createUnderground(tapes: readonly Tape[]): {
  readonly group: Group;
  // The station at `time`, or the inside of the train on a ride (`ride` 0 to 1; below 0 when not riding).
  update(time: number, ride?: number): void;
} {
  const outer = new Group();
  const group = new Group();
  const carriage = createCarriage();
  outer.add(group, carriage.group);
  const { maxX, maxZ, minX, minZ } = rooms.under;
  const width = maxX - minX + 8;
  const floor = new Mesh(
    new PlaneGeometry(width, maxZ - minZ + 2),
    clay("#4a4650", { prints: 0.1 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = (maxZ + minZ) / 2;
  floor.receiveShadow = true;
  const edge = new Mesh(new PlaneGeometry(width, 0.35), glow("#f2c74a", 1));
  edge.rotation.x = -Math.PI / 2;
  edge.position.set(0, 0.01, minZ - 0.8);
  const pit = new Mesh(
    new PlaneGeometry(width, 5),
    clay("#1a1820", { prints: 0.05 }),
  );
  pit.rotation.x = -Math.PI / 2;
  pit.position.set(0, -1.1, minZ - 3.5);
  group.add(floor, edge, pit);
  for (const side of [-0.7, 0.7]) {
    const rail = new Mesh(
      new CapsuleGeometry(0.05, width, 2, 6),
      metal("#9aa0aa"),
    );
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, -1, minZ - 3.4 + side);
    group.add(rail);
  }
  const wallPaint = ownClay("#e8e0cc", { prints: 0.08 });
  wallPaint.map = tiles();
  const wall = new Mesh(new PlaneGeometry(width, 8), wallPaint);
  wall.position.set(0, 2.9, minZ - 6);
  const screen = new Mesh(
    new PlaneGeometry(4.2, 2.4),
    new MeshBasicMaterial({
      color: "#ffffff",
      fog: false,
      map: tapes[1]?.texture ?? null,
    }),
  );
  screen.position.set(-6, 3.6, minZ - 5.9);
  const sign = neonSign("METRO · ALL DISTRICTS", "#3fb4e8", 7);
  sign.position.set(4, 4.4, minZ - 5.9);
  const stairs = new Mesh(new PlaneGeometry(3, 0.25), glow("#7ff0e0", 1.6));
  stairs.position.set(0, 0.02, maxZ - 0.2);
  stairs.rotation.x = -Math.PI / 2;
  group.add(wall, screen, sign, stairs);
  for (const x of [-9.5, -5, 5, 9.5]) {
    const pillar = new Mesh(
      new CylinderGeometry(0.32, 0.32, 5.6, 16),
      clay("#d9d0bc"),
    );
    pillar.position.set(x, 2.8, minZ - 0.3);
    const band = new Mesh(
      new CylinderGeometry(0.34, 0.34, 0.14, 16),
      glow(Math.abs(x) > 7 ? "#3fb4e8" : "#ff7ab0", 1.6),
    );
    band.position.set(x, 2.4, minZ - 0.3);
    group.add(pillar, band);
  }
  for (const x of [-6.5, 0, 6.5]) {
    const tube = new Mesh(
      new CapsuleGeometry(0.08, 3.2, 2, 8),
      glow("#fff4d8", 2),
    );
    tube.rotation.z = Math.PI / 2;
    tube.position.set(x, 5.4, minZ + 1);
    group.add(tube);
  }
  for (const x of [-7, 7]) {
    const bench = new Mesh(
      new RoundedBoxGeometry(2.4, 0.35, 0.7, 2, 0.12),
      clay("#6a4a30"),
    );
    bench.position.set(x, 0.45, 2.2);
    group.add(bench);
  }
  // The train: a long rounded body with a band of lit windows, on the rails beyond the edge.
  const train = new Group();
  const body = new Mesh(new CapsuleGeometry(1.4, 22, 8, 16), metal("#c8ccd4"));
  body.rotation.z = Math.PI / 2;
  const windows = new Mesh(
    new CapsuleGeometry(0.55, 20, 4, 12),
    glow("#ffe2a8", 1.2),
  );
  windows.rotation.z = Math.PI / 2;
  windows.position.set(0, 0.4, 1.05);
  windows.scale.set(1, 1, 0.3);
  const stripe = new Mesh(
    new CapsuleGeometry(0.2, 22, 4, 8),
    glow("#3fb4e8", 1.4),
  );
  stripe.rotation.z = Math.PI / 2;
  stripe.position.set(0, -0.6, 1.2);
  // The doors on the platform side: two panels that slide apart while the train waits.
  const doors = [-1, 1].map((side) => {
    const panel = new Mesh(
      new RoundedBoxGeometry(0.7, 1.9, 0.06, 2, 0.03),
      glow("#3fb4e8", 0.5),
    );
    panel.position.set(side * 0.35, 0.05, 1.42);
    train.add(panel);
    return { panel, side };
  });
  train.add(body, windows, stripe);
  train.position.set(0, 0.3, minZ - 3.4);
  group.add(train);
  return {
    group: outer,
    update(time, ride = -1) {
      group.visible = ride < 0;
      carriage.group.visible = ride >= 0;
      if (ride >= 0) return carriage.update(ride, time);
      // Twelve seconds round (`world/metro.ts`): in, waiting at the platform with its doors open, then away.
      const phase = trainAt(time);
      const easeIn = Math.max(0, 3 - phase) ** 2;
      train.position.x =
        phase < 3 ? easeIn * 7 : phase < 8 ? 0 : -((phase - 8) ** 2) * 4;
      const open = doorsOpen(time)
        ? Math.min(1, (phase - 3.4) * 3, (7.6 - phase) * 3)
        : 0;
      for (const { panel, side } of doors)
        panel.position.x = side * (0.35 + open * 0.62);
    },
  };
}
