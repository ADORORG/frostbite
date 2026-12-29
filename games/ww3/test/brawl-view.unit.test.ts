import { Group, PerspectiveCamera, Scene } from "three";
import { describe, expect, it } from "vitest";

import { soundOf } from "../src/app-scene.ts";
import { idOf } from "../src/rules/fighters.ts";
import { createMatch } from "../src/rules/match/create.ts";
import { venue } from "../src/rules/match/props.ts";
import { stepMatch } from "../src/rules/match/tick.ts";
import {
  event,
  matchKind,
  stip,
  type MatchState,
} from "../src/rules/match/types.ts";
import { ringCentres } from "../src/view/arena/layout.ts";
import { createBrawlSet } from "../src/view/brawl-set.ts";
import { commutersIn } from "../src/view/commuters.ts";
import { gatheringAt } from "../src/view/gathering.ts";
import { localsOf } from "../src/view/locals.ts";
import { createStores } from "../src/view/scenes/stores.ts";
import { qualityAt } from "../src/view/quality.ts";
import { createShow } from "../src/view/show.ts";

// A brawl on the screen: the platform or the arcade moved under the fight, the onlookers round it, its things wobbling, leaning and
// toppling as they are crashed into; and the locals waiting to square up in both places.

const fighter = idOf("sia-stables");
const brawl = (where: number): MatchState =>
  createMatch(
    {
      entrants: [
        { cpu: true, fighter, level: 1, team: 0 },
        { cpu: true, fighter: idOf("uni"), level: 1, team: 1 },
      ],
      kind: matchKind.singles,
      stip: where === 0 ? stip.none : stip.brawl,
      venue: where,
    },
    12,
  );

describe("a brawl on the screen", () => {
  it("moves the place under the fight, rings it with onlookers and knocks its things about", () => {
    const scene = new Scene();
    const show = createShow(scene, new PerspectiveCamera(), qualityAt(1));
    const [ringX, ringZ] = ringCentres[0] ?? [0, 0];
    for (const where of [venue.subway, venue.arcade]) {
      let match = brawl(where);
      for (let tick = 0; tick < 30; tick += 1) {
        match = stepMatch(match);
        const prop = match.props[tick % 3];
        if (prop !== undefined && tick === 10)
          Object.assign(prop, { at: match.tick - 2, hits: 1 });
        if (prop !== undefined && tick === 20) prop.hits = 0;
        show.set({
          blings: [1, 2],
          dances: [0, 1],
          kind: "match",
          match,
          outdoors: true,
        });
        show.land([event.crash * 16 + 1, event.smash * 16], match);
        show.frame(1 / 30, 1 + tick / 30, 0.5);
      }
      const moved = scene.children
        .flatMap((child) => child.children)
        .some(
          (set) =>
            set.visible &&
            Math.abs(set.position.x - ringX) < 1 &&
            set.position.z < ringZ - 0.2,
        );
      expect(moved).toBe(true);
      expect(show.flash()[0]).toBeGreaterThan(0);
    }
    // Back in the arena, the places go back where they belong.
    show.set({
      blings: [1, 2],
      dances: [0, 1],
      kind: "match",
      match: brawl(0),
    });
    show.frame(1 / 30, 3, 0.5);
    expect(soundOf(event.crash * 16)).toBe("slam");
    expect(soundOf(event.smash * 16)).toBe("slam");
  }, 60_000);

  it("gathers a ring of people round a brawl, facing the fight, who roar when something is smashed; none on the roof or in the arena", () => {
    const set = createBrawlSet(
      new Group(),
      { group: new Group(), update: () => undefined },
      createStores([]),
    );
    const [ringX, ringZ] = ringCentres[0] ?? [0, 0];
    const at = [ringX, ringZ] as const;
    expect(gatheringAt(brawl(venue.ring), at, 1, 1)).toEqual([]);
    expect(gatheringAt(brawl(venue.roof), at, 1, 1)).toEqual([]);
    for (const where of [venue.subway, venue.arcade]) {
      const match = brawl(where);
      expect(set.frame(match, 1)).toBe(true);
      const people = gatheringAt(match, at, 0.1, 1);
      expect(people).toHaveLength(22);
      for (const { x, yaw, z } of people) {
        const far = Math.hypot(x - ringX, z - ringZ);
        expect(far).toBeGreaterThan(3);
        // Facing the middle: a step along the way they face brings them nearer.
        expect(
          Math.hypot(x + Math.sin(yaw) - ringX, z + Math.cos(yaw) - ringZ),
        ).toBeLessThan(far);
      }
      const doing = (heat: number, smashed: boolean): Set<string> => {
        const now = structuredClone(match);
        now.tick = 500;
        if (smashed) Object.assign(now.props[0] ?? {}, { at: 490 });
        return new Set(gatheringAt(now, at, heat, 1).map((one) => one.dance));
      };
      expect(doing(0, false)).toContain("talkA");
      expect(doing(1, false)).not.toContain("talkA");
      expect(doing(0, true)).toContain("cheer");
      expect(doing(0, true)).not.toContain("talkA");
    }
    expect(set.frame(null, 1)).toBe(false);
  });

  it("has a local waiting to square up on the platform and in the arcade, and nobody where there is none", () => {
    const show = createShow(new Scene(), new PerspectiveCamera(), qualityAt(1));
    const challenger = idOf("uni");
    const walker = { look: 0, moving: false, x: -6, yaw: 0, z: 1.2 };
    const under = {
      bling: 1,
      challenger,
      fighter,
      kind: "under",
      walker,
    } as const;
    // On the platform: the challenger and the commuters; on a ride, a carriage of commuters and no challenger.
    expect(localsOf(under)[0]?.[1]).toBe(challenger);
    const waiting = commutersIn(under, 1);
    expect(waiting.length).toBeGreaterThan(6);
    expect(localsOf({ ...under, challenger: undefined })).toEqual([]);
    const riding = commutersIn({ ...under, ride: 0.5 }, 1);
    expect(localsOf({ ...under, ride: 0.5 })).toEqual([]);
    expect(riding.map((one) => one.dance)).toContain("hold");
    expect(
      commutersIn({ bling: 1, fighter, kind: "home", tier: 1 }, 1),
    ).toEqual([]);
    const store = {
      bling: 1,
      challenger,
      fighter,
      kind: "store",
      store: 1,
      walker,
    } as const;
    expect(localsOf(store)).toHaveLength(3);
    for (const [at, scene] of [
      under,
      store,
      { ...under, walker: { ...walker, x: 9 } },
      { ...under, ride: 0.2 },
    ].entries()) {
      show.set(scene);
      show.frame(1 / 30, at, 0);
    }
  });
});
