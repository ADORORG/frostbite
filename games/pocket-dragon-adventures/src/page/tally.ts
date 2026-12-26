import { bananasBlasted } from "../rules/bananas.ts";
import { worthOf } from "../rules/guards.ts";
import { countOf } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";

// What the dragon's deeds come to: honor for its good deeds and $DUN (a tally kept only in the game: no wallet, nothing to spend or send)
// for what it finds, worked out from the run's state alone. The amounts are drafts for the owner.
export const dunFor = {
  coin: 10,
  core: 40,
  egg: 50,
  gift: 40,
  key: 50,
  baby: 60,
  pump: 40,
  rescue: 1_000,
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
  core: 60,
  gift: 20,
  // For each ten points a guard sent home was worth: twenty for a ghost, two for a banana.
  guard: 2,
  key: 40,
  baby: 100,
  pump: 60,
  rescue: 1_000,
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
  // The sky garden and the second quest.
  readonly gifts: number;
  readonly coins: number;
  readonly guards: number;
  readonly keys: number;
  readonly pumps: number;
  // The stones pushed home, and so the hatchlings out of them.
  readonly babies: number;
  readonly cores: number;
  readonly rescued: number;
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
  gifts: countOf(state.gifts),
  coins: state.chase?.coins ?? 0,
  guards:
    state.lair === null
      ? 0
      : Math.trunc((state.lair.toasted + worthOf(state.lair.guards)) / 10),
  keys:
    state.lair === null ? 0 : countOf(state.lair.keys) + state.lair.answered,
  pumps: countOf(state.lair?.pumps ?? 0),
  babies: countOf(state.lair?.stones?.set ?? 0),
  cores: countOf(state.lair?.cores ?? 0),
  rescued: state.lair?.spilled === true ? 1 : 0,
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
  c.satchel * dunFor.satchel +
  c.gifts * dunFor.gift +
  c.coins * dunFor.coin +
  c.keys * dunFor.key +
  c.pumps * dunFor.pump +
  c.babies * dunFor.baby +
  c.cores * dunFor.core +
  c.rescued * dunFor.rescue;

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
  c.bananas * honorFor.banana +
  c.gifts * honorFor.gift +
  c.guards * honorFor.guard +
  c.keys * honorFor.key +
  c.pumps * honorFor.pump +
  c.babies * honorFor.baby +
  c.cores * honorFor.core +
  c.rescued * honorFor.rescue;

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
  // All of it at once, for what comes in handfuls.
  const lump = (key: keyof Counts, dun: number, honor: number): void => {
    const more = after[key] - before[key];
    if (more <= 0) return;
    if (dun > 0) txs.push({ kind: "dun", text: `+${String(more * dun)} $DUN` });
    if (honor > 0)
      txs.push({ kind: "honor", text: `+${String(more * honor)} Honor` });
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
  add("gifts", dunFor.gift, honorFor.gift);
  lump("coins", dunFor.coin, 0);
  lump("guards", 0, honorFor.guard);
  add("keys", dunFor.key, honorFor.key);
  add("pumps", dunFor.pump, honorFor.pump);
  add("cores", dunFor.core, honorFor.core);
  add("rescued", dunFor.rescue, honorFor.rescue);
  return txs;
}
