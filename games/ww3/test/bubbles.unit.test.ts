import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { bubbleTexts } from "./support/bubbles.ts";
import { createBubbles } from "../src/view/bubbles.ts";
import { qualityAt } from "../src/view/quality.ts";
import { createTownsfolk } from "../src/view/townsfolk.ts";
import type { Folk, Seen } from "../src/world/folk-types.ts";
import { pick } from "../src/world/pick.ts";

// What the townsfolk say, over their heads, and the town's people as they are drawn round the player.

const nobody: Seen = {
  board: false,
  dancing: false,
  fame: 0,
  here: false,
  speed: 0,
  tall: 1.75,
  x: 0,
  yaw: 0,
  z: 0,
};
const beside = (one: Folk, far: number, more: Partial<Seen> = {}): Seen => ({
  ...nobody,
  here: true,
  x: one.x + far,
  z: one.z,
  ...more,
});
describe("words over their heads", () => {
  it("pops a bubble up over whoever speaks, changes it with the words, and takes it down after", () => {
    const texts = bubbleTexts();
    const bubbles = createBubbles(2);
    const eye = new Vector3(0, 2, 6);
    const line = (id: number, text: string) => ({
      id,
      text,
      x: id,
      y: 2,
      z: 0,
    });
    const shown = () =>
      bubbles.group.children.filter((one) => one.visible).length;
    for (let at = 0; at < 8; at += 1)
      bubbles.say(
        [line(1, "Morning"), line(2, "Hey"), line(3, "Hm")],
        0.05,
        eye,
      );
    // Two to lend: the third waits.
    expect(shown()).toBe(2);
    const wide = bubbles.group.children[0]?.scale.x ?? 0;
    for (let at = 0; at < 14; at += 1)
      bubbles.say([line(1, "Nice moves")], 0.05, new Vector3(1, 2, 1));
    expect(shown()).toBe(1);
    expect(texts.said).toEqual(["Morning", "Hey", "Nice moves"]);
    // Nearer the camera it is smaller, not a wall.
    expect(bubbles.group.children[0]?.scale.x ?? 0).toBeLessThan(wide);
    for (let at = 0; at < 8; at += 1) bubbles.say([], 0.05, eye);
    expect(shown()).toBe(0);
    texts.restore();
  });

  it("draws the town with the four whole by the camera, and speech over those near the player", () => {
    const texts = bubbleTexts();
    const folk = createTownsfolk(qualityAt(2));
    const camera = new PerspectiveCamera();
    const way = new Vector3();
    const named = (name: string) =>
      folk.group.getObjectByName(name)?.children ?? [];
    let whole = 0;
    // By each of the four in turn, long enough for them to be made and to have a bite or a sip.
    for (let at = 0; at < 900; at += 1) {
      const one = pick(folk.people, Math.floor(at / 225));
      camera.position.set(one.x + 2, 2, one.z + 2);
      camera.lookAt(one.x, 1.5, one.z);
      folk.update(
        0.1,
        at * 0.1,
        beside(one, 2.4, { fame: 0.9 }),
        0,
        camera.position,
        camera.getWorldDirection(way),
      );
      whole = Math.max(whole, named("stars").filter((s) => s.visible).length);
    }
    expect(named("stars")).toHaveLength(4);
    expect(whole).toBeGreaterThan(0);
    expect(texts.said.length).toBeGreaterThan(3);
    texts.restore();
  });
});
