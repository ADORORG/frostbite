import type { BufferGeometry, MeshStandardMaterial, Texture } from "three";

import type { Look } from "../../roster/looks.ts";
import type { Frame } from "../body/frame.ts";
import { at } from "../body/joints.ts";
import type { Dress } from "../body/palette.ts";
import type { Style } from "../body/styles.ts";
import { boneOf, frameFrom, type PackedAthlete } from "./athlete.ts";
import { garbOf, trimOf } from "./garb.ts";
import { capeOf } from "./cape.ts";
import { outfitFor } from "./outfits.ts";
import { type Layer, worn } from "./wear.ts";
import {
  facings,
  grown,
  type PackedSheet,
  type Shares,
  type Sheet,
  sheetOf,
  type Surface,
  surfaceOf,
} from "./sheets.ts";
import { coarseOf, kept, shapeFrom, wholeIndex } from "./surfaces.ts";
import { beltOf, skirtOf, waistOf } from "./skirts.ts";
import { num } from "./num.ts";

// A wrestler dressed: every layer of their outfit grown to their own build, cut to its length, and made of its own stuff.

interface Dressed {
  readonly shape: BufferGeometry;
  readonly stuff: MeshStandardMaterial;
}
interface Wardrobe {
  // Whether either arm is bare.
  readonly bareArms: boolean;
  // How far forward the chest is of its joint, so high above it, and the hips of theirs (metres).
  front(y: number): number;
  readonly waist: number;
  readonly pieces: readonly Dressed[];
}

const garments = new Set(["bottom", "jacket", "top"]);

// How far each place is from the line of its limb, front to back and outward: what the seams down the outside are found by. (Measured on
// the athlete as packed, so it is the same for everybody.)
const seams = new WeakMap<Sheet, Float32Array>();
function seamsOf(sheet: Sheet, one: PackedAthlete): Float32Array {
  const known = seams.get(sheet);
  if (known !== undefined) return known;
  const { position } = frameFrom(one, {});
  const joint = (name: string) => position[at(name)];
  const out = new Float32Array(sheet.count * 3);
  const parts = new Set(
    Array.from({ length: sheet.count }, (_, i) => sheet.marks[i * 4 + 1]),
  );
  const legs = !parts.has(50);
  const chest = joint("chest");
  const shoulder = joint("shoulderL");
  const hip = joint("hipL");
  for (let i = 0; i < sheet.count; i += 1) {
    const x = Math.abs(num(sheet.at, i * 3));
    const y = num(sheet.at, i * 3 + 1);
    const z = num(sheet.at, i * 3 + 2);
    // Past a line from the top of the shoulder down through the armpit is the arm.
    const [sx, sy] = [shoulder?.x ?? 0.2, shoulder?.y ?? 1.4];
    const arm = x - sx * 0.86 - Math.max(0, sy - 0.05 - y) * 0.75;
    const from = legs ? hip : arm > 0 ? shoulder : chest;
    const dx = x - (from?.x ?? 0);
    const dy = y - (from?.y ?? 0);
    out[i * 3] = z - (from?.z ?? 0) - (from === chest ? 0.03 : 0);
    // Outward: up and away from an arm, straight to the side of a leg (that leans out three degrees).
    out[i * 3 + 1] = legs
      ? dx + dy * 0.052
      : arm > 0
        ? (dx + dy) * Math.SQRT1_2
        : x - 0.05;
    out[i * 3 + 2] = legs ? 10 : arm;
  }
  seams.set(sheet, out);
  return out;
}

// Only the triangles that are kept: sleeves cut short, or under a jacket's.
function cut(
  surface: Surface,
  sheet: Sheet,
  sleeves: readonly [number, number],
  hem: number,
  // Under a jacket: nothing of it behind, but at the neck.
  front: number | null,
): Surface {
  const whole = wholeIndex(surface);
  const kept: number[] = [];
  const out = (corner: number): boolean => {
    const y = num(sheet.at, corner * 3 + 1);
    if (y < hem) return true;
    if (front !== null && y < front && num(sheet.at, corner * 3 + 2) < 0.02)
      return true;
    const part = Math.round(num(sheet.marks, corner * 4 + 1) / 50);
    if (part !== 1 && part !== 2) return false;
    return num(sheet.marks, corner * 4 + 2) / 255 > (sleeves[part - 1] ?? 1);
  };
  for (let i = 0; i < whole.length; i += 3)
    if (![0, 1, 2].some((k) => out(num(whole, i + k))))
      kept.push(...[0, 1, 2].map((k) => num(surface.index, i + k)));
  return { ...surface, index: Uint16Array.from(kept) };
}

const rests = new WeakMap<PackedAthlete, Frame>();
function high(one: PackedAthlete, joint: string): number {
  const rest = rests.get(one) ?? frameFrom(one, {});
  rests.set(one, rest);
  return rest.position[at(joint)]?.y ?? 1;
}
const tuckedAt = (one: PackedAthlete): number => high(one, "pelvis") + 0.045;
const neckAt = (one: PackedAthlete): number => high(one, "neck") - 0.075;

// A jacket without its sleeves.
function bodyOnly(
  one: PackedAthlete,
  places: Float32Array | undefined,
): Float32Array | undefined {
  const { jacket } = one.wears;
  if (places === undefined || jacket === undefined) return undefined;
  const seam = seamsOf(sheetOf(jacket), one);
  return places.filter((_, i) => num(seam, Math.floor(i / 3) * 3 + 2) < -0.02);
}

