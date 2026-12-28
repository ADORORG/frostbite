import {
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  type CanvasTexture,
} from "three";

import { roster } from "../../roster/index.ts";
import { pick } from "../../world/pick.ts";
import { courts, plaza } from "../../world/town-map.ts";
import { lettering, paintedTexture, type Ink } from "../canvas.ts";
import { metal } from "../clay.ts";

// Once the main event is made, the town is papered with it: a billboard on two poles beside every avenue as it leaves the plaza, and
// flyers on stands round every district's court, all of them the same poster (Genesis Mania, the main event, the player against the
// top contender, in their colours, and the tickets selling). Painted once for the pair and shown until the Road moves on.

const avenueAngles = courts.map((court) => Math.atan2(court.z, court.x));
const flyerAngles = [-107, -72, -40, -140, 160].map(
  (deg) => (deg * Math.PI) / 180,
);

function paint(
  ink: Ink,
  width: number,
  height: number,
  you: number,
  them: number,
): void {
  const left = pick(roster, you);
  const right = pick(roster, them);
  const [a] = left.look.colours;
  const [b] = right.look.colours;
  const sky = ink.createLinearGradient(0, 0, width, 0);
  sky.addColorStop(0, a);
  sky.addColorStop(0.5, "#1a0b2e");
  sky.addColorStop(1, b);
  ink.fillStyle = sky;
  ink.fillRect(0, 0, width, height);
  ink.fillStyle = "rgba(10, 4, 20, 0.55)";
  ink.fillRect(width * 0.04, height * 0.06, width * 0.92, height * 0.88);
  const size = Math.min(width / 12, height / 6);
  lettering(ink, "GENESIS MANIA", width / 2, height * 0.18, size, "#f2c74a");
  lettering(ink, "MAIN EVENT", width / 2, height * 0.34, size * 0.6, "#ffffff");
  lettering(ink, left.name, width / 2, height * 0.5, size * 0.8, a);
  lettering(ink, "vs", width / 2, height * 0.63, size * 0.55, "#ffffff");
  lettering(ink, right.name, width / 2, height * 0.76, size * 0.8, b);
  lettering(
    ink,
    "TICKETS ON SALE NOW",
    width / 2,
    height * 0.9,
    size * 0.45,
    "#7ff0e0",
  );
}

export interface Billboards {
  readonly group: Group;
  // Puts the posters up for the player against the top contender, or takes them down (null).
  show(fight: readonly [number, number] | null): void;
}

export function createBillboards(): Billboards {
  const group = new Group();
  const board = new MeshBasicMaterial({ color: "#ffffff" });
  const flyer = new MeshBasicMaterial({ color: "#ffffff" });
  const pole = metal("#3a3f4a");
  const wide = new PlaneGeometry(9, 4.5);
  const tall = new PlaneGeometry(1.3, 1.8);
  for (const angle of avenueAngles) {
    const along = plaza.edge + 1.6;
    const x = Math.cos(angle) * along - Math.sin(angle) * 8;
    const z = Math.sin(angle) * along + Math.cos(angle) * 8;
    const face = new Mesh(wide, board);
    face.position.set(x, 7, z);
    group.add(face);
    for (const side of [-3.4, 3.4]) {
      const post = new Mesh(new CylinderGeometry(0.14, 0.14, 5, 8), pole);
      post.position.set(x + side, 2.5, z - 0.1);
      group.add(post);
    }
  }
  for (const court of courts)
    for (const angle of flyerAngles) {
      const x = court.x + Math.cos(angle) * 13;
      const z = court.z + Math.sin(angle) * 13;
      const sheet = new Mesh(tall, flyer);
      sheet.position.set(x, 1.6, z);
      sheet.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));
      const stand = new Mesh(new CylinderGeometry(0.05, 0.05, 0.8, 6), pole);
      stand.position.set(x, 0.4, z);
      group.add(sheet, stand);
    }
  group.visible = false;
  let pair = "";
  let textures: CanvasTexture[] = [];
  return {
    group,
    show(fight) {
      group.visible = fight !== null;
      if (fight === null) return;
      const [you, them] = fight;
      const key = `${String(you)}-${String(them)}`;
      if (key === pair) return;
      pair = key;
      for (const texture of textures) texture.dispose();
      const wideMap = paintedTexture(512, 256, (ink, w, h) => {
        paint(ink, w, h, you, them);
      });
      const tallMap = paintedTexture(256, 352, (ink, w, h) => {
        paint(ink, w, h, you, them);
      });
      textures = [wideMap, tallMap].filter((map) => map !== null);
      board.map = wideMap;
      flyer.map = tallMap;
      board.needsUpdate = true;
      flyer.needsUpdate = true;
    },
  };
}
