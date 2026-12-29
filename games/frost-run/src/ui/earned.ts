import { createBadges } from "@frostbite/game-sdk/badges";

import { milestones } from "../rules/milestones.ts";
import { floeMarks } from "./badge-marks.ts";

// The milestones as the player earns them. Each lands as a medallion struck in its own metal, then shrinks and flies into a gold counter
// in the line of readouts (the SDK's badges, struck as `badge-marks.ts` says). It lands over `spot`, the sky in the upper part of the
// screen, clear of the hero in the middle; while a run goes it is small and high, without the confetti, so the run stays in sight. Each is also a line in the list earned this run, which a screen reader can go through, and a title on the card after the run.
export interface Earned {
  // A run is going (or its end is playing out), or not.
  readonly playing: (on: boolean) => void;
  // The badges the platform says the player here now has, counted in the tray in place of those counted so far.
  readonly recount: (ids: Iterable<string>) => void;
  readonly earn: (id: string, title: string) => void;
  // A new run, with nothing earned in it yet.
  readonly reset: () => void;
  readonly titles: () => readonly string[];
}

export interface EarnedParts {
  readonly list: HTMLElement;
  readonly spot: HTMLElement;
  readonly tray: HTMLElement;
}

export function createEarned({ list, spot, tray }: EarnedParts): Earned {
  const badges = createBadges(spot, {
    markOf: floeMarks,
    total: milestones.length,
    tray,
  });
  let titles: string[] = [];
  return {
    playing: (on) => badges.playing(on),
    recount: (ids) => badges.reset(ids),
    earn(id, title) {
      titles.push(title);
      badges.earn(id, title);
      const item = list.ownerDocument.createElement("li");
      item.dataset.milestone = id;
      item.textContent = title;
      list.append(item);
    },
    reset() {
      titles = [];
      list.replaceChildren();
    },
    titles: () => [...titles],
  };
}
