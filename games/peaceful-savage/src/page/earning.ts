import { revealMs } from "@frostbite/game-sdk/badges";

import type { EffectName } from "../audio.ts";
import type { attachBadges } from "./badges.ts";
import { element } from "./elements.ts";
import { showEarned } from "./hud.ts";

// What a run has earned: named in the row under the picture at once, and shown as a spinning coin, one after another, whenever nothing is
// over the run (never over a film, a card, or what is being looked at closely).
export interface Earning {
  readonly clear: () => void;
  readonly earn: (id: string) => void;
  // Whether a coin is in the air.
  readonly flying: (time: number) => boolean;
  readonly frame: (time: number) => void;
}

export function createEarning(page: {
  readonly badges: Pick<ReturnType<typeof attachBadges>, "earn">;
  readonly sfx: (effect: EffectName) => void;
  // Whether the run stands still for something.
  readonly still: () => boolean;
  readonly titles: () => ReadonlyMap<string, string>;
}): Earning {
  const list = element("earned", "ul");
  let earned: string[] = [];
  let shown = 0;
  let next = 0;
  const show = (): void => {
    showEarned(list, page.titles(), earned);
  };
  return {
    clear() {
      earned = [];
      shown = 0;
      show();
    },
    earn(id) {
      page.sfx("milestone");
      earned.push(id);
      show();
    },
    flying: (time) => time < next,
    frame(time) {
      const id = earned[shown];
      if (id === undefined || time < next || page.still()) return;
      shown += 1;
      next = time + revealMs + 150;
      page.badges.earn(id, page.titles().get(id) ?? id);
    },
  };
}
