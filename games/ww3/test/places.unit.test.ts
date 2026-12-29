// @vitest-environment jsdom
import { PerspectiveCamera, PlaneGeometry, Scene } from "three";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { idOf } from "../src/rules/fighters.ts";
import { summit, trail } from "../src/rules/road/climb.ts";
import { ramp } from "../src/rules/road/walkout.ts";
import { styleFor, restyled, styles } from "../src/view/body/styles.ts";
import { roster } from "../src/roster/index.ts";
import { qualityAt } from "../src/view/quality.ts";
import { heightAt, trailPoint } from "../src/view/scenes/mountain-terrain.ts";
import { createShow, type Scene3, type Show } from "../src/view/show.ts";
import { walkoutPoint } from "../src/view/walkout.ts";
import { cast } from "../src/view/scenes/hologram.ts";
import { createSpring, domed } from "../src/view/scenes/bulge.ts";
import { rankOf } from "../src/view/scenes/gate-symbols.ts";
import { gateStage, gateTimes, wakeAt } from "../src/view/gate-time.ts";
import { installFakeCanvas } from "./support/fake-canvas.ts";

// The new places on screen, in jsdom with a canvas that draws nothing: the Underground's station, the climbs of Mt. WAGMI, the walkout
// in the arena and at the outdoor rings, the town papered for the main event, the Fate Gate in its cave (its symbols laid over the
// picture and its light going white), and the roster in its six new styles.

let remove = (): void => undefined;
beforeAll(() => {
  remove = installFakeCanvas(window);
});
afterAll(() => remove());

const run = (show: Show, next: Scene3, seconds: number, from = 0): void => {
  show.set(next);
  for (let t = from; t < from + seconds; t += 1 / 15)
    show.frame(1 / 15, t, 0.5);
};

