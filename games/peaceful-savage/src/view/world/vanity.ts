import { type Material, Mesh, Vector3 } from "three";

import { things } from "../../rules/things.ts";
import { clock } from "../matter.ts";
import { glowing, painted } from "../palette.ts";
import { modelled } from "./modelled.ts";
import type { Builder } from "./props-make.ts";

// Mama's vanity (art/things/vanity.py): a ribbon of mother of pearl that lies along the floor, turns up and over into a top laid with
// mahogany, and winds in round a drawer like a nautilus, with a velvet seat tucked into the turn. A second ribbon holds the round glass.
// Tidying it stands the bottles in a row, slides the drawer out and home, and brings up its lights.
const { x, z } = things.find(({ id }) => id === "vanity") ?? { x: 0, z: 0 };

// The round glass, as the model has it (a hand's breadth off the wall, facing into the room): the world it shows is drawn by glass.ts,
// for whoever stands this near (in millimetres).
const wall = { off: 3.325, turn: Math.PI / 2 } as const;
export const moon = {
  at: new Vector3(wall.off - 0.1465, 1.27, z / 1_000 + 0.03),
  half: 0.33,
  reach: 2_600,
  stand: { x, z },
  turn: wall.turn,
} as const;

// Where each bottle was left (across, out, and how it is turned), and where it belongs.
const top = 0.783;
const bottles = [
  { left: [-0.115, 0.075, 0.9], tidy: [-0.17, -0.05, 0] },
  { left: [-0.02, 0.02, -0.7], tidy: [-0.09, -0.035, 0] },
  { left: [0.045, -0.085, 1.6], tidy: [-0.018, -0.05, 0] },
] as const;

// The light that beckons to it only brushes it, so velvet stays velvet and wood wood.
const soft = { beckons: 0.22, key: "vanity" } as const;

export const vanity: Builder = ({ tone }) => {
  const gold = painted(
    tone,
    { color: "#ffffff", stuff: "brass", vertexColors: true },
    soft,
  );
  const wood = { color: "#7c2f1a", stuff: "wood" } as const;
  const pearl = painted(
    tone,
    { color: "#ffffff", stuff: "nacre", vertexColors: true },
    soft,
  );
  const light = glowing("#ffbe63", 0);
  const lamps = glowing("#ffe6c0", 0);
  const glass = painted(tone, {
    color: "#ffffff",
    opacity: 0.46,
    stuff: "lacquer",
    transparent: true,
    vertexColors: true,
  });
  glass.depthWrite = false;
  const stuffs: Readonly<Record<string, Material>> = {
    beads: pearl,
    board: painted(tone, wood, soft),
    drawer: painted(tone, wood, soft),
    drawerpearl: pearl,
    glass,
    light,
    pearl: lamps,
    scent: painted(tone, {
      color: "#ffffff",
      stuff: "lacquer",
      vertexColors: true,
    }),
    shell: painted(tone, { color: "#efe6f7", stuff: "nacre" }, soft),
    silver: painted(tone, {
      color: "#dfe6f4",
      roughness: 0.05,
      stuff: "metal",
    }),
    velvet: painted(tone, { color: "#6d2148", stuff: "linen" }, soft),
  };
  const whole = modelled("vanity", stuffs, gold);
  const drawer = whole.children.filter(
    (part) => part instanceof Mesh && part.name.startsWith("drawer"),
  );
  const scents = bottles.map((_, k) =>
    modelled(`scent${String(k)}`, stuffs, gold),
  );
  return {
    opens(much) {
      scents.forEach((bottle, k) => {
        const place = bottles[k];
        if (place === undefined) return;
        const now = (n: 0 | 1 | 2): number =>
          place.left[n] + (place.tidy[n] - place.left[n]) * much;
        bottle.position.set(now(0), top, now(1));
        bottle.rotation.y = now(2);
      });
      // Out and home again, once, on the way to being tidy.
      for (const part of drawer) part.position.z = 0.42 * much * (1 - much);
      const breath = 0.06 * Math.sin(clock.value * 1.3);
      light.emissiveIntensity = 0.55 + breath + 0.75 * much;
      lamps.emissiveIntensity = 0.5 + breath + 1.3 * much;
    },
    parts: [whole, ...scents],
  };
};
