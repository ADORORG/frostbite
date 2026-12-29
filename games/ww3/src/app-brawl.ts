import type { News } from "./app-news.ts";
import { venue } from "./rules/match/props.ts";
import { brawlChoice, challengerOf } from "./rules/road/brawl.ts";
import { practiced } from "./rules/road/practice.ts";
import type { RoadState } from "./rules/road/types.ts";
import { brawlCard } from "./ui/brawl.ts";
import type { Overlay } from "./ui/explore.ts";
import { practiceWords } from "./ui/practice-words.ts";

// A local squares up on the platform or in the arcade: the card to brawl right there (the match starts on the spot) or walk away.
export function squaringUp(
  now: RoadState,
  where: number,
  overlay: Overlay,
  news: News,
  choose: (choice: number) => boolean,
): HTMLElement {
  return brawlCard(
    challengerOf(now, where),
    where,
    () => {
      overlay.counter(null);
      const choice =
        where === venue.subway ? brawlChoice.subway : brawlChoice.arcade;
      if (choose(choice)) news.sparring(now.xp, now.clout);
      else if (!practiced(now))
        overlay.banner(practiceWords.first, practiceWords.firstLine, 4);
    },
    () => overlay.counter(null),
  );
}
