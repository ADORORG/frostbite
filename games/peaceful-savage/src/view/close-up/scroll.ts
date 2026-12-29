import { CylinderGeometry, Group, Mesh, PlaneGeometry } from "three";

import { smooth } from "../body/profile.ts";
import { drawWords, type Room } from "../book/lettering.ts";
import { paper } from "../book/paper.ts";
import { modelled } from "../world/modelled.ts";
import { plainStuff, relicStuffs } from "../world/relics.ts";

// A clue the ancestors left: a scroll that unrolls between its two rods as it is held up, its words catching light one after another as
// the eye comes to them.
const tall = 0.62;
const room: Room = { from: 0.08, margin: 0.09, to: tall - 0.08 };
// Words a second, once it is open.
const pace = 3.1;
const before = 0.9;

export function buildScroll(words: string): {
  readonly group: Group;
  update(since: number): void;
} {
  const group = new Group();
  const sheet = paper("scroll", "#e2c88e");
  const parchment = new Mesh(new PlaneGeometry(1, 1), sheet.material);
  const rods = [1, -1].map((side) => {
    const rod = new Group();
    const roll = new Mesh(
      new CylinderGeometry(0.04, 0.04, 1.005, 24).rotateZ(Math.PI / 2),
      paper("scroll", "#c9a86c").material,
    );
    const ends = modelled("scroll", relicStuffs(), plainStuff());
    for (const part of ends.children)
      part.visible = part.name === "wood" || part.name === "brass";
    ends.scale.set((1 / 0.26) * 0.98, 2.3, 2.3);
    rod.add(roll, ends);
    rod.position.set(0, side * (tall / 2 + 0.03), 0.012);
    group.add(rod);
    return rod;
  });
  group.add(parchment);
  let count = -1;
  return {
    group,
    update(since) {
      if (count < 0) {
        const made = drawWords(words, tall, room, () => undefined);
        count = made?.count ?? 0;
        sheet.write(made?.texture ?? null);
      }
      const open = smooth(0.15, 1.1, since);
      const high = tall * Math.max(0.02, open);
      parchment.scale.set(1, high, 1);
      rods.forEach((rod, k) => {
        const side = k === 0 ? 1 : -1;
        rod.position.y = side * (high / 2 + 0.03);
        rod.rotation.x = -side * open * 6;
      });
      sheet.read(Math.min(count + 9, Math.max(0, (since - before) * pace)));
    },
  };
}
