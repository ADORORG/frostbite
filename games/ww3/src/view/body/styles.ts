import type { Look } from "../../roster/looks.ts";

// The roster's ring gear made over: nobody here dresses like a wrestler of the old days. Anyone whose look is a ring costume (bare chest
// or singlet, tee or vest, trunks, tights or shorts) is dressed in one of six styles instead, spread through the roster by their
// number: futuristic gear (a sleek suit with light strips), bio-tech armour (a living shell, ribs and glowing veins), robot parts (a
// chrome arm and a reactor), high fashion (a long coat, a towering collar, a sash), streetwear (an oversized hoodie, cargo pockets,
// chunky sneakers) and samurai (laced shoulder plates, a banded chest, hakama). Costumes of their own (a gi, a robe, a suit, an
// apron...) are left as they are.

export const styles = [
  "future",
  "biotech",
  "mech",
  "couture",
  "street",
  "samurai",
] as const;
// The referee's stripes are nobody else's.
export const refereeName = "Referee";
export type Style = (typeof styles)[number] | "official";

const ringTops: ReadonlySet<string> = new Set([
  "bare",
  "singlet",
  "crop",
  "tee",
  "vest",
]);
const ringBottoms: ReadonlySet<string> = new Set([
  "trunks",
  "tights",
  "shorts",
]);

export function styleFor(look: Look, index: number): Style | null {
  if (!ringTops.has(look.top) && !ringBottoms.has(look.bottom)) return null;
  return styles[(index * 7 + 3) % styles.length] ?? null;
}

// The base each style is built on: what covers the body, and a hat for those with none.
const bases: Readonly<Record<Style, Pick<Look, "top" | "bottom" | "gear">>> = {
  biotech: { bottom: "pants", gear: "none", top: "armor" },
  couture: { bottom: "pants", gear: "none", top: "trench" },
  future: { bottom: "pants", gear: "visor", top: "tracksuit" },
  mech: { bottom: "pants", gear: "headset", top: "vest" },
  official: { bottom: "pants", gear: "none", top: "tee" },
  samurai: { bottom: "hakama", gear: "headband", top: "armor" },
  street: { bottom: "pants", gear: "cap", top: "hoodie" },
};

export function restyled(look: Look, style: Style | null): Look {
  if (style === null) return look;
  const base = bases[style];
  return {
    ...look,
    bottom: base.bottom,
    gear: look.gear === "none" ? base.gear : look.gear,
    top: base.top,
  };
}
