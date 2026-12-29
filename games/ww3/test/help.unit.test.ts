// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import { questFor } from "../src/app-goals.ts";
import { arrowsAt, createHelper, waits, yawTo } from "../src/app-guide.ts";
import { roster } from "../src/roster/index.ts";
import { startRoad } from "../src/rules/road/start.ts";
import { cap, plainly, withCaps } from "../src/ui/caps.ts";
import { hintFor, hussWeeks } from "../src/ui/hints.ts";
import { createTalk } from "../src/ui/talk.ts";
import { frontOf } from "../src/world/street.ts";
import { doorAt } from "../src/world/town-map.ts";
import { arrive, createWalker, inside } from "../src/world/walker.ts";

// Help for a player left standing: two arrows after nine idle seconds, which fade and come back; and the speaking box, with keys drawn as
// buttons in the middle of what is said.

describe("the arrows", () => {
  it("come out after nine seconds of nothing, stay a while, fade, and come again nine seconds on", () => {
    expect(waits).toBe(9);
    expect([0, 5, 8.9, 9].map(arrowsAt)).toEqual([0, 0, 0, 0]);
    expect(arrowsAt(11)).toBe(1);
    expect(arrowsAt(15.5)).toBeGreaterThan(0);
    expect(arrowsAt(15.5)).toBeLessThan(1);
    expect(arrowsAt(17)).toBe(0);
    expect(arrowsAt(27)).toBe(1);
  });

  it("point the way there on foot, are thought about aloud as they come out, and go the moment anything is done", () => {
    const helper = createHelper();
    const walker = createWalker();
    const quest = { at: frontOf("gym", 3), label: "The Dance Studio" };
    const fresh = vi.fn();
    const after = (seconds: number) => {
      let last = null;
      for (let n = 0; n < seconds * 10; n += 1)
        last = helper.frame(walker, quest, 0.1, fresh);
      return last;
    };
    expect(after(8.5)).toBeNull();
    expect(after(2)?.much).toBe(1);
    expect(fresh).toHaveBeenCalledExactlyOnceWith(0);
    expect(helper.idle()).toBeCloseTo(10.5);
    helper.stir();
    expect(after(1)).toBeNull();
    // Close by a door they point straight at it; from inside a room, out of its door.
    const [x, z] = doorAt(quest.at);
    const inward = Math.hypot(x, z);
    arrive(walker, "town", x - (4 * x) / inward, z - (4 * z) / inward, 0);
    const yaw = yawTo(walker, quest.at);
    expect(Math.sin(yaw) * x + Math.cos(yaw) * z).toBeGreaterThan(0);
    inside(walker, "home");
    expect(yawTo(walker, quest.at)).toBe(0);
  });

  it("has something to say about every quest, and names one nobody wrote for", () => {
    const road = startRoad(4);
    const first = questFor(road, 0, { rode: false, sat: false });
    expect(hintFor(first.label)).toContain("[J]");
    expect(hintFor("The Moon")).toContain("The Moon");
    expect(hussWeeks).toHaveLength(5);
  });
});

describe("the speaking box", () => {
  it("draws the keys a line names as buttons, whole as soon as they are reached, and reads them out plainly", () => {
    const parts = withCaps("Press [J] at the door, or [K] to ride.");
    expect(
      parts.map((part) => (typeof part === "string" ? part : part.className)),
    ).toEqual(["Press ", "cap b0", " at the door, or ", "cap b1", " to ride."]);
    expect(withCaps("Press [J] now", 7)).toHaveLength(2);
    expect(withCaps("Press [J] now", 3)).toEqual(["Pre"]);
    expect(plainly("Press [J] now")).toBe("Press J now");
    expect(cap("Enter").className).toBe("cap");
    expect(cap("L", true).textContent).toBe("Dance");
    expect(cap("Enter", true).textContent).toBe("Enter");
  });

  it("says one thing at a time, a letter at a time, in the speaker's own face and voice, and drops small talk while somebody speaks", () => {
    const face = vi.fn();
    const voice = vi.fn();
    const talk = createTalk({ face, voice });
    const spoken = (): string =>
      talk.root.querySelector(".spoken")?.textContent ?? "";
    talk.tick(1);
    expect(talk.busy()).toBe(false);
    expect(talk.say({ text: "Hello there, champion.", who: 3 })).toBe(true);
    expect(face).toHaveBeenCalledTimes(1);
    expect(talk.root.textContent).toContain(roster[3]?.name);
    talk.tick(0.2);
    expect(spoken()).toBe("Hello");
    expect(talk.say({ light: true, text: "Hm.", who: 4 })).toBe(false);
    talk.tick(1);
    expect(spoken()).toBe("Hello there, champion.");
    // The same face is not drawn twice, and an excited line jumps.
    talk.say({ excited: true, text: "It is time!", who: 3 });
    expect(face).toHaveBeenCalledTimes(1);
    expect(talk.root.className).toContain("excited");
    for (let n = 0; n < 60; n += 1) talk.tick(0.1);
    expect(talk.busy()).toBe(false);
    expect(talk.root.hidden).toBe(true);
    expect(voice).toHaveBeenCalled();
    talk.say({ light: true, text: "Hm.", who: 999 });
    talk.quiet();
    expect(talk.root.hidden).toBe(true);
  });
});
