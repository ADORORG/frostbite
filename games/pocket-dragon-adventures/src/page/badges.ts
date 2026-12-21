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
// big a step it is: silver for the first steps, gold for the big ones, ice for the daring ones, and iris for the eggs hatching. A draft
// for the owner, like the milestones themselves.
export const markNames: Readonly<Record<string, readonly [EmblemName, Metal]>> =
  {
    "all-shards": ["diamond", "gold"],
    "blade-roll": ["shield", "ice"],
    "both-potions": ["heart", "gold"],
    "crossing-ring": ["coin", "silver"],
    "crypt-lit": ["lantern", "gold"],
    "cyan-egg": ["egg", "gold"],
    "double-nova": ["atom", "iris"],
    escaped: ["mountain", "gold"],
    "fire-breather": ["flame", "gold"],
    "first-brazier": ["lantern", "silver"],
    "first-flame": ["flame", "silver"],
    "first-hop": ["lightning", "silver"],
    "first-plasma": ["atom", "silver"],
    "first-roll": ["wave", "silver"],
    "first-rune": ["key", "silver"],
    "first-shard": ["diamond", "silver"],
    "first-trap": ["moon", "silver"],
    "first-vine": ["leaf", "silver"],
    hatched: ["egg", "iris"],
    "healthy-escape": ["heart", "ice"],
    "heart-egg": ["heart", "gold"],
    hopper: ["lightning", "ice"],
    "laser-dodger": ["lightning", "gold"],
    "light-the-way": ["lantern", "gold"],
    "no-potion": ["shield", "gold"],
    "nova-blast": ["star", "ice"],
    "outran-it": ["rocket", "ice"],
    "plasma-hoard": ["atom", "gold"],
    "plasma-trail": ["coin", "gold"],
    "potion-found": ["heart", "silver"],
    "rune-scholar": ["key", "gold"],
    "runes-dark": ["moon", "gold"],
    "shard-dozen": ["diamond", "gold"],
    "shrine-open": ["crown", "silver"],
    supercharged: ["atom", "gold"],
    "sure-footed": ["leaf", "ice"],
    swift: ["hourglass", "iris"],
    untouched: ["star", "iris"],
    "vine-burner": ["leaf", "gold"],
    "violet-egg": ["egg", "silver"],
  };

// Each milestone earned pops up over the picture as a shining medallion, with confetti, then flies into the gold counter among the readouts.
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

// The list under the screen of the milestones earned in this run, by their titles.
export function listEarned(
  into: HTMLUListElement,
  earned: readonly string[],
  titles: ReadonlyMap<string, string>,
): void {
  into.replaceChildren(
    ...earned.map((id) => {
      const item = document.createElement("li");
      item.textContent = titles.get(id) ?? id;
      return item;
    }),
  );
}
