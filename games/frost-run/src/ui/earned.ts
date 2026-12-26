import { createBadges } from "@frostbite/game-sdk/badges";

import { milestones } from "../rules/milestones.ts";
import { floeMarks } from "./badge-marks.ts";

// The milestones as the player earns them. Each lands as a big medallion struck in its own metal, spinning in a burst of confetti, then
// shrinks and flies into a gold counter in the line of readouts (the SDK's badges, struck as `badge-marks.ts` says). It lands over `spot`,
// the sky in the upper part of the screen: the hero stands in the middle, and a run goes on under the medallion, so the hero stays in
// sight. Each is also a line in the list earned this run, which a screen reader can go through, and a title on the card after the run.
export interface Earned {
  // The badges the platform says the player has already, counted in the tray.
  readonly collect: (ids: Iterable<string>) => void;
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
    collect: (ids) => badges.collect(ids),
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
