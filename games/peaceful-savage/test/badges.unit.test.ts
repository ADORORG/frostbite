// @vitest-environment jsdom
import type { GameClient } from "@frostbite/game-sdk/client";
import { beforeEach, describe, expect, it } from "vitest";

import { milestoneIds } from "../src/rules/milestones.ts";
import { attachBadges, markNames } from "../src/page/badges.ts";
import { byId, loadPage } from "./support/dom.ts";

beforeEach(loadPage);

type Listed = { id: string; status: string; title: string }[];
const listed = (...unlocked: string[]): Listed =>
  ["sparky", "first-breath", "jackets"].map((id) => ({
    id,
    status: unlocked.includes(id) ? "unlocked" : "locked",
    title: `The ${id}`,
  }));

// The two things the badges ask of the platform: the list, and word of a change of player.
function platform(list: () => Promise<Listed>) {
  let changed = (): void => undefined;
  const client = {
    milestones: { list },
    on: (event: string, listener: () => void) => {
      if (event === "player.changed") changed = listener;
      return () => undefined;
    },
  } as unknown as Pick<GameClient, "milestones" | "on">;
  return { change: () => changed(), client };
}
const answered = () => new Promise((settle) => setTimeout(settle, 0));
const count = () => byId("readouts").querySelector(".badge-count")?.textContent;

describe("the badges", () => {
  it("strike every milestone, and only those, as a medallion of its own", () => {
    expect(Object.keys(markNames).sort()).toEqual([...milestoneIds].sort());
  });

  it("count the badges already earned in a gold counter among the readouts, and reveal a new one over the picture", async () => {
    let gone = false;
    const badges = attachBadges(
      platform(async () => {
        if (gone) throw new Error("no platform");
        return listed("sparky", "first-breath");
      }).client,
    );
    expect(byId("readouts").querySelector(".badge-tray")?.textContent).toBe(
      "0/40",
    );
    const titles = await badges.learn();
    expect(titles.get("jackets")).toBe("The jackets");
    expect(count()).toBe("2");
    // A platform that cannot say leaves the count as it is.
    gone = true;
    expect((await badges.learn()).size).toBe(0);
    expect(count()).toBe("2");
    badges.earn("jackets", "Jackets on");
    expect(document.querySelector(".badge-reveal")?.textContent).toContain(
      "Jackets on",
    );
  });

  it.each([
    ["running", true],
    ["ending", true],
    ["ready", false],
    ["choosing", false],
    ["over", false],
  ] as const)(
    "reveal one earned while the page is %s small and high: %s",
    (phase, small) => {
      const badges = attachBadges(platform(async () => []).client);
      badges.show(phase);
      badges.earn("jackets", "Jackets on");
      expect(
        document
          .querySelector(".badge-reveal")
          ?.classList.contains("badge-small"),
      ).toBe(small);
    },
  );

  it("start over from the new player's list when the player changes, and from nothing when it cannot be had", async () => {
    let answer = async () => listed("sparky", "first-breath");
    const { change, client } = platform(() => answer());
    await attachBadges(client).learn();
    expect(count()).toBe("2");
    answer = async () => listed("jackets");
    change();
    await answered();
    expect(count()).toBe("1");
    answer = async () => {
      throw new Error("no list");
    };
    change();
    await answered();
    expect(count()).toBe("0");
  });

  it("count nothing from a list asked for before the player changed", async () => {
    let late: (value: Listed) => void = () => undefined;
    let answer = () =>
      new Promise<Listed>((resolve) => {
        late = resolve;
      });
    const { change, client } = platform(() => answer());
    const asked = attachBadges(client).learn();
    answer = async () => listed("jackets");
    change();
    await answered();
    late(listed("sparky", "first-breath"));
    // The titles are the game's, whoever the player is, so they are still answered.
    expect((await asked).get("sparky")).toBe("The sparky");
    expect(count()).toBe("1");
  });
});
