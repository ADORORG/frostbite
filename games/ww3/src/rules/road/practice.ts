import {
  battleGym,
  battlePress,
  battleTick,
  battleWon,
  startBattle,
} from "./battle.ts";
import { bowlPress, bowlTick, bowlWon, startBowl } from "./bowl.ts";
import {
  learn,
  lessonFor,
  lessonPress,
  lessonTick,
  startLesson,
  studio,
} from "./dance.ts";
import { drillTicks, starsFor } from "./drills.ts";
import { bowlBoss, catWalk, showstopper } from "./flags.ts";
import { ninthMania } from "./manias.ts";
import { pay, reason } from "./shop.ts";
import { phase, type Drill, type RoadState } from "./types.ts";
import { catwalkCool, walkDrill, walkoutPress, walkStep } from "./walkout.ts";

// Practice, before the matches. At the Dance Studio: the walk on its runway (the walkout's own moves, with nothing after it), a dance
// class (a lesson, as in the week's training, but from the street and with no training in it), and a dance battle against the next of
// the town's three battle dancers (`battle.ts`). At the Hover Park: a game of H.O.V.E.R. against the next of its three riders
// (`bowl.ts`). In the first week the Road waits for a walk, a class and a battle before the week's training and match, and the Sparring
// Grounds wait for them too. Winning a battle or a game the first time pays a prize and Clout; beating all three dancers is SHOWSTOPPER,
// all three riders BOWL BOSS.

export const walkPractice = 25;
export const danceClass = 26;
export const danceBattle = 27;
export const hoverGame = 28;
export const runwayGym = 7;
export const classGym = 8;
export const battlePrize = 120;
export const sponsorDeal = 100;
export const allThree = 7;

export const isPractice = (choice: number): boolean =>
  choice >= walkPractice && choice <= hoverGame;

// Whether the first week's practice is done: a walk, a class and a battle.
export const practiced = (road: RoadState): boolean =>
  road.walks > 0 && road.classes > 0 && road.fought > 0;
export const practiceFirst =
  "practise first: walk the runway, take a dance class and dance a battle at the Dance Studio";

// The next one not yet beaten of three (as bits).
export const nextOf = (beaten: number): number =>
  [0, 1, 2].find((at) => (beaten & (1 << at)) === 0) ?? 3;

export function startPractice(
  road: RoadState,
  choice: number,
  seed: number,
): string | null {
  let drill: Drill;
  if (choice === walkPractice) drill = walkDrill(runwayGym);
  else if (choice === danceClass) {
    drill = walkDrill(classGym);
    startLesson(drill, lessonFor(road));
  } else if (choice === danceBattle) {
    if (road.battles === allThree) return "every battle dancer is beaten";
    drill = startBattle(nextOf(road.battles), seed);
  } else {
    if (road.bowl === allThree) return "every rider is beaten at H.O.V.E.R.";
    drill = startBowl(nextOf(road.bowl), seed);
  }
  road.drill = drill;
  road.resume = road.phase;
  road.phase = phase.practice;
  return null;
}

// The practice done: what it pays, and back to the street.
function finish(road: RoadState, drill: Drill): void {
  if (drill.gym === runwayGym) {
    road.walks += 1;
    road.catwalk = Math.max(road.catwalk, drill.score);
    road.clout += Math.floor(drill.score / 20);
  } else if (drill.gym === classGym) {
    road.classes += 1;
    learn(road, drill.zone, starsFor({ ...drill, gym: studio }));
    road.xp += 10;
  } else {
    const battle = drill.gym === battleGym;
    const won = battle ? battleWon(drill) : bowlWon(drill);
    const bit = 1 << drill.zone;
    if (battle) road.fought += 1;
    else road.played += 1;
    if (won && ((battle ? road.battles : road.bowl) & bit) === 0) {
      if (battle) road.battles |= bit;
      else road.bowl |= bit;
      pay(
        road,
        battle ? reason.battle : reason.sponsor,
        battle ? battlePrize : sponsorDeal,
      );
      road.clout += battle ? 60 : 50;
      road.xp += 30;
    } else if (won) road.clout += 10;
  }
  road.drill = null;
  road.phase = road.resume === phase.shop ? phase.shop : phase.story;
}

export function practiceTick(road: RoadState): void {
  const drill = road.drill;
  if (drill === null) return;
  let over: boolean;
  if (drill.gym === runwayGym) over = walkStep(drill, road.stick);
  else if (drill.gym === classGym) {
    drill.tick += 1;
    lessonTick(drill);
    over = drill.tick >= drillTicks;
  } else if (drill.gym === battleGym) over = battleTick(drill);
  else over = bowlTick(drill);
  if (over) finish(road, drill);
}

export function practicePress(
  drill: Drill,
  button: number,
  stick: number,
): void {
  if (drill.gym === runwayGym) walkoutPress(drill, button, stick);
  else if (drill.gym === classGym) lessonPress(drill, button, stick);
  else if (drill.gym === battleGym) battlePress(drill, button, stick);
  else bowlPress(drill, button, stick);
}

// The milestones the Road's state decides beyond its flags: CAT WALK, SHOWSTOPPER and BOWL BOSS.
export const stateBadges = (road: RoadState): readonly string[] => [
  ...(road.catwalk >= catwalkCool ? [catWalk] : []),
  ...(road.battles === allThree ? [showstopper] : []),
  ...(road.bowl === allThree ? [bowlBoss] : []),
  ...(road.ninth ? [ninthMania] : []),
];
