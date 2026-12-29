import { describe, expect, it } from "vitest";

import { centres, fenceAt } from "../src/rules/arena.ts";
import { idOf } from "../src/rules/fighters.ts";
import { itemPlan } from "../src/rules/match/ai-items.ts";
import { createMatch } from "../src/rules/match/create.ts";
import {
  breaking,
  feedTick,
  firstNews,
  haltTicks,
  itemLife,
  maxItems,
} from "../src/rules/match/feed.ts";
import {
  fenceCycle,
  fenceDown,
  fenceLive,
  fenceTick,
  shocked,
  zapDamage,
} from "../src/rules/match/fences.ts";
import {
  armourTicks,
  itemsTick,
  itemTarget,
  selfUse,
  useItem,
} from "../src/rules/match/items.ts";
import { hurt } from "../src/rules/match/land.ts";
import { goTo } from "../src/rules/match/steer.ts";
import { matchTo, withButton } from "../src/rules/match/tick.ts";
import {
  event,
  item,
  matchKind,
  mode,
  news,
  stip,
  type MatchState,
} from "../src/rules/match/types.ts";

// The arena's chaos in the rules: fences that short-circuit and shock, headlines that move the market and drop power-ups, and each
// power-up's effect.

const fresh = (dances = 0): MatchState =>
  createMatch(
    {
      entrants: [
        {
          cpu: false,
          dances,
          fighter: idOf("freddy-frost"),
          level: 0,
          team: 0,
        },
        { cpu: true, fighter: idOf("brotha-bynance"), level: 3, team: 1 },
      ],
      kind: matchKind.singles,
      stip: stip.none,
    },
    1_234,
  );
const kinds = (match: MatchState): number[] =>
  match.events.map((code) => Math.floor(code / 16));

describe("the fences", () => {
  it("are down for a stretch of every cycle, and all down while the chain is halted", () => {
    const match = fresh();
    const states = Array.from({ length: fenceCycle }, (_, tick) => {
      match.tick = tick;
      return fenceLive(match, 0);
    });
    expect(states.filter((live) => !live)).toHaveLength(fenceDown);
    match.outage = match.tick + 10;
    expect(fenceLive(match, 0)).toBe(false);
    match.events = [];
    fenceTick(match);
    expect(match.events).toEqual([]);
  });

  it("say when they short out", () => {
    const match = fresh();
    for (let tick = 0; tick < fenceCycle; tick += 1) {
      match.tick = tick;
      fenceTick(match);
    }
    expect(kinds(match).filter((kind) => kind === event.short)).toHaveLength(3);
  });

  it("throw back and shock a wrestler who walks into a live one, and let them through a dead one", () => {
    const match = fresh();
    const you = match.wrestlers[0];
    if (you === undefined) throw new Error("no wrestler");
    const [mx, mz] = fenceAt(2);
    let tick = 0;
    while (!fenceLive({ ...match, tick }, 2)) tick += 1;
    match.tick = tick;
    you.x = mx - 200;
    you.z = mz;
    const health = you.health;
    expect(shocked(match, 0, you, mx + 200, mz)).toBe(true);
    expect(you.health).toBe(health - zapDamage);
    expect(you.x).toBeLessThan(mx - 200);
    expect(you.zaps).toBe(1);
    match.outage = match.tick + 100;
    expect(shocked(match, 0, you, mx + 200, mz)).toBe(false);
    expect(shocked(match, 0, you, you.x + 10, mz)).toBe(false);
  });

  it("make the computer wait rather than walk into one", () => {
    const match = fresh();
    const cpu = match.wrestlers[1];
    if (cpu === undefined) throw new Error("no wrestler");
    const [mx, mz] = fenceAt(2);
    let tick = 0;
    while (!fenceLive({ ...match, tick }, 2)) tick += 1;
    match.tick = tick;
    cpu.x = mx - 300;
    cpu.z = mz;
    goTo(match, cpu, mx + 2_000, mz);
    expect(cpu.stick).toBe(8);
    match.outage = match.tick + 100;
    goTo(match, cpu, mx + 2_000, mz);
    expect(cpu.stick).not.toBe(8);
    goTo(match, cpu, cpu.x + 10, cpu.z);
    expect(cpu.stick).toBe(8);
  });
});

describe("the feed", () => {
  it("breaks its first headline on time, drops power-ups and keeps the market moving", () => {
    const match = fresh();
    match.tick = firstNews - 1;
    feedTick(match);
    expect(match.news).toBe(-1);
    match.tick = firstNews;
    feedTick(match);
    expect(match.news).toBeGreaterThanOrEqual(0);
    expect(match.price).not.toBe(10_000);
    expect(match.nextNews).toBeGreaterThan(firstNews);
    expect(matchTo(fresh(), 40).tick).toBe(40);
  });

  it("does what each headline says", () => {
    const match = fresh();
    for (const wrestler of match.wrestlers) wrestler.momentum = 800;
    breaking(match, news.halving);
    expect(match.wrestlers.map((w) => w.momentum)).toEqual([400, 400]);
    breaking(match, news.halt);
    expect(match.outage).toBe(match.tick + haltTicks);
    breaking(match, news.pump);
    expect(match.items.filter(({ kind }) => kind === item.green)).toHaveLength(
      2,
    );
    breaking(match, news.airdrop);
    breaking(match, news.crash);
    breaking(match, news.panic);
    expect(match.items.length).toBeLessThanOrEqual(maxItems);
    expect(kinds(match)).toContain(event.news + news.panic);
    match.tick += itemLife + 1;
    feedTick(match);
    expect(match.items).toEqual([]);
  });
});

