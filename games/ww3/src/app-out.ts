import type { createLift } from "./app-lift.ts";
import type { createMetro } from "./app-metro.ts";
import { homeOf } from "./app-spots.ts";
import type { RoadState } from "./rules/road/types.ts";
import type { Overlay } from "./ui/explore.ts";
import { townWords } from "./ui/town-words.ts";
import { undercity } from "./world/metro.ts";
import { pick } from "./world/pick.ts";
import { frontOf } from "./world/street.ts";
import { courts } from "./world/town-map.ts";
import { arrive, outside, type Walker } from "./world/walker.ts";

// Out of a room: the start pad's door, a store's, or the station's stairs (in the Undercity, its own front; at any other stop, up into the
// middle of that district's court, facing south).

export function stepOut({
  clock,
  lift,
  metro,
  overlay,
  road,
  walker,
}: {
  readonly clock: number;
  readonly lift: ReturnType<typeof createLift>;
  readonly metro: ReturnType<typeof createMetro>;
  readonly overlay: Overlay;
  readonly road: RoadState | null;
  readonly walker: Walker;
}): void {
  if (walker.where === "home" && lift.inTower()) return lift.down(clock);
  if (walker.where === "under" && metro.stop() !== undercity) {
    const where = pick(courts, metro.stop());
    arrive(walker, "town", where.x, where.z, 0);
    overlay.banner(townWords.metro, `${townWords.arrivedAt} ${where.name}`, 3);
    return;
  }
  outside(
    walker,
    walker.where === "home" && road !== null
      ? frontOf("home", homeOf(road))
      : walker.where === "under"
        ? frontOf("metro", 0)
        : frontOf("store", walker.store),
  );
}
