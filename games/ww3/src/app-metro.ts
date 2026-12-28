import { townWords } from "./ui/town-words.ts";
import { button, el } from "./ui/dom.ts";
import type { Overlay } from "./ui/explore.ts";
import { pick } from "./world/pick.ts";
import { doorsOpen, nextStop, rideSeconds, undercity } from "./world/metro.ts";
import { courts } from "./world/town-map.ts";
import { arrive, type Walker } from "./world/walker.ts";

// A ride on the metro, for real. On the platform, the train's doors open while it waits; walking up to them and using them boards it,
// and it pulls out with the player inside, through the tunnel to the next district's station. There the doors open again: get off, and
// the stairs up come out in that district; or stay on to the next. Riding moves nothing the Road records.

export const metroWords = {
  coming: "The train is on its way: wait for the doors",
  station: "station",
  off: "Get off at",
  stay: "Stay on to",
} as const;

export interface Metro {
  // Which district's station the player is in.
  stop(): number;
  // Boards the train, if its doors are open; false (and a word why) if not.
  board(time: number): boolean;
  // How far through a ride the player is (0 to 1), or -1 when not riding; at the next stop it ends the ride and offers the choice.
  frame(time: number): number;
  reset(): void;
}

export function stopCard(
  at: number,
  off: () => void,
  stay: () => void,
): HTMLElement {
  const made = el("div", "card low counter-card");
  const actions = el("div", "choices");
  actions.append(
    button(`${metroWords.off} ${pick(courts, at).name}`, off, "primary"),
    button(`${metroWords.stay} ${pick(courts, nextStop(at)).name}`, stay),
  );
  made.append(
    el("h3", "", `${pick(courts, at).name} ${metroWords.station}`),
    actions,
  );
  return made;
}

export function createMetro(overlay: Overlay, walker: Walker): Metro {
  let stop = undercity;
  let started = -1;
  let clock = 0;
  const ride = (time: number): void => {
    started = time;
    overlay.counter(null);
  };
  return {
    board(time) {
      if (!doorsOpen(time)) {
        overlay.banner(townWords.metro, metroWords.coming, 2);
        return false;
      }
      ride(time);
      return true;
    },
    frame(time) {
      clock = time;
      if (started < 0) return -1;
      const u = (time - started) / rideSeconds;
      if (u < 1) return u;
      started = -1;
      stop = nextStop(stop);
      arrive(walker, "under", 0, -1.6, 0);
      overlay.counter(
        stopCard(
          stop,
          () => overlay.counter(null),
          () => ride(clock),
        ),
      );
      return -1;
    },
    reset() {
      stop = undercity;
      started = -1;
    },
    stop: () => stop,
  };
}
