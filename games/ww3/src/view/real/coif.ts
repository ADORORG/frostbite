import {
  type BufferGeometry,
  type MeshStandardMaterial,
  Object3D,
} from "three";

import type { Look } from "../../roster/looks.ts";
import { type HairStyle, hairOn } from "../people/hair/hair.ts";
import { along, type Headed, styleOf, v } from "./combs.ts";
import { type Growing, rootsOf, scalpFrom } from "./scalp.ts";
import { tressesOf, tressStuff } from "./tresses.ts";

// How each wrestler wears their hair: coily hair grown curl by curl (as the townsfolk's is), straight and wavy hair combed lock by lock; what
// a hat leaves showing; and their beard.

export interface Coif {
  // Coils and locs, on the head itself.
  readonly attached: readonly Object3D[];
  // Locks, hung on the whole skeleton.
  readonly drawn: readonly {
    readonly shape: BufferGeometry;
    readonly stuff: MeshStandardMaterial;
  }[];
}

const coily: Readonly<
  Record<string, readonly [HairStyle, number] | undefined>
> = {
  afro: ["cloud", 1],
  curly: ["tufts", 1],
  puffs: ["puffs", 1],
  twists: ["tufts", 0.9],
};
const capped = new Set([
  "beanie",
  "cap",
  "chef",
  "cowboy",
  "gnome",
  "helmet",
  "hood",
  "knit",
  "samurai",
  "tricorn",
  "viking",
  "wizard",
]);
// How many locks each takes.
const counts: Readonly<Record<string, number | undefined>> = {
  braids: 150,
  locs: 170,
  short: 1700,
  spiky: 1700,
};
const hidden = new Set(["luchador", "mask", "ninja", "wraps"]);

// What hangs, or winds, from where the hair is tied.
function tiedOf(hair: string, headed: Headed): BufferGeometry | null {
  const { centre, half } = headed.skull;
  const bun = hair === "bun";
  const at = bun
    ? centre.clone().add(v(0, half.y * 1.12, -half.z * 0.42))
    : centre.clone().add(v(0, half.y * 0.25, -half.z * 1.18));
  const many = Math.round((bun ? 130 : 110) * (0.4 + 0.6 * headed.amount));
  const roots: Growing[] = Array.from({ length: many }, (_, i) => {
    const turn = i * 2.4;
    const up = 1 - (2 * (i + 0.5)) / many;
    const round = Math.sqrt(1 - up * up);
    const out = v(Math.cos(turn) * round, up, Math.sin(turn) * round);
    return {
      at: at.clone().addScaledVector(out, bun ? 0.03 : 0.011),
      beard: 0,
      deep: 1,
      out,
      tache: 0,
    };
  });
  return tressesOf(
    roots,
    (root, chance) =>
      bun
        ? {
            fall: 0,
            long: 0.05,
            to: at.clone().addScaledVector(root.out, 0.034),
            toward: v(-root.out.z, 0.4 - chance * 0.8, root.out.x),
            wide: 0.014,
          }
        : {
            fall: 1.6,
            lift: 0.012,
            long: 0.27 + 0.08 * chance,
            toward: v(root.out.x * 0.3, 0.25, -1),
            wave: 0.005,
            wide: 0.012,
          },
    // (The tied hair is its own: nothing to keep out of but the neck.)
    {
      centre: headed.skull.centre,
      half: half.clone().multiplyScalar(bun ? 0.6 : 0.98),
    },
    headed.head,
    headed.seed + 9,
  );
}

function beardOf(look: Look, headed: Headed): BufferGeometry | null {
  if (look.face === "clean") return null;
  const full = look.face === "beard";
  const roots = rootsOf(
    headed.skin,
    headed.head,
    Math.round((full ? 1300 : 420) * (0.35 + 0.65 * headed.amount)),
    "beard",
    headed.seed + 3,
  );
  const { skull, unit } = headed;
  return tressesOf(
    roots,
    (root, chance) => {
      const lip = root.tache > root.beard;
      if (!lip && (!full || root.beard < chance * 0.8)) return null;
      if (lip && root.tache < 0.35) return null;
      const chin = Math.max(0, 1 - Math.abs(root.at.x) / (unit * 1.5));
      return lip
        ? {
            fall: 0.16,
            long: 0.017,
            toward: along(root, v(Math.sign(root.at.x) * 1.1, -0.75, 0), 0.35),
            wide: 0.0042,
          }
        : {
            fall: 0.12,
            long: 0.012 + 0.02 * chin * (0.6 + 0.8 * chance),
            toward: along(root, v(-root.at.x * 5, -1, 0.15), 0.4),
            wave: 0.0012,
            wide: 0.005,
          };
    },
    { centre: skull.centre, half: skull.half.clone().multiplyScalar(0.5) },
    headed.head,
    headed.seed + 5,
  );
}

export function coifOf(look: Look, headed: Headed): Coif {
  const attached: Object3D[] = [];
  const shapes: (BufferGeometry | null)[] = [];
  if (!hidden.has(look.gear)) shapes.push(beardOf(look, headed));
  const covered = capped.has(look.gear);
  const under = (root: Growing): boolean =>
    !covered || root.at.y < headed.skull.centre.y + 0.012;
  const curls = coily[look.hair];
  const style = styleOf(look.hair, headed);
  if (hidden.has(look.gear)) return { attached, drawn: [] };
  if (curls !== undefined && !covered) {
    const holder = new Object3D();
    const roots = rootsOf(headed.skin, headed.head, 3600, "scalp", headed.seed);
    hairOn(
      holder,
      scalpFrom(roots, headed.centre, headed.unit),
      {},
      { colour: look.hairColour, size: curls[1], style: curls[0] },
      // (A whole roster has hair: half of what one friend up close has.)
      { amount: headed.amount * 0.5, detail: headed.detail },
    );
    attached.push(holder);
  } else if (style !== null) {
    const many = counts[look.hair] ?? 1300;
    const roots = rootsOf(
      headed.skin,
      headed.head,
      Math.round(many * (0.35 + 0.65 * headed.amount)),
      "scalp",
      headed.seed,
    ).filter(under);
    shapes.push(
      tressesOf(roots, style, headed.skull, headed.head, headed.seed),
    );
    if (look.hair === "ponytail" || (look.hair === "bun" && !covered))
      shapes.push(tiedOf(look.hair, headed));
  }
  const drawn = shapes.filter((shape) => shape !== null);
  if (drawn.length === 0) return { attached, drawn: [] };
  const stuff = tressStuff(look.hairColour, headed.second);
  return { attached, drawn: drawn.map((shape) => ({ shape, stuff })) };
}
