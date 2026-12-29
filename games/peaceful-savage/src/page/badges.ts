import { createBadges } from "@frostbite/game-sdk/badges";
import type { GameClient } from "@frostbite/game-sdk/client";
import {
  type EmblemName,
  marksOf,
  type Metal,
} from "@frostbite/game-sdk/emblems";

import { milestoneIds } from "../rules/milestones.ts";
import type { Phase } from "./buttons.ts";
import { element } from "./elements.ts";

// The medallion each milestone is struck as when it is earned (`@frostbite/game-sdk/badges`): it lands big over the picture, spins with a
// glint, confetti bursts, and it flies into the gold counter among the readouts. An emblem that fits what it is for, and a metal for how
// big a step it is: silver for the first steps, gold for the big ones, ice for the quiet inner work, and the iris of a rainbow for the
// whole family and the lit tree. A draft for the author, like the milestones themselves.
export const markNames: Readonly<Record<string, readonly [EmblemName, Metal]>> =
  {
    "all-clues": ["key", "iris"],
    "all-plasma": ["atom", "iris"],
    "all-relics": ["chest", "iris"],
    "all-threads": ["wave", "gold"],
    "ali-relic": ["chest", "gold"],
    "clean-heart": ["heart", "iris"],
    curious: ["star", "silver"],
    "first-breath": ["leaf", "ice"],
    "first-healed": ["heart", "silver"],
    "first-relic": ["chest", "silver"],
    "first-touch": ["leaf", "silver"],
    "found-ali": ["people", "silver"],
    "found-heerah": ["people", "silver"],
    "found-kai": ["people", "silver"],
    "found-zora": ["people", "silver"],
    "heerah-song": ["wave", "gold"],
    "huddle-master": ["people", "gold"],
    jackets: ["shield", "gold"],
    "kai-hologram": ["diamond", "gold"],
    "level-3": ["star", "gold"],
    "level-7": ["crown", "gold"],
    "light-as-ali": ["crown", "iris"],
    "light-as-heerah": ["crown", "iris"],
    "light-as-kai": ["crown", "iris"],
    "light-as-zora": ["crown", "iris"],
    "lights-on": ["lantern", "gold"],
    "master-all": ["key", "gold"],
    "master-key": ["key", "silver"],
    "mirror-force": ["diamond", "ice"],
    pancakes: ["coin", "silver"],
    "perfect-six": ["lightning", "iris"],
    "plasma-50": ["atom", "ice"],
    "savage-vision": ["moon", "ice"],
    sparky: ["flame", "gold"],
    "the-deck": ["box", "silver"],
    "the-drawer": ["box", "ice"],
    "the-garden": ["leaf", "gold"],
    "the-tower": ["mountain", "gold"],
    "very-curious": ["star", "gold"],
    "zora-masterpiece": ["butterfly", "gold"],
  };

export interface PageBadges {
  // A milestone earned just now.
  readonly earn: (id: string, title: string) => void;
  // Asks the platform which are already earned and counts them; answers every one's title by id (none when it cannot say).
  readonly learn: () => Promise<Map<string, string>>;
  // Where the page is: during a run, and while its end plays out, a reveal is small and high, clear of the picture.
  readonly show: (phase: Phase) => void;
}

// The reveal over the picture (the stage that holds the world and the screen), and the counter as one more pill among the readouts. At a
// change of player the count starts over from the platform's list for the new one.
export function attachBadges(
  client: Pick<GameClient, "milestones" | "on">,
): PageBadges {
  const badges = createBadges(element("stage", "div"), {
    markOf: marksOf(markNames),
    total: milestoneIds.length,
    tray: element("readouts", "p"),
  });
  let changes = 0;
  // A list answered after a change of player may be the last player's, so none of it is counted.
  const learn = async (count: (ids: string[]) => void) => {
    const asked = changes;
    const listed = await client.milestones.list().catch(() => []);
    if (asked === changes)
      count(
        listed
          .filter(({ status }) => status === "unlocked")
          .map(({ id }) => id),
      );
    return new Map(listed.map(({ id, title }) => [id, title]));
  };
  client.on("player.changed", () => {
    changes += 1;
    void learn((ids) => badges.reset(ids));
  });
  return {
    earn: (id, title) => badges.earn(id, title),
    learn: () => learn((ids) => badges.collect(ids)),
    show: (phase) => badges.playing(phase === "running" || phase === "ending"),
  };
}
