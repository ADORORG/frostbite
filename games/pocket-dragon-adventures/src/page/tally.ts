import { bananasBlasted } from "../rules/bananas.ts";
import { countOf } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";

// What the dragon's deeds come to: honor for its good deeds and $DUN (a tally kept only in the game: no wallet, nothing to spend or send)
// for what it finds, worked out from the run's state alone. The amounts are drafts for the owner.
export const dunFor = {
  egg: 50,
  glyph: 10,
  potion: 5,
  banana: 5,
  relic: 25,
  satchel: 500,
  scroll: 15,
  secret: 40,
  shard: 5,
} as const;

export const honorFor = {
  brazier: 10,
  egg: 100,
  glyph: 25,
  banana: 10,
  combo: 15,
  relic: 20,
  scroll: 10,
  secret: 30,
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
  readonly scrolls: number;
  readonly secrets: number;
  readonly combos: number;
  readonly relics: number;
  readonly bananas: number;
  readonly satchel: number;
}

export const countsOf = (state: PlayState): Counts => ({
  bananas: bananasBlasted(state),
  burnt: countOf(state.burnt),
  combos: state.combos,
  dark: countOf(state.dark),
  eggs: countOf(state.eggs),
  found: countOf(state.found),
  glyphs: countOf(state.read),
  relics: countOf(state.relics),
  lit: countOf(state.lit),
  satchel: state.satchel ? 1 : 0,
  scrolls: countOf(state.scrolls),
  secrets: countOf(state.broken),
  shards: countOf(state.shards),
});

export const purseOf = (c: Counts): number =>
  c.eggs * dunFor.egg +
  c.shards * dunFor.shard +
  c.glyphs * dunFor.glyph +
  c.found * dunFor.potion +
  c.scrolls * dunFor.scroll +
  c.secrets * dunFor.secret +
  c.relics * dunFor.relic +
  c.bananas * dunFor.banana +
  c.satchel * dunFor.satchel;

export const honorOf = (c: Counts): number =>
  c.eggs * honorFor.egg +
  c.glyphs * honorFor.glyph +
  c.lit * honorFor.brazier +
  c.burnt * honorFor.vine +
  c.dark * honorFor.trap +
  c.scrolls * honorFor.scroll +
  c.secrets * honorFor.secret +
  c.combos * honorFor.combo +
  c.relics * honorFor.relic +
  c.bananas * honorFor.banana;

export interface Tx {
  readonly kind: "dun" | "honor";
  readonly text: string;
}

// What came in between two counts, $DUN and honor, in the order it is shown.
export function takings(before: Counts, after: Counts): Tx[] {
  const txs: Tx[] = [];
  const add = (key: keyof Counts, dun: number, honor: number): void => {
    for (let i = 0; i < after[key] - before[key]; i += 1) {
      if (dun > 0) txs.push({ kind: "dun", text: `+${String(dun)} $DUN` });
      if (honor > 0)
        txs.push({ kind: "honor", text: `+${String(honor)} Honor` });
    }
  };
  add("shards", dunFor.shard, 0);
  add("glyphs", dunFor.glyph, honorFor.glyph);
  add("found", dunFor.potion, 0);
  add("eggs", dunFor.egg, honorFor.egg);
  add("lit", 0, honorFor.brazier);
  add("burnt", 0, honorFor.vine);
  add("dark", 0, honorFor.trap);
  add("scrolls", dunFor.scroll, honorFor.scroll);
  add("secrets", dunFor.secret, honorFor.secret);
  add("combos", 0, honorFor.combo);
  add("bananas", dunFor.banana, honorFor.banana);
  add("satchel", dunFor.satchel, 0);
  add("relics", dunFor.relic, honorFor.relic);
  return txs;
}
