import { createBadges, type Badges } from "@frostbite/game-sdk/badges";
import {
  type EmblemName,
  marksOf,
  type Metal,
} from "@frostbite/game-sdk/emblems";

import { milestoneIds } from "../rules/milestones.ts";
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

// Each milestone earned pops up over the picture as a shining medallion, with confetti, then flies into the gold counter.
// The reveal over the picture (the stage that holds the world and the screen), and the counter as one more pill among the readouts.
export const attachBadges = (): Badges =>
  createBadges(element("stage", "div"), {
    markOf: marksOf(markNames),
    total: milestoneIds.length,
    tray: element("readouts", "p"),
  });

// The badges the platform lists as already earned.
export const unlockedOf = (
  listed: readonly { readonly id: string; readonly status: string }[],
): string[] =>
  listed.filter(({ status }) => status === "unlocked").map(({ id }) => id);

// The badges the platform lists: the earned ones counted in the tray, and every one's title by id (none when it cannot say).
export async function learnBadges(
  badges: Badges,
  client: {
    readonly milestones: {
      list(): Promise<
        readonly {
          readonly id: string;
          readonly status: string;
          readonly title: string;
        }[]
      >;
    };
  },
): Promise<Map<string, string>> {
  const listed = await client.milestones.list().catch(() => []);
  badges.collect(unlockedOf(listed));
  return new Map(listed.map(({ id, title }) => [id, title]));
}
