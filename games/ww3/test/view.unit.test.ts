// @vitest-environment jsdom
import { PerspectiveCamera, Scene, type WebGLRenderer } from "three";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { roster } from "../src/roster/index.ts";
import { idOf } from "../src/rules/fighters.ts";
import { createMatch } from "../src/rules/match/create.ts";
import { stepMatch, withButton, withStick } from "../src/rules/match/tick.ts";
import {
  event,
  item,
  matchKind,
  news,
  stip,
  type MatchKind,
  type MatchState,
  type Stip,
} from "../src/rules/match/types.ts";
import { lengthOf, planOf } from "../src/view/entrance.ts";
import { qualityAt } from "../src/view/quality.ts";
import { storeNames } from "../src/view/scenes/stores.ts";
import { createShow } from "../src/view/show.ts";
import { fightMove } from "./support/fight-bot.ts";
import { frameStep, run } from "./support/run-show.ts";
import { installFakeCanvas } from "./support/fake-canvas.ts";

// The whole show in jsdom, with a 2D context that draws nothing and no WebGL: every set built and lived in, every entrance style played
// through, and a match fought to its end with every event landed. Nothing is looked at here (the preview is, in Chromium); this proves
// every set, body and moment can be built and moved without throwing, and that the show answers what the page asks of it.

let remove = (): void => undefined;
beforeAll(() => {
  remove = installFakeCanvas(window);
});
afterAll(() => remove());

const renders: string[] = [];
const fakeRenderer = {
  render: () => renders.push("render"),
  setRenderTarget: () => undefined,
} as unknown as WebGLRenderer;

const fight = (
  kind: MatchKind,
  stipulation: Stip,
  fighters: readonly string[],
): MatchState =>
  createMatch(
    {
      entrants: fighters.map((name, at) => ({
        cpu: at > 0,
        dances: at === 0 ? 2 : 0,
        fighter: idOf(name),
        level: 2,
        team:
          kind === matchKind.tag
            ? Math.floor(at / 2)
            : kind === matchKind.handicap
              ? Math.min(1, at)
              : at,
      })),
      kind,
      stip: stipulation,
    },
    321,
  );