describe("the power-ups", () => {
  const holding = (kind: number): MatchState => {
    const match = fresh();
    const [you, rival] = match.wrestlers;
    if (you === undefined || rival === undefined)
      throw new Error("no wrestlers");
    const [cx, cz] = centres[0] ?? [0, 0];
    you.x = cx;
    you.z = cz;
    rival.x = cx + 500;
    rival.z = cz;
    you.item = kind;
    you.uses = kind === item.red ? 3 : 1;
    return match;
  };

  it("are picked up by walking over them", () => {
    const match = holding(-1);
    const you = match.wrestlers[0];
    match.items.push({
      kind: item.rug,
      until: 999,
      x: you?.x ?? 0,
      z: you?.z ?? 0,
    });
    itemsTick(match);
    expect(you?.item).toBe(item.rug);
    expect(kinds(match)).toContain(event.grabbed + item.rug);
  });

  it("send a rival to the moon, or pump momentum with nobody near", () => {
    const match = holding(item.green);
    expect(useItem(match, 0, match.wrestlers[0] ?? never())).toBe(true);
    expect(match.wrestlers[1]?.mode).toBe(mode.down);
    expect(match.wrestlers[0]?.moons).toBe(1);
    const alone = holding(item.green);
    const rival = alone.wrestlers[1] ?? never();
    rival.x += 5_000;
    expect(useItem(alone, 0, alone.wrestlers[0] ?? never())).toBe(true);
    expect(alone.wrestlers[0]?.momentum).toBe(400);
  });

  it("swing a red candle three times, slip a rival on tears, pull a rug", () => {
    const match = holding(item.red);
    const you = match.wrestlers[0] ?? never();
    expect(useItem(match, 0, you)).toBe(true);
    expect(you.uses).toBe(2);
    for (const kind of [item.tears, item.rug]) {
      const other = holding(kind);
      expect(useItem(other, 0, other.wrestlers[0] ?? never())).toBe(true);
      expect(other.wrestlers[1]?.mode).toBe(mode.down);
      expect(other.wrestlers[0]?.item).toBe(-1);
    }
  });

  it("lay a downed rival to rest, and wait while nobody is down", () => {
    const match = holding(item.coffin);
    const you = match.wrestlers[0] ?? never();
    expect(itemTarget(match, 0, you)).toBe(-1);
    expect(useItem(match, 0, you)).toBe(false);
    const rival = match.wrestlers[1] ?? never();
    rival.mode = mode.down;
    rival.timer = 40;
    expect(useItem(match, 0, you)).toBe(true);
    expect(you.rests).toBe(1);
  });

  it("give Diamond Hands, which halve the damage taken", () => {
    const match = holding(item.diamond);
    const you = match.wrestlers[0] ?? never();
    expect(itemTarget(match, 0, you)).toBe(selfUse);
    useItem(match, 0, you);
    expect(you.armour).toBe(armourTicks);
    const rival = match.wrestlers[1] ?? never();
    const before = you.health;
    hurt(rival, you, 100, 0);
    const halved = before - you.health;
    you.armour = 0;
    const again = you.health;
    hurt(rival, you, 100, 0);
    expect(again - you.health).toBeGreaterThan(halved);
  });

  it("are used by the computer, and fetched when lying near", () => {
    const match = holding(item.green);
    const cpu = match.wrestlers[1] ?? never();
    cpu.item = item.rug;
    expect(itemPlan(match, 1, cpu)).toBe(true);
    const idle = holding(-1);
    const far = idle.wrestlers[1] ?? never();
    far.x += 3_000;
    idle.items.push({
      kind: item.coffin,
      until: 999,
      x: far.x + 1_000,
      z: far.z,
    });
    let went = false;
    for (let roll = 0; roll < 30 && !went; roll += 1)
      went = itemPlan(idle, 1, far);
    expect(went).toBe(true);
  });

  it("turn a taunt by a signature dancer into a dance-off", () => {
    let match = fresh(2);
    const [you, rival] = match.wrestlers;
    if (you === undefined || rival === undefined)
      throw new Error("no wrestlers");
    rival.x = you.x + 900;
    rival.z = you.z;
    match = withButton(match, 0, 2);
    expect(kinds(match)).toContain(event.danceOff);
  });
});

function never(): never {
  throw new Error("missing");
}
