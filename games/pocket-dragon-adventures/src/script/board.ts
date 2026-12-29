import type { PartName, Rank } from "../page/grade.ts";
import type { Board } from "../page/runs.ts";

// The words of the leaderboard. Drafts for the owner.
export const boardWords = {
  close: "Close",
  empty: "Nobody here yet. The first place could be yours!",
  note: "Your 100 best runs of the last 12 months. Frostbite's board ranks every player's best checked score.",
  open: "Leaderboard",
  outOf: "out of 10,000",
  title: "Leaderboard",
  yours: "This run",
} as const;
export const boardNames: Readonly<
  Record<Board["by"], readonly [string, string]>
> = {
  dun: ["Treasure", "Most $DUN found (only for play)"],
  eggs: ["Quest 1 time", "Fastest to hatch the three eggs"],
  kart: ["Go-kart", "Fastest drive to Defu's Lair"],
  lair: ["Quest 2 time", "Fastest to stop the rocket"],
  overall: [
    "Overall",
    "Final score: quests, speed, treasure, milestones and health. Play both quests in one go for the top ranks!",
  ],
  score: ["Score", "Best score"],
  stars: ["Milestones", "Most milestones in one run"],
  things: ["Collector", "Most things found in one run"],
};

// The five things the final score is made of, and what each rank is called.
export const partWords: Readonly<Record<PartName, string>> = {
  finds: "Treasure",
  heart: "Health",
  quest: "Quests",
  speed: "Speed",
  stars: "Milestones",
};
export const rankWords: Readonly<Record<Rank, string>> = {
  A: "Dragon Master",
  B: "Sky Rider",
  C: "Flame Keeper",
  D: "Brave Wing",
  E: "Little Spark",
  S: "Ancient Legend",
};