// How far forward a garment stands down the middle of the chest, row by row.
function profileOf(
  places: Float32Array,
  from: { readonly y: number; readonly z: number },
): (y: number) => number {
  const each = 0.02;
  const rows = new Map<number, number>();
  for (let i = 0; i < places.length; i += 3) {
    if (Math.abs(num(places, i)) > 0.07) continue;
    const row = Math.round((num(places, i + 1) - from.y) / each);
    const z = num(places, i + 2) - from.z;
    rows.set(row, Math.max(rows.get(row) ?? 0.04, z));
  }
  return (y) => {
    const t = y / each;
    const row = Math.floor(t);
    const a = rows.get(row) ?? rows.get(row - 1) ?? 0.1;
    const b = rows.get(row + 1) ?? a;
    return a + (b - a) * (t - row);
  };
}

export function dressed(
  one: PackedAthlete,
  shares: Shares,
  frame: Frame,
  look: Look,
  dress: Dress,
  style: Style | null,
  emblem: Texture | null,
  // How coarse to draw it (metres; 0 as fine as it is).
  cell: number,
): Wardrobe {
  const outfit = outfitFor(look, dress, style);
  const names = new Set(outfit.layers.map((layer) => layer.sheet));
  const overTop = names.has("jacket");
  const joint = (name: string) => frame.position[at(name)];
  const chest = (joint("chest")?.y ?? 1.2) + 0.12 * frame.proportions.torso;
  const pieces: Dressed[] = [];
  const places = new Map<string, Float32Array>();
  const made = (layer: Layer, sheet: Sheet, own: PackedSheet): Dressed => {
    const { drawn } = own;
    if (drawn === undefined) throw new Error(`Nothing of ${layer.sheet}`);
    const garment = garments.has(layer.sheet);
    const here = grown(sheet, {
      ...shares,
      tight: layer.sheet === "top" && overTop ? 1 : (layer.tight ?? 0),
    });
    places.set(layer.sheet, here);
    const whole = surfaceOf(drawn);
    const to = facings(here, [wholeIndex(whole)]);
    // Under a jacket a shirt lies in, but down the middle and at the neck, so that it never shows through the front of it.
    const neck = neckAt(one) - 0.02;
    if (layer.sheet === "top" && overTop)
      for (let i = 0; i < here.length; i += 3) {
        const low = (neck - num(here, i + 1)) / 0.05;
        const far =
          Math.min(1, Math.abs(num(here, i)) / 0.09) ** 2 *
          Math.max(0, Math.min(1, low)) *
          0.011;
        for (let k = 0; k < 3; k += 1)
          here[i + k] = num(here, i + k) - num(to, i + k) * far;
      }
    const sleeves =
      layer.sheet === "top" && overTop
        ? ([0, 0] as const)
        : (layer.sleeves ?? ([1, 1] as const));
    // A close top goes into the trousers: what is under the waist is not there.
    const close = layer.sheet === "top" && (layer.tight ?? 0) >= 0.4;
    const tails = layer.sheet === "jacket" && outfit.skirts.length > 0;
    const hem = close ? tuckedAt(one) : tails ? tuckedAt(one) + 0.02 : -1;
    const under = layer.sheet === "top" && overTop;
    const front = under ? neckAt(one) : null;
    const surface = coarseOf(
      garment
        ? kept(whole, [...sleeves, hem, front].join(), () =>
            cut(whole, sheet, sleeves, hem, front),
          )
        : whole,
      sheet,
      cell,
    );
    const garb = {
      ...layer.garb,
      chest,
      emblem: layer.printed === true ? emblem : null,
    };
    const shape = shapeFrom({
      at: here,
      boneOf,
      sheet,
      surface,
      to,
      ...(garment ? { more: { seam: seamsOf(sheet, one) } } : {}),
    });
    return { shape, stuff: garment ? garbOf(garb) : trimOf(garb) };
  };
  for (const layer of outfit.layers) {
    const own = one.wears[layer.sheet];
    if (own !== undefined) pieces.push(made(layer, sheetOf(own), own));
  }
  const legs = one.wears.bottom;
  const trousers =
    places.get("bottom") ??
    (legs === undefined ? new Float32Array() : grown(sheetOf(legs), shares));
  const round = waistOf(frame, trousers);
  // Coat tails hang from the coat.
  const coat = bodyOnly(one, places.get("jacket"));
  const outer =
    coat === undefined
      ? round
      : waistOf(frame, Float32Array.from([...trousers, ...coat]), 0.02);
  for (const skirt of outfit.skirts)
    pieces.push({
      shape: skirtOf(frame, outer, skirt),
      stuff: garbOf({ ...skirt.garb, chest }),
    });
  if (look.extra === "cape")
    pieces.push({
      shape: capeOf(frame),
      stuff: garbOf({
        chest,
        dye: {
          accent: worn(dress.accent),
          main: worn(dress.second),
          second: worn(dress.main),
        },
        stuff: "satin",
      }),
    });
  if (outfit.belt !== null) {
    const { colour, wide } = outfit.belt;
    pieces.push({
      shape:
        outfit.skirts.length > 0
          ? beltOf(frame, outer, wide, 0.008)
          : beltOf(frame, round, wide, 0.003),
      stuff: garbOf({
        chest,
        dye: { accent: colour, main: colour, second: colour },
        stuff: "stretch",
      }),
    });
  }
  const top = places.get("top") ?? new Float32Array();
  const middle = joint("chest") ?? { y: 1.2, z: 0 };
  return {
    bareArms:
      !overTop && outfit.layers.some((layer) => layer.sleeves !== undefined),
    front: profileOf(top, middle),
    waist:
      round.round(round.high - 0.03).front +
      (outfit.skirts.length > 0 ? 0.02 : 0),
    pieces,
  };
}
