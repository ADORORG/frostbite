import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
} from "three";

import { roster, type Wrestler } from "../../roster/index.ts";
import { parseLook } from "../../roster/looks.ts";
import { lettering, paintedTexture } from "../canvas.ts";
import { clay, glow, metal } from "../clay.ts";
import { deck } from "./layout.ts";

// The announcers' pit, sunk in the open middle of the three rings: a round desk with monitors, headsets and a WW3 LIVE sign, and the
// two voices of the night behind it, who talk with their hands, lean in on the big moments and leap to their feet for a finisher.

// The announcers as people to draw: a look line each (the rules have no part for them).
const looksOf = [
  "gus human m #8d5a3b short #1a1a1a headset suit pants none stache #2a1f3a #f2c74a #efe3c8 ★ march 120 40",
  "lisa human f #e0b590 bob #7a3a1a headset suit pants none clean #3a1f5a #7ff0e0 #efe3c8 ◆ march 120 40",
];

export const announcers: readonly Wrestler[] = looksOf.map((line, at) => {
  const base = roster[0];
  if (base === undefined) throw new RangeError("The roster is empty.");
  const { look, theme } = parseLook(line);
  return {
    ...base,
    look,
    name: at === 0 ? "Gas Money Gus" : "Ledger Lisa",
    nick: "",
    theme,
  };
});

// Where each sits, facing the hard camera across the desk.
export const seats: readonly (readonly [number, number])[] = [
  [-0.45, -0.35],
  [0.45, -0.35],
];

export function createPit(): Group {
  const group = new Group();
  group.position.y = -deck;
  const desk = new Mesh(
    new CylinderGeometry(
      1.05,
      1.1,
      0.8,
      28,
      1,
      false,
      -Math.PI * 0.42,
      Math.PI * 0.84,
    ),
    clay("#1f0f33", { prints: 0.04 }),
  );
  desk.position.y = 0.4;
  desk.castShadow = true;
  group.add(desk);
  const top = new Mesh(
    new CylinderGeometry(
      1.12,
      1.12,
      0.05,
      28,
      1,
      false,
      -Math.PI * 0.42,
      Math.PI * 0.84,
    ),
    metal("#f2c74a"),
  );
  top.position.y = 0.82;
  group.add(top);
  const sign = paintedTexture(256, 64, (ink, width, height) => {
    ink.fillStyle = "#1a0a2a";
    ink.fillRect(0, 0, width, height);
    lettering(ink, "WW3 LIVE", width / 2, height / 2, 40, "#ff4b6e");
  });
  const plate = new Mesh(
    new BoxGeometry(0.9, 0.22, 0.02),
    new MeshBasicMaterial({ fog: false, map: sign }),
  );
  plate.position.set(0, 0.52, 1.1);
  group.add(plate);
  for (const [x] of seats) {
    const monitor = new Mesh(
      new BoxGeometry(0.42, 0.28, 0.04),
      glow("#7ff0e0", 1.2),
    );
    monitor.position.set(x, 1.0, 0.4);
    monitor.rotation.x = -0.25;
    group.add(monitor);
    const stool = new Mesh(
      new CylinderGeometry(0.22, 0.22, 0.5, 12),
      metal("#3a3f4a"),
    );
    stool.position.set(x, 0.25, -0.4);
    group.add(stool);
    const mic = new Mesh(new SphereGeometry(0.05, 8, 6), metal("#18181c"));
    mic.position.set(x + 0.12, 0.95, 0.25);
    group.add(mic);
  }
  return group;
}
