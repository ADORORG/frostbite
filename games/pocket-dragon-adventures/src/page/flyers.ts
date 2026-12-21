import { countOf } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import { heroSpot } from "../spot.ts";

// Everything the dragon picks up flies from it to the backpack: a spark in the thing's own colour (gold for a relic, neon for an egg,
// pale blue for a shard, red for a potion, cream for a clue scroll, a burst of coins for the satchel of $DUN) leaves the dragon where it stands on the screen, arcs into the
// backpack's button, and the button gives a little jump as it lands.
export interface Flyers {
  show(state: PlayState, time: number): void;
}

const kinds = [
  ["relics", "#ffcf6a"],
  ["eggs", "#ff6ad8"],
  ["shards", "#9fe8ff"],
  ["found", "#ff4a5a"],
  ["scrolls", "#fff0c8"],
  ["satchel", "#ffd25a"],
] as const;

export const flyMs = 800;

export function createFlyers(
  layer: HTMLElement | null,
  pack: HTMLElement | null,
): Flyers {
  let last: PlayState | null = null;
  const live: { item: HTMLElement; until: number }[] = [];
  const spot = (): { x: number; y: number } => {
    const into = layer?.getBoundingClientRect();
    const at = pack?.getBoundingClientRect();
    if (into === undefined || at === undefined || into.width === 0)
      return { x: 8, y: 92 };
    return {
      x: ((at.left + at.width / 2 - into.left) / into.width) * 100,
      y: ((at.top + at.height / 2 - into.top) / into.height) * 100,
    };
  };
  return {
    show(state, time) {
      if (last === null || state.tick < last.tick) {
        for (const flyer of live) flyer.item.remove();
        live.length = 0;
        last = state;
        return;
      }
      const before = last;
      for (const [key, colour] of kinds) {
        // The satchel spills six coins on the way.
        const more =
          key === "satchel"
            ? state.satchel && !before.satchel
              ? 6
              : 0
            : countOf(state[key]) - countOf(before[key]);
        for (let i = 0; i < more && layer !== null; i += 1) {
          const from = heroSpot();
          const item = document.createElement("span");
          item.className = "flyer";
          item.style.setProperty("--fly", colour);
          item.style.left = `${String(from.x * 100 + i * 2)}%`;
          item.style.top = `${String(from.y * 100)}%`;
          layer.append(item);
          // Placed first, then sent on its way, so it moves.
          void item.offsetWidth;
          const to = spot();
          item.style.left = `${String(to.x)}%`;
          item.style.top = `${String(to.y)}%`;
          item.classList.add("landed");
          live.push({ item, until: time + flyMs });
        }
      }
      last = state;
      for (let i = live.length - 1; i >= 0; i -= 1) {
        const flyer = live[i];
        if (flyer === undefined || time < flyer.until) continue;
        flyer.item.remove();
        live.splice(i, 1);
        pack?.classList.remove("caught");
        void pack?.offsetWidth;
        pack?.classList.add("caught");
      }
    },
  };
}
