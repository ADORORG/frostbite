import { Group, OctahedronGeometry } from "three";

import type { EffectName } from "../../audio.ts";
import type { PlayState } from "../../rules/types.ts";
import { lightMesh, solidLight } from "../fx/solid-light.ts";
import { glowing, painted } from "../palette.ts";
import { modelled } from "./modelled.ts";
import { plainStuff, relicStuffs } from "./relics.ts";
import type { Rooms } from "./rooms.ts";
import { block, cushion, drum, ring, table, turned } from "./shapes.ts";

// The west wing's furniture. The kitchen: a long counter with a stove (and pancakes once they are made) and a sink, the island with
// Zora's galaxy bowl, the oval table. The children's room: two beds and Kai's desk. Out front on the porch, Kai's workbench with his crystal tower (in pieces until it is built again, a level a step).
export interface Wing {
  readonly group: Group;
  // What has just been heard in it, once.
  sounds?(): readonly EffectName[];
  update(state: PlayState, time: number, dt: number): void;
}

export function woodFor(rooms: Rooms) {
  return (zone: keyof Rooms["tones"], colour: string) =>
    painted(rooms.tones[zone], { color: colour, stuff: "wood" });
}

export function buildWest(rooms: Rooms): Wing {
  const group = new Group();
  const t = rooms.tones;
  const wood = woodFor(rooms);
  const lacquer = (zone: keyof Rooms["tones"], color: string) =>
    painted(t[zone], { color, stuff: "lacquer" });
  const stone = painted(t.kitchen, { color: "#d8cfc2", stuff: "stone" });
  const brass = painted(t.kitchen, { color: "#d9973f", stuff: "brass" });
  // The long counter: deep teal lacquer under a slab of pale stone, a line of light beneath its lip, and its handles one bar of brass.
  group.add(
    block(lacquer("kitchen", "#0c4a4c"), [6.6, 0.84, 0.76], [-8.5, 0.45, 0.5]),
    block(stone, [6.76, 0.07, 0.9], [-8.5, 0.925, 0.52]),
    block(glowing("#ffc37a", 1.3), [6.3, 0.012, 0.02], [-8.5, 0.868, 0.905]),
    block(brass, [6.2, 0.022, 0.022], [-8.5, 0.72, 0.9]),
    block(brass, [6.2, 0.022, 0.022], [-8.5, 0.44, 0.9]),
    block(lacquer("kitchen", "#0b0c10"), [0.9, 0.02, 0.6], [-8, 0.968, 0.5]),
  );
  const flame = glowing("#ff6a2a", 0.2);
  const burner = ring(flame, 0.14, 0.02, [-8, 0.99, 0.5]);
  burner.rotation.x = Math.PI / 2;
  group.add(burner);
  const pancakes = new Group();
  pancakes.add(
    drum(painted(t.kitchen, { color: "#2a2a2e" }), 0.17, 0.04, [0, 0, 0]),
  );
  for (let stack = 0; stack < 3; stack += 1)
    pancakes.add(
      drum(glowing("#e8a64a", 0.25), 0.12, 0.025, [0, 0.03 + stack * 0.026, 0]),
    );
  pancakes.position.set(-8, 1.0, 0.5);
  group.add(pancakes);
  // The island: one piece of stone folded over figured wood, and three lights like drops of honey hung over it.
  group.add(
    block(wood("kitchen", "#9a5f34"), [2.42, 0.86, 0.86], [-7.7, 0.43, 3.5]),
    block(stone, [2.62, 0.07, 1.02], [-7.7, 0.92, 3.5]),
    block(stone, [0.07, 0.9, 1.0], [-6.42, 0.45, 3.5]),
    block(stone, [0.07, 0.9, 1.0], [-8.98, 0.45, 3.5]),
    drum(lacquer("kitchen", "#8f86d8"), 0.22, 0.14, [-7.7, 1.02, 3.6], 32),
  );
  for (const x of [-8.5, -7.7, -6.9])
    group.add(
      drum(brass, 0.006, 1.55, [x, 3.05, 3.5], 6),
      turned(
        glowing("#ffbf6e", 1.9),
        [
          [0, 0.24],
          [0.035, 0.2],
          [0.095, 0.08],
          [0.105, 0],
          [0.07, -0.07],
          [0, -0.095],
        ],
        [x, 2.1, 3.5],
      ),
    );
  const goo = drum(glowing("#7a4fd8", 0.8), 0.19, 0.02, [-7.7, 1.09, 3.6], 24);
  group.add(goo);
  // The table: an oval, as long and as wide as the rules keep clear for it, on one turned foot.
  const oval = turned(
    wood("kitchen", "#8a5230"),
    [
      [0, 0.75],
      [0.86, 0.755],
      [0.98, 0.775],
      [1, 0.79],
      [0.98, 0.805],
      [0, 0.81],
    ],
    [-5.1, 0, 5.6],
  );
  oval.scale.set(0.9, 1, 0.6);
  group.add(
    oval,
    turned(
      brass,
      [
        [0.3, 0],
        [0.29, 0.03],
        [0.12, 0.09],
        [0.05, 0.3],
        [0.06, 0.55],
        [0.2, 0.76],
      ],
      [-5.1, 0, 5.6],
    ),
  );
  // The beds: a low cradle of wood, a deep mattress, a quilt turned back, and pillows that look slept on.
  for (const [z, colour, turnedBack] of [
    [8.0, "#24346f", "#c98f35"],
    [13.1, "#a48bd6", "#f0e6fb"],
  ] as const) {
    const linen = (color: string) => painted(t.kids, { color, stuff: "linen" });
    group.add(
      block(wood("kids", "#8a5a34"), [2.1, 0.26, 1.26], [-10.8, 0.17, z]),
      block(wood("kids", "#8a5a34"), [0.12, 0.85, 1.26], [-11.8, 0.45, z]),
      cushion(linen("#efe8dc"), [1.98, 0.3, 1.16], [-10.8, 0.4, z], 0.3),
      cushion(linen(colour), [1.32, 0.2, 1.26], [-10.46, 0.52, z], 0.34),
      cushion(linen(turnedBack), [0.26, 0.2, 1.24], [-11.1, 0.545, z], 0.36),
      cushion(linen("#f7f1e6"), [0.36, 0.2, 0.62], [-11.48, 0.6, z], 0.55),
    );
  }
  group.add(
    table(
      wood("kids", "#a8733f"),
      painted(t.kids, { color: "#c98a3c", stuff: "brass" }),
      [2.2, 0.78, 0.76],
      [-4.9, 0, 13.4],
    ),
    // Pots of brushes and pencils, a pad, and whatever he is halfway through.
    drum(
      painted(t.kids, { color: "#c9452f", stuff: "lacquer" }),
      0.05,
      0.12,
      [-5.6, 0.84, 13.55],
      20,
    ),
    drum(
      painted(t.kids, { color: "#2f7fa6", stuff: "lacquer" }),
      0.045,
      0.1,
      [-5.45, 0.83, 13.6],
      20,
    ),
    block(
      painted(t.kids, { color: "#efe7d6" }),
      [0.42, 0.02, 0.3],
      [-4.95, 0.79, 13.3],
    ),
    block(
      painted(t.kids, { color: "#3a4a6a", stuff: "metal" }),
      [0.2, 0.09, 0.16],
      [-4.2, 0.83, 13.45],
    ),
  );
  // Five cut stones, each in its collar of gold wire, with a light in the heart of it that the maker wakes.
  const tower = new Group();
  const { crystal } = relicStuffs();
  const hearts = solidLight("#7fe3ff", "#c9a2ff");
  for (let level = 0; level < 5; level += 1) {
    const piece = modelled(`tier${String(level)}`, relicStuffs(), plainStuff());
    piece.add(
      lightMesh(
        new OctahedronGeometry(0.045 - level * 0.005, 0).scale(1, 1.4, 1),
        hearts,
      ),
    );
    tower.add(piece);
  }
  // Out on the porch (porch.ts): Kai's bench with his tower on it.
  group.add(
    table(
      wood("meadow", "#8a5a34"),
      painted(t.meadow, { color: "#b57a4c", stuff: "bronze" }),
      [1.4, 0.8, 0.52],
      [-2.8, 0, -2.55],
    ),
  );
  tower.position.set(-2.8, 0.82, -2.55);
  group.add(tower);
  return {
    group,
    update(state, time, dt) {
      pancakes.visible = state.pancakes;
      flame.emissiveIntensity = state.pancakes
        ? 1.5 + Math.sin(time * 9) * 0.3
        : 0.1;
      goo.rotation.y += dt * 1.5;
      // Kai's tower: in pieces on the boards until it is built again, a level for each step of the building, and glowing once whole;
      // its light goes into his hologram while he builds it over the tower, and glows softer under it once it is made.
      const building = state.moment?.kind === "build" ? state.moment.step : -1;
      const stacked = state.tower ? 5 : ([1, 3, 3, 4][building] ?? 0);
      const kaiHere = state.party.includes("kai") || state.lead === "kai";
      const crowned = state.made.includes("kai") ? 0.9 : 1.8;
      const wake =
        state.moment?.kind === "hologram"
          ? 0.4
          : state.tower
            ? crowned + Math.sin(time * 2) * 0.3
            : kaiHere
              ? 0.5
              : 0.15;
      crystal.emissiveIntensity = wake * 0.42;
      tower.children.forEach((piece, level) => {
        const up = level < stacked;
        // A stone not yet set lies on its side on the boards.
        piece.position.set(
          up ? 0 : Math.sin(level * 2.1) * 0.35,
          up ? 0.088 + level * 0.174 : 0.075,
          up ? 0 : 0.1 * Math.cos(level * 1.7),
        );
        piece.rotation.set(0, level * 0.5, up ? 0 : Math.PI / 2);
        const heart = piece.children[piece.children.length - 1];
        heart?.rotation.set(0, time * (1 + level * 0.2), 0);
      });
    },
  };
}
