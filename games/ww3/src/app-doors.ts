import { homeOf } from "./app-spots.ts";
import { climb } from "./rules/road/climb.ts";
import { studio } from "./rules/road/dance.ts";
import { meditate } from "./rules/road/flow.ts";
import { enterShop, shopping } from "./rules/road/shop.ts";
import {
  danceBattle,
  danceClass,
  hoverGame,
  practiced,
  walkPractice,
} from "./rules/road/practice.ts";
import { spar } from "./rules/road/spar.ts";
import { phase, type RoadState } from "./rules/road/types.ts";
import { parkCard, studioCard } from "./ui/practice.ts";
import { practiceWords } from "./ui/practice-words.ts";
import { townWords } from "./ui/town-words.ts";
import { pick } from "./world/pick.ts";
import { fronts } from "./world/town-map.ts";
import { inside, type Walker } from "./world/walker.ts";

// Going through a door in town, which makes the choice the Road records: the player's own start pad lets them in (someone else's does
// not); Hodl Park's stones start a meditation, the Sparring Grounds a spar (once the first week's practice is done), the Hover Park
// offers a game of H.O.V.E.R. or a ride on the board; the Dance Studio offers its practice (the runway, a class, a battle) or the week's
// training there; the WAGMI trail starts the day's climb; the stairs take them down to the Underground; a store opens the high street;
// a gym moves the week on and picks the gym (after the inspection, once it is passed); the shuttle goes to Genesis Mania.

export interface Doors {
  readonly walker: Walker;
  choose(choice: number): boolean;
  // The Road's screen now, after a choice.
  phaseNow(): number | undefined;
  banner(big: string, small: string, seconds: number): void;
  sparring(xp: number): void;
  climbing(summit: number): void;
  store(which: number): void;
  // A gym to pick once the inspection's card is done.
  pending(gym: number): void;
  // A card of choices at the door (null takes it away).
  offer(card: HTMLElement | null): void;
}

export function enterFront(doors: Doors, now: RoadState, at: number): void {
  const { choose, walker } = doors;
  const front = pick(fronts, at);
  switch (front.kind) {
    case "home":
      if (front.which === homeOf(now)) inside(walker, "home");
      return;
    case "park":
      if (front.which === 1) {
        if (choose(spar)) doors.sparring(now.xp);
        else if (!practiced(now)) practiseFirst(doors);
      } else if (front.which === 2) doors.offer(hoverPark(doors, now));
      else choose(meditate);
      return;
    case "trail":
      if (choose(climb)) doors.climbing(now.summit);
      return;
    case "metro":
      inside(walker, "under");
      return;
    case "store":
      if (now.phase === phase.gym) return;
      if (now.phase === phase.story && !choose(enterShop)) return;
      doors.store(front.which);
      inside(walker, "store", front.which);
      return;
    case "gym":
      if (front.which === studio && street(now)) {
        doors.offer(danceStudio(doors, now, at));
        return;
      }
      break;
    default:
      break;
  }
  moveOn(doors, now, at);
}

const street = (now: RoadState): boolean =>
  now.phase === phase.story || now.phase === phase.shop;

const practiseFirst = (doors: Doors): void =>
  doors.banner(practiceWords.first, practiceWords.firstLine, 4);

function hoverPark(doors: Doors, now: RoadState): HTMLElement {
  return parkCard(
    now,
    () => {
      doors.offer(null);
      doors.choose(hoverGame);
    },
    () => {
      doors.offer(null);
      doors.walker.board = true;
      doors.banner(townWords.hoverPark, townWords.hoverLine, 4);
    },
    () => doors.offer(null),
  );
}

function danceStudio(doors: Doors, now: RoadState, at: number): HTMLElement {
  const go = (choice: number) => () => {
    doors.offer(null);
    doors.choose(choice);
  };
  return studioCard(now, {
    back: () => doors.offer(null),
    battle: go(danceBattle),
    danceClass: go(danceClass),
    runway: go(walkPractice),
    train:
      now.week < 5 && (now.week > 1 || practiced(now))
        ? () => {
            doors.offer(null);
            moveOn(doors, now, at);
          }
        : null,
  });
}

// On through the door of a gym (or the shuttle): the week moves on and the training there starts.
function moveOn(doors: Doors, now: RoadState, at: number): void {
  const { choose } = doors;
  const front = pick(fronts, at);
  const finale = now.week >= 5;
  if (front.kind === "shuttle" ? !finale : finale) return;
  const onward =
    now.phase === phase.gym ||
    choose(now.phase === phase.shop ? shopping.leave : 0);
  if (!onward && now.week === 1 && !practiced(now)) practiseFirst(doors);
  if (!onward || front.kind !== "gym") return;
  // The Road has moved on (to the gym, or to the inspection first): one walk through the door starts the training.
  const moved = doors.phaseNow();
  if (moved === phase.gym) choose(front.which);
  else if (moved === phase.inspect) doors.pending(front.which);
}