describe("the new places", () => {
  const scene = new Scene();
  const camera = new PerspectiveCamera(42, 16 / 9, 0.1, 400);
  const show = createShow(scene, camera, qualityAt(3));
  const fighter = idOf("freddy-frost");

  it("climbs Mt. WAGMI up its trail to the letters and back down, carrying, hauling and racing", () => {
    expect(trailPoint(summit).y).toBeGreaterThan(trailPoint(0).y + 15);
    expect(trailPoint(trail).distanceTo(trailPoint(0))).toBeLessThan(0.01);
    expect(heightAt(1_000, 1_000)).toBeLessThan(0);
    for (const stage of [0, 1, 2])
      for (const at of [0, 400, summit, 1_600, trail])
        run(
          show,
          {
            at,
            bling: 1,
            fighter,
            kind: "climb",
            made: stage,
            stage,
            started: 0,
          },
          0.3,
        );
    expect(camera.position.y).toBeGreaterThan(0);
  });

  it("rides down to the Underground's platform, the train pulling in and away", () => {
    const walker = { look: -Math.PI / 2, moving: true, x: 0, yaw: 0, z: 2 };
    run(show, { bling: 2, fighter, kind: "under", walker }, 13);
    run(show, { bling: 2, fighter, kind: "under" }, 0.5);
  });

  it("walks out in the arena and at the outdoor rings, posing, dancing and walking down", () => {
    expect(walkoutPoint(ramp)[1]).toBeLessThan(walkoutPoint(0)[1]);
    for (const outdoors of [false, true])
      for (const [move, dancing, walking] of [
        [0, false, true],
        [1, false, true],
        [2, true, false],
        [-1, false, false],
      ] as const)
        run(
          show,
          {
            at: walking ? 500 : 900,
            bling: 3,
            dancing,
            fighter,
            kind: "walkout",
            move,
            moved: 0.1,
            outdoors,
            walking,
          },
          0.6,
        );
  });

  it("papers the town with the main event once the fight is made, and takes it down again", () => {
    const fight = [fighter, idOf("brotha-bynance")] as const;
    run(show, { bling: 0, fight, fighter, home: 2, kind: "town" }, 0.4);
    run(
      show,
      {
        bling: 0,
        fight: [fighter, idOf("sia-stables")],
        fighter,
        home: 2,
        kind: "town",
      },
      0.2,
    );
    run(show, { bling: 0, fighter, home: 2, kind: "town" }, 0.2);
  });

  it("follows the spark down the crystal tunnel to the Fate Gate's doors, wakes its symbols, opens the spark into the hologram over the figure, bulges each symbol moved to, and goes white on the rush into its light", () => {
    const gate = { bling: 0, fighter, kind: "gate", started: 0 } as const;
    run(show, { ...gate, hover: 3, opened: -1 }, gateTimes.ready + 1);
    for (const hover of [4, 5])
      run(show, { ...gate, hover, opened: -1 }, 0.6, gateTimes.ready + 1);
    run(show, { ...gate, hover: 5, opened: 20 }, 4.5, 20);
    expect(show.flash()[0]).toBeGreaterThan(1);
    expect(show.flash()[1]).toEqual([1, 1, 1]);
    // The hypercube's corners, cast into three dimensions, stay in a bounded box however it turns.
    for (const turn of [0, 1, 2.5, 7])
      for (const corner of [
        [1, 1, 1, 1],
        [-1, 1, -1, 1],
      ])
        for (const axis of cast(corner, turn))
          expect(Math.abs(axis)).toBeLessThan(1);
  });

  it("times the gate's way in, wakes its symbols round it in order, and bulges a symbol out on a spring that overshoots and settles", () => {
    expect([0, 4, 6, 8, 10, 13, 15].map(gateStage)).toEqual([
      "flight",
      "title",
      "huss",
      "raise",
      "wake",
      "turn",
      "ready",
    ]);
    expect([0, gateTimes.wake, 10.5, 20].map(wakeAt)).toEqual([0, 0, 0.5, 1]);
    // Up the left pillar from its foot, over the arch from the left, and down the right pillar.
    expect([15, 11, 10, 0, 16, 20].map(rankOf)).toEqual([0, 4, 5, 15, 16, 20]);
    const lens = domed(new PlaneGeometry(2, 2, 2, 2), 1).getAttribute(
      "position",
    );
    const depths = Array.from({ length: lens.count }, (_, at) => lens.getZ(at));
    expect(Math.max(...depths)).toBe(1);
    expect(Math.min(...depths)).toBe(0);
    const spring = createSpring();
    const path = Array.from({ length: 120 }, () => spring.to(1, 1 / 60));
    expect(Math.max(...path)).toBeGreaterThan(1.1);
    expect(spring.value).toBeCloseTo(1, 2);
    spring.kick(10);
    expect(spring.to(1, 1 / 60)).toBeGreaterThan(1.1);
  });

  it("faces a battle dancer across the studio's square, and rides the bowl in turns, landing and bailing over its lip", () => {
    const rival = idOf("sia-stables");
    for (const calling of [true, false])
      run(
        show,
        {
          bling: 0,
          calling,
          dance: 30,
          fighter,
          kind: "studio",
          rival,
          started: 0,
        },
        1,
      );
    // A trick landed (the rider's), then one bailed (the player's), over several lips.
    for (const [log, from] of [
      [36 + 2, 0],
      [72 + 1, 4],
    ] as const)
      for (let tick = 0; tick < 200; tick += 7)
        run(
          show,
          {
            bling: 0,
            fighter,
            kind: "bowl",
            lip: Math.max(0, Math.ceil((tick - 30) / 45)),
            log,
            rider: rival,
            tick,
          },
          0.1,
          from + tick / 30,
        );
    run(
      show,
      {
        bling: 0,
        fighter,
        kind: "bowl",
        lip: 0,
        log: -1,
        rider: rival,
        tick: 0,
      },
      0.2,
    );
  });

  it("trains in a real gym: a lift, the pads, the bag, and standing on the mats between drills", () => {
    for (const which of [0, 1, 2])
      for (const drilling of [true, false])
        run(
          show,
          {
            bling: 1,
            drilling,
            fighter,
            hit: 0.2,
            kind: "gym",
            reps: which,
            which,
          },
          1,
        );
  });

  it("dresses every ring costume in one of six styles, and leaves costumes of their own alone", () => {
    const seen = new Set<string>();
    for (const wrestler of roster) {
      const style = styleFor(wrestler.look, wrestler.fighter.index);
      const look = restyled(wrestler.look, style);
      if (style === null) expect(look).toBe(wrestler.look);
      else {
        seen.add(style);
        expect(["bare", "singlet", "crop", "tee"]).not.toContain(look.top);
        expect(["trunks", "tights", "shorts"]).not.toContain(look.bottom);
      }
    }
    expect([...seen].sort()).toEqual([...styles].sort());
    // A lineup in every style, on the select screen.
    for (const wrestler of roster.slice(0, 18))
      run(
        show,
        { bling: 2, fighter: wrestler.fighter.index, kind: "select" },
        0.15,
      );
  }, 60_000);
});
