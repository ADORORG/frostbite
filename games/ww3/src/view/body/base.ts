import type { Species } from "../../roster/looks.ts";
import { compile } from "./field.ts";
import { frameOf, sculpted, type Frame } from "./frame.ts";
import { headOf } from "./heads.ts";
import { empty, melt, type Built } from "./melt.ts";

// The heads of those who are not people, melted from the clay once a kind and kept: each vertex with the joints it follows, the two regions
// that colour it and how they blend, and how shut-in it is (for soft shadows in folds). `real/beast.ts` sets them on athletes' shoulders.
let sharedFrame: Frame | null = null;
export function wrestlerFrame(): Frame {
  sharedFrame ??= frameOf(sculpted);
  return sharedFrame;
}

const heads = new Map<string, Built>();

export function headBuilt(species: Species, detail: number): Built {
  const key = `${species}:${String(detail)}`;
  const kept = heads.get(key);
  if (kept !== undefined) return kept;
  const frame = wrestlerFrame();
  const built = empty();
  melt(headOf(frame, species).elements.map(compile), frame, detail, built);
  heads.set(key, built);
  return built;
}
