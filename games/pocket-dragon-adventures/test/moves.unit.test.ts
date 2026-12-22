import { describe, expect, it } from "vitest";

import { dragonRules } from "../src/rules/index.ts";
import {
  type Move,
  movesOf,
  movesType,
  readMoves,
  writeMove,
} from "../src/rules/moves.ts";
import { startRun } from "../src/rules/state.ts";
import { createRunSession, recordLong } from "../src/session.ts";

// A record's moves, packed into lines of text: what goes in comes out, nothing else is taken, and the rules play a line exactly as they
// play its moves one by one.
const all: readonly Move[] = [
  { data: { tick: 0, way: -1 }, type: "move" },
  { data: { tick: 0, way: 15 }, type: "move" },
  { data: { on: 1, tick: 7 }, type: "fire" },
  { data: { on: 0, tick: 50 }, type: "fire" },
  { data: { on: 1, tick: 50 }, type: "run" },
  { data: { on: 1, tick: 51 }, type: "blast" },
  { data: { on: 0, tick: 90 }, type: "fly" },
  ...["act", "call", "drink", "hop", "roll", "super", "vision", "end"].map(
    (type, k) => ({ data: { tick: 2_000 + k * 1_300 }, type }),
  ),
];
const packed = (moves: readonly Move[]): string => {
  let since = 0;
  return moves
    .map((move) => {
      const text = writeMove(move, since);
      since = move.data.tick ?? since;
      return text;
    })
    .join("");
};

describe("packed moves", () => {
  it("come back as they were", () => {
    const text = packed(all);
    expect(text.length).toBeLessThan(all.length * 5);
    expect(readMoves(text, 0)).toEqual(all);
    const [first, rest] = [packed(all.slice(0, 9)), all.slice(9)];
    let since = all[8]?.data.tick ?? 0;
    const second = rest
      .map((move) => {
        const one = writeMove(move, since);
        since = move.data.tick ?? since;
        return one;
      })
      .join("");
    expect(
      movesOf([
        { data: first, type: movesType },
        { data: second, type: movesType },
        { data: 4, type: movesType },
        { type: "other" },
      ]),
    ).toEqual(all);
  });

  it("are only ever moves", () => {
    expect(writeMove({ data: { tick: 4 }, type: "dance" }, 0)).toBeNull();
    expect(writeMove({ data: { tick: 4 }, type: "hop" }, 5)).toBeNull();
    expect(writeMove({ data: { on: 1 }, type: "fire" }, 0)).toBeNull();
    expect(writeMove({ data: { tick: 4 }, type: "fire" }, 0)).toBeNull();
    for (const text of ["q", "12", "f", "m-", "h h", "ZZZZZh"])
      expect(readMoves(text, 0)).toBeNull();
    expect(readMoves("", 3)).toEqual([]);
  });

  it("are played by the rules one after another, or refused", () => {
    const start = startRun(5);
    const moves: readonly Move[] = [
      { data: { tick: 3, way: 4 }, type: "move" },
      { data: { on: 1, tick: 30 }, type: "fire" },
      { data: { tick: 60 }, type: "hop" },
    ];
    const line = dragonRules.step(start, {
      data: packed(moves),
      type: movesType,
    });
    let one = start;
    for (const { data, type } of moves) {
      const stepped = dragonRules.step(one, { data, type });
      if (!stepped.ok) throw new Error(stepped.reason);
      one = stepped.state;
    }
    expect(line).toEqual({ ok: true, state: one });
    const refused = (data: string | number): string => {
      const stepped = dragonRules.step(start, { data, type: movesType });
      return stepped.ok ? "" : stepped.reason;
    };
    expect(refused(3)).toBe("those are not moves");
    expect(refused("Q")).toBe("those are not moves");
    expect(refused("f3")).toBe("on is 0 or 1");
    expect(refused("mZ")).toMatch(/^a way is/u);
    expect(refused("eh")).toBe("the run has ended");
  });

  it("fill a record only after thousands, and then the run is closed and can still be sent", () => {
    const session = createRunSession({ seed: 9 });
    let sent = 0;
    while (!session.state().ended && sent < 60_000) {
      session.input("fire", { on: sent % 2 });
      sent += 1;
      if (sent % 4 === 0) session.tick();
    }
    expect(sent).toBeGreaterThan(15_000);
    expect(session.state()).toMatchObject({ cause: "left", ended: true });
    const record = session.record();
    expect(JSON.stringify(record).length).toBeLessThan(65_536);
    expect(
      record.inputs.reduce((sum, { data }) => sum + String(data).length, 0),
    ).toBeGreaterThanOrEqual(recordLong);
  });
});
