import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshToonMaterial,
  RepeatWrapping,
  type BufferGeometry,
} from "three";

import { doorAt, ladderAt, mainRing } from "../../rules/arena.ts";
import { paintedTexture } from "../canvas.ts";
import { metal } from "../clay.ts";
import { mm, ringCentres, ropeRadius } from "./layout.ts";
import { merged } from "./rings.ts";

// What a stipulation brings into the main ring: a steel ladder standing where the rules put it, with the prize hanging over it; or a
// round cage of chain-link round the whole ring with its door on the entrance side.

export interface Props {
  readonly group: Group;
  // Which stipulation's things to show: 2 a ladder, 3 a cage (as the rules number them), anything else nothing.
  set(stip: number): void;
}

function ladder(): Group {
  const group = new Group();
  const parts: BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const rail = new BoxGeometry(0.07, 2.9, 0.07);
    rail.translate(side * 0.3, 1.45, 0);
    parts.push(rail);
  }
  for (let rung = 0; rung < 9; rung += 1) {
    const step = new CylinderGeometry(0.025, 0.025, 0.6, 8);
    step.rotateZ(Math.PI / 2);
    step.translate(0, 0.3 + rung * 0.3, 0);
    parts.push(step);
  }
  group.add(merged(parts, metal("#c8ccd4")));
  const prize = new Mesh(new BoxGeometry(0.5, 0.36, 0.14), metal("#f2c74a"));
  prize.position.y = 3.4;
  group.add(prize);
  group.position.set(ladderAt[0] * mm, 0, ladderAt[1] * mm);
  return group;
}

function cage(): Group {
  const group = new Group();
  const texture = paintedTexture(128, 128, (ink, width, height) => {
    ink.clearRect(0, 0, width, height);
    ink.strokeStyle = "#c8ccd4";
    ink.lineWidth = 6;
    for (let at = -height; at < width + height; at += 32) {
      ink.beginPath();
      ink.moveTo(at, 0);
      ink.lineTo(at + height, height);
      ink.moveTo(at + height, 0);
      ink.lineTo(at, height);
      ink.stroke();
    }
  });
  if (texture !== null) {
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.repeat.set(16, 5);
  }
  const mesh = new MeshToonMaterial({
    alphaTest: 0.4,
    color: "#ffffff",
    map: texture,
    side: DoubleSide,
    transparent: true,
  });
  const radius = ropeRadius + 0.3;
  const door = 0.24;
  const wall = new Mesh(
    new CylinderGeometry(
      radius,
      radius,
      4.4,
      48,
      1,
      true,
      Math.PI + door,
      Math.PI * 2 - door * 2,
    ),
    mesh,
  );
  wall.position.y = 2.1;
  group.add(wall);
  const gate = new Mesh(new BoxGeometry(1.3, 2.2, 0.02), mesh);
  gate.position.set(
    doorAt[0] * mm,
    3.2,
    doorAt[1] * mm - (ringCentres[mainRing]?.[1] ?? 0) - 0.3,
  );
  group.add(gate);
  const [cx, cz] = ringCentres[mainRing] ?? [0, 0];
  group.position.set(cx, 0, cz);
  return group;
}

export function createProps(): Props {
  const group = new Group();
  const stood = ladder();
  const walls = cage();
  group.add(stood, walls);
  stood.visible = false;
  walls.visible = false;
  return {
    group,
    set(stip) {
      stood.visible = stip === 2;
      walls.visible = stip === 3;
    },
  };
}
