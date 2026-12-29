// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { weekBanner } from "../src/app-news.ts";
import { idOf } from "../src/rules/fighters.ts";
import { matchKind, stip } from "../src/rules/match/types.ts";
import {
  canGoAgain,
  goAgain,
  manias,
  ninthMania,
  smarter,
  stronger,
  tougher,
} from "../src/rules/road/manias.ts";
import { stateBadges } from "../src/rules/road/practice.ts";
import { choose, startRoad } from "../src/rules/road/road.ts";
import { settle } from "../src/rules/road/settle.ts";
import { createMatch } from "../src/rules/match/create.ts";
import {
  booking,
  phase,
  type Outcome,
  type RoadState,
} from "../src/rules/road/types.ts";
import { createOverlay } from "../src/ui/explore.ts";
import { roadCard } from "../src/ui/road.ts";
import { words } from "../src/ui/words.ts";

// Nine Genesis Manias: the main event won offers to go again (week one, a veteran's point on every stat, the belts and the inspection
// and the climbs and the call-out to win again) against rivals who get smarter and stronger each Mania; the ninth won is NINTH MANIA.

const won: Outcome = {
  belt: 16,
  booking: booking.main,
  clout: 2_000,
  falls: 0,
  method: 0,
  payout: 150,
  ticks: 900,
  won: true,
  xp: 120,
};
// A Road just after winning the main event of Mania `at`.
function champion(at = 0): RoadState {
  const road = startRoad(4);
  expect(choose(road, idOf("freddy-frost"))).toBeNull();
  Object.assign(road, {
    belts: 31,
    booking: booking.main,
    climbed: 3,
    contender: 1,
    last: won,
    mania: at,
    passed: true,
    phase: phase.result,
    summit: 3,
    tickets: 900,
    week: 5,
  });
  return road;
}

describe("the Genesis Manias", () => {
  it("goes again a Mania up after the main event is won, keeping what was earned and clearing what is to win again", () => {
    const road = champion();
    const before = { boost: [...road.boost], dun: road.dun, xp: road.xp };
    expect(canGoAgain(road)).toBe(true);
    expect(choose(road, goAgain)).toBeNull();
    expect(road.mania).toBe(1);
    expect(road.week).toBe(1);
    expect(road.phase).toBe(phase.story);
    expect(road.boost).toEqual(before.boost.map((each) => each + 1));
    expect({ dun: road.dun, xp: road.xp }).toEqual({
      dun: before.dun,
      xp: before.xp,
    });
    expect(road).toMatchObject({
      belts: 0,
      climbed: 0,
      contender: 0,
      passed: false,
      summit: 0,
      tickets: 0,
    });
    expect(road.ended).toBe(false);
  });

  it("retires instead, or ends after a loss, after anything but the main event, and after the ninth", () => {
    const retired = champion();
    expect(choose(retired, 0)).toBeNull();
    expect(retired.ended).toBe(true);
    const lost = champion();
    lost.last = { ...won, won: false };
    expect(canGoAgain(lost)).toBe(false);
    expect(choose(lost, goAgain)).toBe("go on with 0");
    expect(canGoAgain({ ...champion(), booking: booking.street })).toBe(false);
    expect(canGoAgain({ ...champion(), phase: phase.story })).toBe(false);
    const ninth = champion(manias - 1);
    expect(canGoAgain(ninth)).toBe(false);
    expect(choose(ninth, goAgain)).toBe("go on with 0");
  });

  it("makes every rival smarter and stronger each Mania, and leaves the player's side alone", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map(smarter)).toEqual([
      0, 0, 0, 1, 1, 1, 2, 2, 2,
    ]);
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map(stronger)).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 4,
    ]);
    const setup = {
      entrants: [
        { cpu: false, fighter: 1, level: 0, team: 0 },
        { cpu: true, fighter: 2, level: 2, team: 0 },
        { cpu: true, fighter: 3, level: 4, team: 1 },
      ],
      kind: matchKind.tag,
      stip: stip.none,
    };
    expect(tougher(champion(0), setup)).toBe(setup);
    const hard = tougher(champion(6), setup);
    expect(hard.entrants[0]).toEqual(setup.entrants[0]);
    expect(hard.entrants[1]).toEqual(setup.entrants[1]);
    expect(hard.entrants[2]).toMatchObject({
      boost: [3, 3, 3, 3, 3],
      level: 6,
    });
  });

  it("marks NINTH MANIA when the ninth main event is won, and not before", () => {
    const match = createMatch(
      {
        entrants: [
          { cpu: false, fighter: idOf("freddy-frost"), level: 0, team: 0 },
          { cpu: true, fighter: idOf("the-whale"), level: 1, team: 1 },
        ],
        kind: matchKind.singles,
        stip: stip.none,
      },
      3,
    );
    match.winner = 0;
    const eighth = champion(manias - 2);
    settle(eighth, match);
    expect(eighth.ninth).toBe(false);
    const ninth = champion(manias - 1);
    settle(ninth, match);
    expect(ninth.ninth).toBe(true);
    expect(stateBadges(ninth)).toContain(ninthMania);
  });

  it("offers going again or retiring on the result card, and names the Mania on the cards and the week's banner", () => {
    const chosen: number[] = [];
    const cards = {
      choose: (choice: number) => chosen.push(choice),
      store: 0,
      visit: () => undefined,
    };
    const card = roadCard(champion(), cards);
    expect(card?.textContent).toContain(words.mania(1));
    const [again, retire] = [...(card?.querySelectorAll("button") ?? [])];
    expect(again?.textContent).toContain(words.goAgain);
    expect(retire?.textContent).toBe(words.retire);
    again?.click();
    retire?.click();
    expect(chosen).toEqual([goAgain, 0]);
    // After the ninth, only going on.
    const last = roadCard(champion(manias - 1), cards);
    expect(last?.querySelectorAll("button")).toHaveLength(1);
    expect(last?.textContent).toContain(words.mania(manias - 1));
    // A new Mania's first week opens on its banner.
    const road = champion();
    choose(road, goAgain);
    const overlay = createOverlay(() => undefined);
    weekBanner(overlay, road);
    expect(overlay.root.textContent).toContain(words.mania(1));
    expect(words.mania(9)).toBe("Genesis Mania ");
  });
});
