// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";

import { player as body, powers } from "../src/rules/constants.ts";
import type { RunState } from "../src/rules/index.ts";
import { createKeys } from "../src/ui/keys.ts";
import { keyWords, touchLabels } from "../src/words.ts";
import { loadPage } from "./support/dom.ts";
import { start, step } from "./support/rules.ts";

beforeEach(loadPage);

const strip = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>(".keys");
  if (found === null) throw new Error("Missing .keys");
  return found;
};
const chip = (id: string): HTMLElement => {
  const found = strip().querySelector<HTMLElement>(`[data-key="${id}"]`);
  if (found === null) throw new Error(`Missing ${id}`);
  return found;
};
const marked = (name: string): string[] =>
  [...strip().querySelectorAll<HTMLElement>(`.key.${name}`)].map(
    (key) => key.dataset.key ?? "",
  );
const begun = (): RunState => step(start(5), "lead", 4);
const inRound = (state: RunState, round: number): RunState => ({
  ...state,
  round,
});

describe("the strip of controls along the top of the screen", () => {
  it("names every move with its keys, the first round's lit and the rest dimmed until their round", () => {
    const keys = createKeys(strip(), false);
    expect(marked("key")).toEqual([
      "move",
      "hop",
      "hover",
      "duck",
      "roll",
      "shoot",
      "grow",
      "vision",
    ]);
    expect(chip("move").textContent).toBe(
      `${keyWords.move.keys.join("")}${keyWords.move.does}`,
    );
    expect(
      [...chip("roll").querySelectorAll("kbd")].map((kbd) => kbd.textContent),
    ).toEqual(["Shift"]);
    const first = begun();
    keys.update(first);
    expect(marked("taught")).toEqual(["move", "hop", "duck"]);
    expect(marked("fresh")).toEqual([]);
    keys.update(inRound(first, 1));
    expect(marked("fresh")).toEqual(["hover", "roll", "shoot"]);
    keys.update(inRound(first, 2));
    expect(marked("taught")).toHaveLength(8);
    expect(marked("fresh")).toEqual(["grow", "vision"]);
    // A new run starts from the first round again, with no glow.
    keys.reset();
    keys.update(first);
    expect(marked("taught")).toEqual(["move", "hop", "duck"]);
    expect(marked("fresh")).toEqual([]);
    expect(strip().classList).not.toContain("thumbs");
  });

  it("lists on a touch screen only what the thumb buttons do not say, once it is taught", () => {
    const keys = createKeys(strip(), true);
    expect(marked("key")).toEqual(["move", "hover", "roll"]);
    expect(chip("hover").querySelector("kbd")?.textContent).toBe(
      touchLabels.hop,
    );
    expect(chip("roll").querySelector("kbd")?.textContent).toBe(
      touchLabels.duck,
    );
    keys.update(begun());
    expect(marked("taught")).toEqual(["move"]);
    expect(strip().classList).toContain("thumbs");
  });

  it("shades a power while it recharges, emptying as it does, and lights one while it lasts", () => {
    const keys = createKeys(strip(), false);
    const now = inRound(begun(), 2);
    const tick = now.tick;
    keys.update({
      ...now,
      player: {
        ...now.player,
        boltReady: tick + powers.boltCooldown / 2,
        growUntil: tick + 30,
        rollReady: tick + body.rollTicks + body.rollCooldown,
        rollUntil: tick,
        visionReady: tick,
      },
    });
    expect(marked("wait")).toEqual(["roll", "shoot"]);
    expect(marked("active")).toEqual(["grow"]);
    expect(chip("roll").style.getPropertyValue("--wait")).toBe("1.00");
    expect(chip("shoot").style.getPropertyValue("--wait")).toBe("0.50");
    expect(chip("grow").style.getPropertyValue("--wait")).toBe("0.00");
    expect(chip("vision").style.getPropertyValue("--wait")).toBe("0.00");
    keys.update({ ...now, player: { ...now.player, rollUntil: tick + 5 } });
    expect(marked("active")).toEqual(["roll"]);
    expect(marked("wait")).toEqual([]);
    expect(chip("move").style.getPropertyValue("--wait")).toBe("");
  });
});
