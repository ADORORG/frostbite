import {
  acceptChallenge,
  calledOut,
  ticketsFor,
} from "./rules/road/contender.ts";
import { homeOf } from "./app-spots.ts";
import { venue } from "./rules/match/props.ts";
import { brawledToday, challengerOf } from "./rules/road/brawl.ts";
import { popularity } from "./rules/road/fame.ts";
import type { RoadState } from "./rules/road/types.ts";
import { blingOn } from "./ui/road.ts";
import type { Scene3, Stroll } from "./view/scene3.ts";
import { arcadeStore } from "./world/street.ts";
import type { Walker } from "./world/walker.ts";
import { challengeCard, contenderOf, contenderWords } from "./ui/contender.ts";
import type { Overlay } from "./ui/explore.ts";

// The call-out on the town's walking screens: once a day, when the player has become a contender, the top contender's card comes up.
// Accepting makes the fight (the Road sells the tickets) and says so; not yet puts it off till tomorrow, and the quest box still lists
// it.

export interface CallOut {
  frame(now: RoadState): void;
  reset(): void;
}

export function createCallOut(
  overlay: Overlay,
  choose: (choice: number) => boolean,
): CallOut {
  let shownOn = 0;
  return {
    frame(now) {
      if (!calledOut(now) || shownOn === now.day || overlay.open()) return;
      shownOn = now.day;
      overlay.counter(
        challengeCard(
          now,
          () => {
            const sold = ticketsFor(now);
            overlay.counter(null);
            if (!choose(acceptChallenge)) return;
            overlay.banner(
              contenderWords.made,
              `+${sold.toLocaleString("en-US")} $DUN ${contenderWords.sold}`,
              6,
            );
          },
          () => overlay.counter(null),
        ),
      );
    },
    reset() {
      shownOn = 0;
    },
  };
}

// The town's posters, once the fight is made.
export const fightOf = (
  now: RoadState,
): { readonly fight?: readonly [number, number] } =>
  now.contender === 1 ? { fight: [now.fighter, contenderOf(now)] } : {};

// The local waiting to square up in a place, unless today's brawl is done.
const waiting = (
  now: RoadState,
  where: number,
): { readonly challenger?: number } =>
  brawledToday(now) ? {} : { challenger: challengerOf(now, where) };

// The scene for where the walker is on a walking screen: a store, their home, the Underground, or the town (with the posters up once
// the fight is made).
export function walkScene(
  now: RoadState,
  walker: Walker,
  stroll: Stroll,
  arrived: number,
  lit: readonly number[],
): Scene3 {
  const base = { bling: blingOn(now), fighter: now.fighter, walker: stroll };
  if (walker.where === "store")
    return {
      ...base,
      kind: "store",
      store: walker.store,
      ...(walker.store === arcadeStore ? waiting(now, venue.arcade) : {}),
    };
  if (walker.where === "home") return { ...base, kind: "home", tier: now.home };
  if (walker.where === "under")
    return { ...base, kind: "under", ...waiting(now, venue.subway) };
  return {
    ...base,
    ...fightOf(now),
    arrived,
    // The townsfolk know a face they have seen on the posters: well known at three hundred.
    fame: Math.min(1, popularity(now) / 300),
    home: homeOf(now),
    kind: "town",
    lit,
  };
}
