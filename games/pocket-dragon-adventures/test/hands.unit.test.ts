import { restartDelayMs } from "@frostbite/game-sdk/touch-start";
import { describe, expect, it, vi } from "vitest";

import { joinHands, tappedHands } from "../src/page/hands.ts";
import type { Play } from "../src/page/run.ts";

// The player's hands joined to a run: everything they do reaches it only while one is being played, and is heard.
const names = [
  "act",
  "blast",
  "call",
  "drink",
  "fire",
  "fly",
  "hop",
  "nova",
  "roll",
  "steer",
  "vision",
] as const;
const setUp = (playing: boolean, running = playing) => {
  const run = Object.fromEntries(names.map((name) => [name, vi.fn()]));
  const to = {
    current: () => run as unknown as Play,
    end: vi.fn(),
    forward: () => ({ x: 0, z: -1 }),
    pause: vi.fn(),
    playing: () => playing,
    running: () => running,
    sfx: vi.fn(),
    start: vi.fn(),
  };
  return { hands: joinHands(to), run, to };
};
const everything = (hands: ReturnType<typeof joinHands>): void => {
  hands.act();
  hands.blast(true);
  hands.call();
  hands.drink();
  hands.fire(true);
  hands.fly(true);
  hands.hop();
  hands.nova();
  hands.roll();
  hands.steer({ x: 0, y: 1 }, true);
  hands.vision();
};

describe("the hands", () => {
  it("reach the run while it is played, and are heard", () => {
    const { hands, run, to } = setUp(true);
    everything(hands);
    for (const name of names) expect(run[name], name).toHaveBeenCalledOnce();
    expect(to.sfx.mock.calls.flat()).toEqual(["fire", "fire", "hop", "roll"]);
    expect(run["steer"]).toHaveBeenCalledWith(
      { x: 0, y: 1 },
      { x: 0, z: -1 },
      true,
    );
  });

  it("reach nothing while it is not, but whatever was held is let go of", () => {
    const { hands, run, to } = setUp(false);
    everything(hands);
    for (const name of names) expect(run[name], name).not.toHaveBeenCalled();
    expect(to.sfx).not.toHaveBeenCalled();
    hands.blast(false);
    hands.fire(false);
    hands.fly(false);
    for (const name of ["blast", "fire", "fly"] as const)
      expect(run[name]).toHaveBeenCalledWith(false);
    // With no run at all, nothing happens either.
    const alone = joinHands({
      ...to,
      current: () => null,
      playing: () => true,
      running: () => true,
    });
    expect(() => everything(alone)).not.toThrow();
  });

  it("tapping, bring a dragon round first, and start a run only once it has been on offer a while", () => {
    const { hands, to } = setUp(false);
    let offered = 0;
    const turn = vi.fn((across: number) => across < 0.3);
    const tapped = tappedHands(hands, { turn }, () => offered);
    tapped.start(0.1);
    tapped.start(0.5);
    expect(to.start).not.toHaveBeenCalled();
    offered = restartDelayMs;
    tapped.start(0.1);
    expect(to.start).not.toHaveBeenCalled();
    tapped.start();
    expect(to.start).toHaveBeenCalledOnce();
  });
});
