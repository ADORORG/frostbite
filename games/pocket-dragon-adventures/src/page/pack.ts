import { countOf } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import { element } from "./elements.ts";

// The dragon's backpack, its honor and its $DUN purse, beside its face in the corner. The backpack shows what it carries (eggs, shards,
// potions, the glyphs it has read and the braziers it has lit); honor counts its good deeds; the purse is a tally kept only in the game
// (no wallet, no chain, nothing that can be spent or sent anywhere), with a short list of what came in most recently. All three are worked
// out from the run's state, so a replay shows the same. The amounts are drafts for the owner.
export interface Pack {
  show(state: PlayState, time: number): void;
}

export const dunFor = {
  egg: 50,
  glyph: 10,
  potion: 5,
  shard: 5,
} as const;

export const honorFor = {
  brazier: 10,
  egg: 100,
  glyph: 25,
  trap: 20,
  vine: 15,
} as const;

export interface Counts {
  readonly eggs: number;
  readonly shards: number;
  readonly glyphs: number;
  readonly found: number;
  readonly lit: number;
  readonly burnt: number;
  readonly dark: number;
}

export const countsOf = (state: PlayState): Counts => ({
  burnt: countOf(state.burnt),
  dark: countOf(state.dark),
  eggs: countOf(state.eggs),
  found: countOf(state.found),
  glyphs: countOf(state.read),
  lit: countOf(state.lit),
  shards: countOf(state.shards),
});

export const purseOf = (c: Counts): number =>
  c.eggs * dunFor.egg +
  c.shards * dunFor.shard +
  c.glyphs * dunFor.glyph +
  c.found * dunFor.potion;

export const honorOf = (c: Counts): number =>
  c.eggs * honorFor.egg +
  c.glyphs * honorFor.glyph +
  c.lit * honorFor.brazier +
  c.burnt * honorFor.vine +
  c.dark * honorFor.trap;

// What came into the purse between two counts, newest last.
export function takings(before: Counts, after: Counts): string[] {
  const lines: string[] = [];
  const add = (gained: number, each: number, what: string): void => {
    for (let i = 0; i < gained; i += 1) lines.push(`+${String(each)} ${what}`);
  };
  add(after.shards - before.shards, dunFor.shard, "shard");
  add(after.glyphs - before.glyphs, dunFor.glyph, "glyph");
  add(after.found - before.found, dunFor.potion, "potion");
  add(after.eggs - before.eggs, dunFor.egg, "egg");
  return lines;
}

const kept = 3;
const txMs = 9_000;

export function createPack(): Pack {
  const slots = {
    eggs: element("pack-eggs", "strong"),
    glyphs: element("pack-glyphs", "strong"),
    lit: element("pack-lit", "strong"),
    potions: element("pack-potions", "strong"),
    shards: element("pack-shards", "strong"),
  };
  const honor = element("honor", "strong");
  const purse = element("purse", "strong");
  const log = element("purse-log", "ul");
  const shown = new Map<HTMLElement, string>();
  const write = (into: HTMLElement, text: string): void => {
    if (shown.get(into) === text) return;
    shown.set(into, text);
    into.textContent = text;
  };
  let last: Counts | null = null;
  let lastTick = -1;
  let recent: { text: string; at: number }[] = [];
  let logShown = "";
  return {
    show(state, time) {
      const now = countsOf(state);
      if (state.tick < lastTick || last === null) recent = [];
      else
        for (const text of takings(last, now)) recent.push({ at: time, text });
      last = now;
      lastTick = state.tick;
      recent = recent.filter((tx) => time - tx.at < txMs).slice(-kept);
      write(slots.eggs, `${String(now.eggs)}/3`);
      write(slots.shards, `${String(now.shards)}/24`);
      write(slots.potions, String(state.potions));
      write(slots.glyphs, `${String(now.glyphs)}/3`);
      write(slots.lit, String(now.lit));
      write(honor, String(honorOf(now)));
      write(purse, String(purseOf(now)));
      const lines = recent.map((tx) => tx.text).join("|");
      if (lines !== logShown) {
        logShown = lines;
        log.replaceChildren(
          ...recent.map((tx) => {
            const item = document.createElement("li");
            item.textContent = tx.text;
            return item;
          }),
        );
      }
    },
  };
}
