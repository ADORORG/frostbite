import { replayRecord } from "@frostbite/game-sdk/replay";
import { describe, expect, it } from "vitest";

import { idOf } from "../src/rules/fighters.ts";
import { ww3Rules } from "../src/rules/index.ts";
import { matchKind, method, stip } from "../src/rules/match/types.ts";
import { playExhibition } from "./support/exhibition-bot.ts";

// Exhibitions played by the bot through the page's session: each milestone earned, each record replaying to the same claims.

const ids = (...names: string[]): number[] => names.map(idOf);

describe("exhibitions", () => {
  it.each([
    [
      "exhibition-win",
      matchKind.singles,
      stip.none,
      ids("freddy-frost", "brotha-bynance"),
    ],
    [
      "scramble-survivor",
      matchKind.scramble,
      stip.none,
      ids("sia-stables", "ethan-reum", "freddy-frost", "brotha-bynance"),
    ],
    [
      "cage-escape",
      matchKind.singles,
      stip.cage,
      ids("freddy-frost", "ethan-reum"),
    ],
    [
      "ladder-climb",
      matchKind.singles,
      stip.ladder,
      ids("sia-stables", "brotha-bynance"),
    ],
  ] as const)(
    "earns %s",
    (id, kind, rules, fighters) => {
      let found = false;
      for (let seed = 1; seed <= 8 && !found; seed += 1) {
        const played = playExhibition(seed, kind, rules, fighters);
        const replayed = replayRecord(ww3Rules, played.record);
        expect(replayed).toMatchObject({ ok: true });
        if (replayed.ok)
          expect([...replayed.earned].sort()).toEqual(
            [...played.earned].sort(),
          );
        found = played.earned.includes(id);
      }
      expect(found).toBe(true);
    },
    300_000,
  );

  it("finishes every kind of match with every stipulation, even played weakly", () => {
    const four = ids(
      "freddy-frost",
      "sia-stables",
      "brotha-bynance",
      "ethan-reum",
    );
    for (const kind of [
      matchKind.singles,
      matchKind.triple,
      matchKind.tag,
      matchKind.scramble,
      matchKind.handicap,
    ])
      for (const rules of [
        stip.none,
        stip.iron,
        stip.ladder,
        stip.cage,
        stip.gwei,
      ]) {
        const count =
          kind === matchKind.singles
            ? 2
            : kind === matchKind.triple || kind === matchKind.handicap
              ? 3
              : 4;
        const played = playExhibition(
          kind * 5 + rules + 1,
          kind,
          rules,
          four.slice(0, count),
          true,
        );
        const match = played.session.match();
        expect(match?.over, `${String(kind)}/${String(rules)}`).toBe(true);
        expect(match?.method).not.toBe(method.none);
      }
  }, 600_000);

  it("refuses a bad setup", () => {
    const fighters = ids("freddy-frost", "sia-stables");
    expect(() => playExhibition(1, 9, 0, fighters)).toThrow();
    expect(() => playExhibition(1, matchKind.tag, 0, fighters)).toThrow();
    expect(() =>
      playExhibition(1, matchKind.singles, 0, [
        fighters[0] ?? 0,
        fighters[0] ?? 0,
      ]),
    ).toThrow();
  });
});
