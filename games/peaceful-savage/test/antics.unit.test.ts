import { Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import {
  type HeroId,
  heroIds,
  ticksPerSecond,
} from "../src/rules/constants.ts";
import type { NewsKind, PlayState } from "../src/rules/types.ts";
import {
  type Acting,
  companionActing,
  gladness,
  leadActing,
} from "../src/view/acting.ts";
import { anticOf, settles } from "../src/view/antics.ts";
import { danceOf, waveOf } from "../src/view/body/moves.ts";
import { buildFamily, type Family } from "../src/view/family.ts";
import { timelineOf } from "./support/timeline.ts";

let calm: PlayState;
let family: Family;
beforeAll(() => {
  const first = timelineOf("kai", 45)[60];
  if (first === undefined) throw new Error("no run");
  calm = {
    ...first,
    moment: null,
    moving: -1,
    news: null,
    party: ["heerah", "ali", "zora"],
    x: 0,
    z: -9500,
  };
  family = buildFamily(0, 0.05);
}, 60_000);

let clock = 0;
const camera = new Vector3(0, 1.6, -13);
function show(state: PlayState, seconds: number): void {
  for (let k = 0; k < seconds * 20; k += 1) {
    clock += 0.05;
    family.update({
      alpha: 1,
      camera,
      dt: 0.05,
      ending: { kind: null, since: 0 },
      lookAt: null,
      previous: state,
      select: "kai",
      state,
      time: clock,
    });
  }
}
const one = (hero: HeroId) => family.characters[hero];
// What one of them does, from the first moment to the last, a quarter of a second apart.
const all = (hero: HeroId, seconds: number): (Acting | null)[] =>
  Array.from({ length: seconds * 4 }, (_, k) => anticOf(hero, k / 4, 0, 0.8));

describe("left alone", () => {
  it("leaves them standing at first, then gives each of them things of their own to do, one after another, with rests", () => {
    for (const hero of heroIds) {
      const did = all(hero, 110);
      expect(did.slice(0, settles * 4).every((acting) => acting === null)).toBe(
        true,
      );
      expect(did[settles * 4 + 1]?.moving?.name).toBe(waveOf[hero]);
      const kinds = new Set(
        did.map((acting) =>
          acting === null
            ? "rest"
            : (acting.moving?.name ?? Object.keys(acting.pose ?? {}).join()),
        ),
      );
      expect(kinds.size, hero).toBeGreaterThanOrEqual(9);
      expect(kinds).toContain("rest");
      expect(kinds).toContain(danceOf[hero]);
    }
  });

  it("brings all four together every so often, at the same moment, for the same thing", () => {
    const at = settles + 9 * 4 + 1;
    for (const [place, hero] of heroIds.entries())
      expect(anticOf(hero, at, place, 0.8)?.moving?.name).toBe(danceOf[hero]);
    const next = settles + 9 * 9 + 1;
    const poses = heroIds.map((hero, place) =>
      JSON.stringify(anticOf(hero, next, place, 0.8)?.pose),
    );
    expect(new Set(poses).size).toBe(1);
  });

  it("turns them to whoever is watching, and back to the way on the moment the lead goes", () => {
    show(calm, 1);
    show(calm, settles + 1.5);
    const facing = (hero: HeroId): number => {
      const left = one(hero)
        .joint("shoulderL")
        .sub(one(hero).joint("shoulderR"));
      const ahead = new Vector3(-left.z, 0, left.x).normalize();
      const toUs = camera.clone().sub(one(hero).joint("pelvis")).setY(0);
      return ahead.dot(toUs.normalize());
    };
    for (const hero of heroIds) expect(facing(hero), hero).toBeGreaterThan(0.6);
    expect(family.characters.kai.doing()).toBe(waveOf.kai);
    // The camera is told the way the run has the lead facing, however they have turned.
    const told = family.lead()?.yaw ?? 9;
    const going = { ...calm, facing: 0, moving: 0 };
    show(going, 0.6);
    expect(family.characters.kai.doing()).toBeNull();
    expect(
      Math.abs(
        Math.atan2(
          Math.sin((family.lead()?.yaw ?? 9) - told),
          Math.cos((family.lead()?.yaw ?? 9) - told),
        ),
      ),
    ).toBeLessThan(3.2);
  });
});

describe("the quiet things", () => {
  // Plays one of them on one of the family until it has come all the way in.
  function play(hero: HeroId, find: (acting: Acting) => boolean): Acting {
    const still = Array.from({ length: 900 }, (_, k) => settles + k / 4).find(
      (at) => {
        const acting = anticOf(hero, at, 0, one(hero).legs);
        return acting !== null && find(acting);
      },
    );
    if (still === undefined) throw new Error(`${hero} never does it`);
    let last: Acting | null = null;
    one(hero).place(0, 0, 0);
    for (let k = 0; k < 50; k += 1) {
      const acting = anticOf(hero, still + 1 + k / 30, 0, one(hero).legs);
      if (acting === null) break;
      last = acting;
      one(hero).update({
        dt: 1 / 30,
        expression: acting.expression,
        ground: () => 0,
        lookAt: null,
        moving: acting.moving,
        pose: acting.pose,
        poseArms: acting.arms,
        shut: acting.shut,
        speed: 0,
        time: k / 30,
        turn: 0,
      });
      acting.after?.(one(hero));
      one(hero).root.updateMatrixWorld(true);
    }
    if (last === null) throw new Error("nothing was played");
    return last;
  }
  const has = (acting: Acting, name: string): boolean =>
    name in (acting.pose ?? {});

  it("claps hand to hand before the chest", () => {
    play(
      "zora",
      (acting) =>
        has(acting, "fore.twistL") &&
        acting.expression === "smile" &&
        acting.singing !== true,
    );
    const zora = one("zora");
    const [left, right] = [zora.hand("L"), zora.hand("R")];
    expect(left.distanceTo(right)).toBeLessThan(zora.height * 0.2);
    expect(left.y).toBeGreaterThan(zora.joint("pelvis").y);
    expect(left.y).toBeLessThan(zora.joint("head").y);
  });

  it("sings with a hand on the heart and lips that move", () => {
    const acting = play("heerah", ({ singing }) => singing === true);
    const mama = one("heerah");
    const heart = mama.joint("chest").lerp(mama.joint("neck"), 0.5);
    expect(mama.hand("R").distanceTo(heart)).toBeLessThan(0.32);
    expect(acting.singing).toBe(true);
  });

  it("sits down on the ground with legs crossed and eyes shut, nothing under the floor", () => {
    const acting = play("kai", (doing) => has(doing, "leg.twistL"));
    expect(acting.shut).toBe(true);
    const kai = one("kai");
    expect(kai.joint("pelvis").y).toBeLessThan(kai.height * 0.16);
    for (const joint of ["kneeL", "kneeR", "ankleL", "ankleR", "pelvis"])
      expect(kai.joint(joint).y, joint).toBeGreaterThan(0.02);
    // The knees are out to the sides and the feet in the middle.
    expect(kai.joint("kneeL").x).toBeGreaterThan(0.2);
    expect(kai.joint("kneeR").x).toBeLessThan(-0.2);
    expect(Math.abs(kai.joint("ankleL").x)).toBeLessThan(0.16);
  });

  it("feels the breath with one hand on the heart and one on the belly", () => {
    play(
      "ali",
      (doing) =>
        has(doing, "wrist.bendL") &&
        doing.shut === true &&
        !has(doing, "leg.twistL"),
    );
    const ali = one("ali");
    expect(ali.hand("R").y).toBeGreaterThan(ali.hand("L").y + 0.15);
    expect(ali.hand("L").z).toBeGreaterThan(ali.joint("pelvis").z + 0.08);
  });

  it("goes up and down the fingers of one hand with a finger of the other", () => {
    play("kai", (doing) => has(doing, "spreadL"));
    const kai = one("kai");
    const tip = kai.joint("indexR3");
    const near = ["thumb", "index", "middle", "ring", "pinky"].map((finger) =>
      Math.min(
        ...[1, 2, 3].map((part) =>
          tip.distanceTo(kai.joint(`${finger}L${String(part)}`)),
        ),
      ),
    );
    expect(Math.min(...near)).toBeLessThan(0.07);
  });
});

describe("being glad", () => {
  const news = (kind: NewsKind, since: number): PlayState => ({
    ...calm,
    news: { detail: "", kind, tick: calm.tick - since * ticksPerSecond },
  });

  it("has the one just found wave, the others cheer in their own ways, and everyone dance at a level", () => {
    const found = news("found", 0.5);
    expect(gladness("zora", found)).toBe(waveOf.zora);
    expect(gladness("ali", found)).toBe("cheer");
    expect(gladness("kai", news("level", 2))).toBe(danceOf.kai);
    expect(gladness("kai", news("level", 9))).toBeNull();
    expect(gladness("kai", news("found", 4))).toBeNull();
    expect(gladness("kai", news("thing", 0.5))).toBeNull();
    expect(gladness("kai", { ...calm, news: null })).toBeNull();
    expect(gladness("kai", news("level", -1))).toBeNull();
  });

  it("shrugs off a trick, the lead alone, and walks on through any of it", () => {
    const tricked = news("tricked", 0.5);
    expect(leadActing("kai", tricked, false).moving?.name).toBe("shrug");
    expect(leadActing("kai", tricked, true).moving).toBeUndefined();
    expect(companionActing("ali", tricked, false).moving).toBeUndefined();
    expect(companionActing("ali", news("healed", 1), false).moving?.name).toBe(
      "cheer",
    );
    expect(
      companionActing("ali", news("healed", 1), true).moving,
    ).toBeUndefined();
  });
});
