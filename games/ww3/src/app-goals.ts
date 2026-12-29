import { studio } from "./rules/road/dance.ts";
import { phase, type RoadState } from "./rules/road/types.ts";
import { questPractice } from "./ui/practice-words.ts";
import { questWords } from "./ui/town-words.ts";
import { pick } from "./world/pick.ts";
import { frontOf, fronts } from "./world/town-map.ts";

// The quest, one at a time: the quest box names only the next thing to do, and only its door glows (over the town and on the small
// map). There is no line to follow and no ride there: the player finds the way. When it is done the next one comes up. The chain, as the
// Road stands: the main event's shuttle once the fight is made; before it, from week five, the day's work toward it (a spar at the
// outdoor rings, a climb, home to sleep); and in the weeks before, each side quest once as it opens up, then the week's training at a gym
// not yet trained in. Practice comes first: in week one the Dance Studio's runway, a dance class and a dance battle, then a game of
// H.O.V.E.R. at the Hover Park; from week two a spar, Mt. WAGMI, the second battle and the second game; from week three Hodl Park, the
// Underground, and the last battle and game.

export interface Quest {
  // The front whose door it is at.
  readonly at: number;
  readonly label: string;
}

const at = (kind: Parameters<typeof frontOf>[0], which: number): Quest => {
  const front = frontOf(kind, which);
  return { at: front, label: pick(fronts, front).sign };
};

// The day's work toward the main event, before the fight is made.
function practice(road: RoadState, home: number): Quest {
  if (road.sparred !== road.day)
    return { ...at("park", 1), label: questWords.spar };
  if (road.summit < 3 && road.climbed !== road.day)
    return { ...at("trail", 0), label: questWords.climb };
  return { ...at("home", home), label: questWords.sleep };
}

// The week's training: the first gym not yet trained in (then round again).
function training(road: RoadState): Quest {
  for (let gym = 0; gym < 4; gym += 1)
    if ((road.gyms & (1 << gym)) === 0) return at("gym", gym);
  return at("gym", (road.week + 3) % 4);
}

// What the town remembers that the Road need not: whether the player has been down to the Underground, and has sat at Hodl Park's
// stones.
export interface Been {
  readonly rode: boolean;
  readonly sat: boolean;
}

const count = (bits: number): number =>
  (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);

export function questFor(road: RoadState, home: number, been: Been): Quest {
  if (road.week >= 5 && road.contender === 1)
    return { ...at("shuttle", 0), label: questWords.mainEvent };
  if (road.week >= 5) return practice(road, home);
  if (road.phase === phase.gym) return training(road);
  const dancing = at("gym", studio);
  const bowl = at("park", 2);
  const sides: readonly (readonly [number, boolean, Quest])[] = [
    [1, road.walks > 0, { ...dancing, label: questPractice.runway }],
    [1, road.classes > 0, { ...dancing, label: questPractice.danceClass }],
    [1, road.fought > 0, { ...dancing, label: questPractice.battle }],
    [1, road.played > 0, { ...bowl, label: questPractice.game }],
    [2, road.practice > 0, { ...at("park", 1), label: questWords.spar }],
    [2, road.climbed > 0, { ...at("trail", 0), label: questWords.climb }],
    [2, count(road.battles) >= 2, { ...dancing, label: questPractice.battle }],
    [2, count(road.bowl) >= 2, { ...bowl, label: questPractice.game }],
    [3, been.sat, { ...at("park", 0), label: questWords.meditate }],
    [3, been.rode, { ...at("metro", 0), label: questWords.underground }],
    [3, count(road.battles) >= 3, { ...dancing, label: questPractice.battle }],
    [3, count(road.bowl) >= 3, { ...bowl, label: questPractice.game }],
  ];
  for (const [opens, done, quest] of sides)
    if (road.week >= opens && !done) return quest;
  return training(road);
}
