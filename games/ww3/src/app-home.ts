import { squaringUp } from "./app-brawl.ts";
import type { News } from "./app-news.ts";
import { venue } from "./rules/match/props.ts";
import { collect, upgradeHome } from "./rules/road/fame.ts";
import type { RoadState } from "./rules/road/types.ts";
import type { Overlay } from "./ui/explore.ts";
import { takingsCard } from "./ui/fame.ts";
import type { Spot } from "./world/street.ts";

// At home: the takings (collect what merch and tickets brought in, or move up a home with it), and in the penthouse the stairs to the
// roof, where a private match is fought. Says whether the spot was one of these.
export function homeOffer(
  spot: Spot,
  latest: () => RoadState,
  overlay: Overlay,
  news: News,
  choose: (choice: number) => boolean,
): boolean {
  if (spot.kind === "roof") {
    overlay.counter(squaringUp(latest(), venue.roof, overlay, news, choose));
    return true;
  }
  if (spot.kind !== "takings") return false;
  const open = (): void =>
    overlay.counter(
      takingsCard(
        latest(),
        () => {
          choose(collect);
          open();
        },
        () => {
          choose(upgradeHome);
          open();
        },
        () => overlay.counter(null),
      ),
    );
  open();
  return true;
}