describe("the show", () => {
  const scene = new Scene();
  const camera = new PerspectiveCamera(42, 16 / 9, 0.1, 400);
  const show = createShow(scene, camera, qualityAt(1));

  // A set or two in each of these, so that none is near its time limit on a busy machine.
  const fighter = idOf("freddy-frost");

  it("shows nothing, the select screen, and the gate shut, waking and open", () => {
    run(show, { kind: "empty" }, 0.3);
    run(show, { bling: 3, fighter, kind: "select" }, 1);
    for (const [hover, opened] of [
      [-1, -1],
      [4, -1],
      [4, 4],
      [20, 20],
    ] as const)
      run(
        show,
        { bling: 1, fighter, hover, kind: "gate", opened, started: 0 },
        1.2,
      );
    expect(scene.children.length).toBeGreaterThan(0);
    expect(camera.position.length()).toBeGreaterThan(0);
  });

  // Standing, walking, riding the board, and sitting to meditate.
  const strolls = [
    { look: -Math.PI / 2, moving: false, x: 0, yaw: 0, z: 16 },
    { look: -Math.PI / 2, moving: true, x: 0, yaw: 1, z: -6 },
    { board: true, look: -Math.PI / 2, moving: true, x: 43, yaw: 2, z: -20 },
    { look: -Math.PI / 2, moving: false, sitting: true, x: 0, yaw: 3, z: 40 },
  ] as const;

  it("shows the town, from three homes and wherever the player goes in it", () => {
    for (const home of [0, 2, 4])
      run(show, { bling: 0, fighter, home, kind: "town" }, 0.8);
    for (const walker of strolls)
      run(
        show,
        { bling: 0, fighter, home: 9, kind: "town", lit: [1, 7], walker },
        0.6,
      );
    expect(camera.position.length()).toBeGreaterThan(0);
  });

  it("flies the player down to their start pad, and the opening down the cave", () => {
    run(
      show,
      {
        arrived: 0,
        bling: 0,
        fighter,
        home: 3,
        kind: "town",
        walker: strolls[0],
      },
      4.2,
    );
    const landed = camera.position.clone();
    run(show, { kind: "opening", started: 0 }, 10.4);
    expect(camera.position.distanceTo(landed)).toBeGreaterThan(1);
  });

  it("shows every store, every home and the studio, with the wrestler in it", () => {
    for (let store = 0; store < storeNames.length; store += 1)
      run(show, { bling: 2, fighter, kind: "store", store }, 1);
    for (const tier of [0, 1, 2, 3, 4])
      run(show, { bling: 4, fighter, kind: "home", tier }, 0.8);
    for (const dance of [0, 30, 68])
      run(show, { bling: 5, dance, fighter, kind: "studio", started: 0 }, 1);
    expect(camera.position.length()).toBeGreaterThan(0);
  });

  it("plays every entrance style through, and the cinematic ones crack the fourth wall", () => {
    const styles = new Set<string>();
    let cracked = 0;
    for (const wrestler of roster.slice(0, 12)) {
      for (const belts of [0, 1, 3]) {
        const plan = planOf(wrestler, belts);
        if (styles.has(`${plan.style}:${String(plan.cinematic)}`)) continue;
        styles.add(`${plan.style}:${String(plan.cinematic)}`);
        const started = 10;
        show.set({
          belts,
          bling: belts,
          fighter: wrestler.fighter.index,
          kind: "entrance",
          started,
        });
        for (
          let t = started;
          t < started + lengthOf(plan) + 0.5;
          t += frameStep
        ) {
          show.frame(frameStep, t, 0);
          cracked = Math.max(cracked, show.crack());
        }
      }
    }
    for (const style of ["crowd", "floor", "sky", "jet", "rocket", "ufo"])
      expect([...styles].some((seen) => seen.startsWith(`${style}:`))).toBe(
        true,
      );
    expect(cracked).toBeGreaterThan(0);
  });

  it("fights a match to its end, landing what happens and drawing the live screen", () => {
    let match = fight(matchKind.singles, stip.none, [
      "freddy-frost",
      "brotha-bynance",
    ]);
    const blings = [2, 1];
    show.set({ blings, dances: [2, 0], kind: "match", match });
    let turn = 0;
    let time = 40;
    while (!match.over && match.tick < 6_000) {
      const move = fightMove(match, turn, false);
      turn += 1;
      if (move !== null)
        match =
          "stick" in move
            ? withStick(match, 0, move.stick)
            : withButton(match, 0, move.button);
      match = stepMatch(match);
      show.land(match.events, match);
      show.set({ blings, dances: [2, 0], kind: "match", match });
      time += 1 / 30;
      if (match.tick % 6 === 0) {
        show.prerender(fakeRenderer);
        show.frame(0.2, time, 0.5);
      }
    }
    expect(match.over).toBe(true);
    expect(renders.length).toBeGreaterThan(0);
  });

  it("lands every event there is, for each stipulation and every kind of match", () => {
    const codes = [
      ...Object.values(event).filter((code) => code < event.used),
      ...Object.values(item).flatMap((kind) => [
        event.used + kind,
        event.grabbed + kind,
      ]),
      ...Object.values(news).map((headline) => event.news + headline),
    ];
    const cards: [MatchKind, Stip, readonly string[]][] = [
      [
        matchKind.triple,
        stip.ladder,
        ["freddy-frost", "brotha-bynance", "sia-stables"],
      ],
      [
        matchKind.tag,
        stip.cage,
        ["freddy-frost", "brotha-bynance", "sia-stables", "doge-dynamo"],
      ],
      [
        matchKind.handicap,
        stip.gwei,
        ["freddy-frost", "brotha-bynance", "sia-stables"],
      ],
      [
        matchKind.scramble,
        stip.iron,
        ["freddy-frost", "brotha-bynance", "sia-stables", "doge-dynamo"],
      ],
    ];
    let time = 400;
    for (const [kind, stipulation, fighters] of cards) {
      let match = fight(kind, stipulation, fighters);
      const blings = fighters.map((_, at) => at);
      show.set({ blings, dances: blings.map(() => 0), kind: "match", match });
      for (let step = 0; step < 90; step += 1) {
        match = stepMatch(match);
        time += 1 / 15;
        show.frame(0.2, time, 0.5);
      }
      for (const code of codes)
        for (let who = 0; who < fighters.length; who += 1) {
          show.land([code * 16 + who], match);
          if (code === event.finisher)
            expect(show.flash()[0]).toBeGreaterThan(0);
          time += 1 / 30;
          show.frame(1 / 30, time, 0.5);
        }
      for (let step = 0; step < 60; step += 1) {
        time += 1 / 15;
        show.frame(0.2, time, 0.5);
      }
    }
    show.set({ kind: "empty" });
    show.frame(1 / 15, time + 1, 0);
    expect(show.flash()[1]).toHaveLength(3);
  });

  it("wrestles a spar out in the Sparring Grounds, with the town moved under the ring and the arena hidden", () => {
    const match = fight(matchKind.singles, stip.none, [
      "freddy-frost",
      "brotha-bynance",
    ]);
    run(
      show,
      { blings: [0, 0], dances: [0, 0], kind: "match", match, outdoors: true },
      0.5,
    );
    const town = scene.getObjectByName("town");
    expect(town?.visible).toBe(true);
    expect(town?.position.length()).toBeGreaterThan(10);
    run(show, { blings: [0, 0], dances: [0, 0], kind: "match", match }, 0.3);
    expect(town?.visible).toBe(false);
    expect(town?.position.length()).toBe(0);
  });

  it("builds lighter on the lowest step, and draws no live screen there", () => {
    const light = createShow(
      new Scene(),
      new PerspectiveCamera(),
      qualityAt(0),
    );
    const match = fight(matchKind.singles, stip.none, [
      "freddy-frost",
      "brotha-bynance",
    ]);
    const before = renders.length;
    light.set({ blings: [0, 0], dances: [0, 0], kind: "match", match });
    for (let frame = 0; frame < 6; frame += 1) {
      light.prerender(fakeRenderer);
      light.frame(1 / 15, frame / 15, 0);
    }
    expect(renders.length).toBe(before);
  });
});
